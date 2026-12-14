<?php

namespace Tests\Feature\Security;

use App\Enums\AccessType;
use App\Enums\GroupStatus;
use App\Enums\InviteStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentProofStatus;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Enums\WalletDirection;
use App\Enums\WalletTransactionStatus;
use App\Enums\WalletTransactionType;
use App\Exceptions\BusinessException;
use App\Models\AuditLog;
use App\Models\Category;
use App\Models\Credential;
use App\Models\Group;
use App\Models\Order;
use App\Models\PaymentProof;
use App\Models\Plan;
use App\Models\Product;
use App\Models\User;
use App\Models\WalletTransaction;
use App\Services\Order\VerificationService;
use App\Services\Vault\CredentialService;
use App\Services\Wallet\RefundService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class Phase01SecurityTransactionTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('private');
        Storage::fake('public');
        Carbon::setTestNow(Carbon::parse('2026-12-01 06:00:00', 'UTC'));
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    // =========================================================================
    // SEC-01 — CHECKOUT IDEMPOTENCY SECURITY
    // =========================================================================

    public function test_sec01_checkout_idempotency_protects_ownership_and_payload_consistency(): void
    {
        $userA = $this->createUser(UserRole::CUSTOMER->value, 'sec01-a@barengan.test', balance: 100000);
        $userB = $this->createUser(UserRole::CUSTOMER->value, 'sec01-b@barengan.test', balance: 100000);
        $admin = $this->createUser(UserRole::ADMIN->value, 'sec01-admin@barengan.test');

        $plan = $this->createPlan(capacity: 4, price: 25000, accessType: AccessType::INVITE->value);
        $group1 = $this->createGroup($plan, $admin, GroupStatus::OPEN->value);
        $group2 = $this->createGroup($plan, $admin, GroupStatus::OPEN->value);

        $key = 'idem-sec01-' . Str::uuid();

        // 1. User A checkout dengan key K
        Sanctum::actingAs($userA);
        $res1 = $this->postJson('/api/v1/checkout', [
            'group_id' => $group1->id,
            'payment_method' => PaymentMethod::WALLET->value,
            'invite_email' => 'usera@invite.test',
            'terms_accepted' => true,
            'idempotency_key' => $key,
        ]);
        $res1->assertStatus(201);
        $orderId = $res1->json('data.id');
        $orderCode = $res1->json('data.order_code');

        // 2. User A mengulang request identik dengan key K -> idempoten, tidak ada order/debit ganda
        $resRetry = $this->postJson('/api/v1/checkout', [
            'group_id' => $group1->id,
            'payment_method' => PaymentMethod::WALLET->value,
            'invite_email' => 'usera@invite.test',
            'terms_accepted' => true,
            'idempotency_key' => $key,
        ]);
        $resRetry->assertStatus(201)
            ->assertJsonPath('data.id', $orderId)
            ->assertJsonPath('data.order_code', $orderCode);

        $this->assertSame(1, Order::where('idempotency_key', $key)->count());
        $this->assertSame(1, WalletTransaction::where('user_id', $userA->id)->where('type', WalletTransactionType::CHECKOUT_DEBIT->value)->count());
        $this->assertSame('75000.00', number_format((float) $userA->fresh()->balance, 2, '.', ''));

        // 3a. User A menggunakan key K dengan group berbeda -> 409 IDEMPOTENCY_PAYLOAD_MISMATCH
        $resMismatchGroup = $this->postJson('/api/v1/checkout', [
            'group_id' => $group2->id,
            'payment_method' => PaymentMethod::WALLET->value,
            'invite_email' => 'usera@invite.test',
            'terms_accepted' => true,
            'idempotency_key' => $key,
        ]);
        $resMismatchGroup->assertStatus(409)
            ->assertJsonPath('errors.code', 'IDEMPOTENCY_PAYLOAD_MISMATCH');

        // 3b. User A menggunakan key K dengan payment_method berbeda -> 409 IDEMPOTENCY_PAYLOAD_MISMATCH
        $resMismatchMethod = $this->postJson('/api/v1/checkout', [
            'group_id' => $group1->id,
            'payment_method' => PaymentMethod::BANK_TRANSFER->value,
            'invite_email' => 'usera@invite.test',
            'terms_accepted' => true,
            'idempotency_key' => $key,
        ]);
        $resMismatchMethod->assertStatus(409)
            ->assertJsonPath('errors.code', 'IDEMPOTENCY_PAYLOAD_MISMATCH');

        // 3c. User A menggunakan key K dengan invite_email berbeda -> 409 IDEMPOTENCY_PAYLOAD_MISMATCH
        $resMismatchEmail = $this->postJson('/api/v1/checkout', [
            'group_id' => $group1->id,
            'payment_method' => PaymentMethod::WALLET->value,
            'invite_email' => 'other@invite.test',
            'terms_accepted' => true,
            'idempotency_key' => $key,
        ]);
        $resMismatchEmail->assertStatus(409)
            ->assertJsonPath('errors.code', 'IDEMPOTENCY_PAYLOAD_MISMATCH');

        // 4. User B menggunakan key K milik User A -> 409 IDEMPOTENCY_KEY_CONFLICT tanpa kebocoran data User A
        Sanctum::actingAs($userB);
        $resCrossUser = $this->postJson('/api/v1/checkout', [
            'group_id' => $group1->id,
            'payment_method' => PaymentMethod::WALLET->value,
            'invite_email' => 'userb@invite.test',
            'terms_accepted' => true,
            'idempotency_key' => $key,
        ]);
        $resCrossUser->assertStatus(409)
            ->assertJsonPath('status', 'error')
            ->assertJsonPath('errors.code', 'IDEMPOTENCY_KEY_CONFLICT')
            ->assertJsonPath('data', null);

        $rawBody = $resCrossUser->getContent();
        $this->assertStringNotContainsString($orderCode, $rawBody);
        $this->assertStringNotContainsString('usera@invite.test', $rawBody);
        $this->assertSame('100000.00', number_format((float) $userB->fresh()->balance, 2, '.', ''));
        $this->assertSame(1, Order::where('idempotency_key', $key)->count());
    }

    public function test_sec01_request_group_idempotency_protects_ownership_and_plan_consistency(): void
    {
        $userA = $this->createUser(UserRole::CUSTOMER->value, 'req-a@barengan.test');
        $userB = $this->createUser(UserRole::CUSTOMER->value, 'req-b@barengan.test');
        $plan1 = $this->createPlan(capacity: 3, price: 20000, accessType: AccessType::SHARED_LOGIN->value);
        $plan2 = $this->createPlan(capacity: 5, price: 30000, accessType: AccessType::SHARED_LOGIN->value);

        $key = 'idem-req-' . Str::uuid();

        Sanctum::actingAs($userA);
        $first = $this->postJson('/api/v1/groups/request', [
            'plan_id' => $plan1->id,
            'payment_method' => PaymentMethod::BANK_TRANSFER->value,
            'terms_accepted' => true,
            'idempotency_key' => $key,
        ]);
        $first->assertStatus(201);
        $orderId = $first->json('data.id');

        // Retry identik -> idempoten
        $retry = $this->postJson('/api/v1/groups/request', [
            'plan_id' => $plan1->id,
            'payment_method' => PaymentMethod::BANK_TRANSFER->value,
            'terms_accepted' => true,
            'idempotency_key' => $key,
        ]);
        $retry->assertStatus(201)->assertJsonPath('data.id', $orderId);

        // Plan berbeda -> 409
        $diffPlan = $this->postJson('/api/v1/groups/request', [
            'plan_id' => $plan2->id,
            'payment_method' => PaymentMethod::BANK_TRANSFER->value,
            'terms_accepted' => true,
            'idempotency_key' => $key,
        ]);
        $diffPlan->assertStatus(409)->assertJsonPath('errors.code', 'IDEMPOTENCY_PAYLOAD_MISMATCH');

        // User B pakai key User A -> 409 tanpa kebocoran
        Sanctum::actingAs($userB);
        $cross = $this->postJson('/api/v1/groups/request', [
            'plan_id' => $plan1->id,
            'payment_method' => PaymentMethod::BANK_TRANSFER->value,
            'terms_accepted' => true,
            'idempotency_key' => $key,
        ]);
        $cross->assertStatus(409)
            ->assertJsonPath('errors.code', 'IDEMPOTENCY_KEY_CONFLICT')
            ->assertJsonPath('data', null);
    }

    // =========================================================================
    // SEC-02A — PAYMENT VERIFICATION TERMINAL & DEADLINE GUARDS
    // =========================================================================

    public function test_sec02a_approve_valid_on_open_and_closing_within_grace_and_reject_retry(): void
    {
        $admin = $this->createUser(UserRole::ADMIN->value, 'verif-admin@barengan.test');
        $c1 = $this->createUser(UserRole::CUSTOMER->value, 'verif-c1@barengan.test');
        $c2 = $this->createUser(UserRole::CUSTOMER->value, 'verif-c2@barengan.test');
        $plan = $this->createPlan(capacity: 2, price: 25000, accessType: AccessType::SHARED_LOGIN->value);

        // OPEN group approve
        $openGroup = $this->createGroup($plan, $admin, GroupStatus::OPEN->value, expiresAt: now()->addHours(10));
        $o1 = $this->createOrder($openGroup, $c1, OrderStatus::PENDING_VERIFICATION->value, PaymentMethod::BANK_TRANSFER->value);
        $p1 = $this->createPaymentProof($o1, $c1, 25000);

        Sanctum::actingAs($admin);
        $this->postJson("/api/v1/admin/verifications/{$p1->id}/approve", ['amount_received' => 25000])
            ->assertStatus(200);
        $this->assertSame(OrderStatus::PAID, $o1->fresh()->status);

        // Retry already-processed proof -> 422
        $this->postJson("/api/v1/admin/verifications/{$p1->id}/approve", ['amount_received' => 25000])
            ->assertStatus(422);

        // CLOSING group within grace_ends_at -> approve succeeds and moves group to WAITING_CREDENTIALS
        $openGroup->update([
            'status' => GroupStatus::CLOSING,
            'expires_at' => now()->subMinutes(10),
            'grace_ends_at' => now()->addHours(11),
        ]);
        $o2 = $this->createOrder($openGroup, $c2, OrderStatus::PENDING_VERIFICATION->value, PaymentMethod::BANK_TRANSFER->value);
        $p2 = $this->createPaymentProof($o2, $c2, 25000);

        $this->postJson("/api/v1/admin/verifications/{$p2->id}/approve", ['amount_received' => 25000])
            ->assertStatus(200);

        $this->assertSame(OrderStatus::PAID, $o2->fresh()->status);
        $this->assertSame(GroupStatus::WAITING_CREDENTIALS, $openGroup->fresh()->status);
    }

    public function test_sec02a_approve_after_closing_grace_expired_never_marks_paid_even_if_scheduler_late(): void
    {
        $admin = $this->createUser(UserRole::ADMIN->value, 'grace-admin@barengan.test');
        $c1 = $this->createUser(UserRole::CUSTOMER->value, 'grace-c1@barengan.test', balance: 0);
        $plan = $this->createPlan(capacity: 2, price: 25000, accessType: AccessType::SHARED_LOGIN->value);

        // Case 1: Direct service call (scheduler & middleware late) -> 422 CLOSING_GRACE_EXPIRED
        $groupDirect = $this->createGroup($plan, $admin, GroupStatus::CLOSING->value, expiresAt: now()->subHours(14), graceEndsAt: now()->subMinutes(5));
        $oDirect = $this->createOrder($groupDirect, $c1, OrderStatus::PENDING_VERIFICATION->value, PaymentMethod::BANK_TRANSFER->value);
        $pDirect = $this->createPaymentProof($oDirect, $c1, 25000);

        try {
            app(VerificationService::class)->verifyOrderProof($pDirect, $admin, [
                'action' => 'approve',
                'amount_received' => 25000,
            ]);
            $this->fail('Seharusnya melempar BusinessException CLOSING_GRACE_EXPIRED.');
        } catch (BusinessException $e) {
            $this->assertSame(422, $e->getStatusCode());
            $this->assertSame('CLOSING_GRACE_EXPIRED', $e->getErrorCode());
        }
        $this->assertSame(OrderStatus::PENDING_VERIFICATION, $oDirect->fresh()->status);

        // Case 2: Via HTTP (LazyDeadlineEvaluation transitions CLOSING -> EXPIRED, approve refunds to wallet, never PAID/revived)
        $groupHttp = $this->createGroup($plan, $admin, GroupStatus::CLOSING->value, expiresAt: now()->subHours(14), graceEndsAt: now()->subMinutes(5));
        $oHttp = $this->createOrder($groupHttp, $c1, OrderStatus::PENDING_VERIFICATION->value, PaymentMethod::BANK_TRANSFER->value);
        $pHttp = $this->createPaymentProof($oHttp, $c1, 25000);

        Sanctum::actingAs($admin);
        $this->postJson("/api/v1/admin/verifications/{$pHttp->id}/approve", ['amount_received' => 25000])
            ->assertStatus(200);

        $this->assertSame(GroupStatus::EXPIRED, $groupHttp->fresh()->status);
        $this->assertSame(OrderStatus::REFUNDED, $oHttp->fresh()->status);
        $this->assertSame('25000.00', number_format((float) $c1->fresh()->balance, 2, '.', ''));
    }

    public function test_sec02a_reject_on_terminal_group_never_sets_revision_required_or_revives_group(): void
    {
        $admin = $this->createUser(UserRole::ADMIN->value, 'rej-admin@barengan.test');
        $customer = $this->createUser(UserRole::CUSTOMER->value, 'rej-cust@barengan.test');
        $plan = $this->createPlan(capacity: 2, price: 25000, accessType: AccessType::SHARED_LOGIN->value);

        foreach ([GroupStatus::EXPIRED, GroupStatus::CANCELLED, GroupStatus::COMPLETED] as $terminalStatus) {
            $group = $this->createGroup($plan, $admin, $terminalStatus->value);
            $order = $this->createOrder($group, $customer, OrderStatus::PENDING_VERIFICATION->value, PaymentMethod::BANK_TRANSFER->value);
            $proof = $this->createPaymentProof($order, $customer, 25000);

            Sanctum::actingAs($admin);
            $this->postJson("/api/v1/admin/verifications/{$proof->id}/reject", [
                'rejection_reason' => 'Bukti tidak valid',
                'amount_received' => 0,
            ])->assertStatus(200);

            $order->refresh();
            $group->refresh();
            $this->assertSame(OrderStatus::CANCELLED, $order->status);
            $this->assertNull($order->revision_expires_at);
            $this->assertSame($terminalStatus, $group->status);
        }
    }

    // =========================================================================
    // SEC-02B — SWITCH TO WALLET GUARDS
    // =========================================================================

    public function test_sec02b_switch_to_wallet_valid_and_blocked_on_terminal_or_expired_group(): void
    {
        $admin = $this->createUser(UserRole::ADMIN->value, 'sw-admin@barengan.test');
        $customer = $this->createUser(UserRole::CUSTOMER->value, 'sw-cust@barengan.test', balance: 100000);
        $otherCustomer = $this->createUser(UserRole::CUSTOMER->value, 'sw-other@barengan.test', balance: 100000);
        $plan = $this->createPlan(capacity: 3, price: 25000, accessType: AccessType::SHARED_LOGIN->value);

        // 1. Valid switch on OPEN group during REVISION_REQUIRED (e.g., after underpayment PAYMENT_CREDIT)
        $openGroup = $this->createGroup($plan, $admin, GroupStatus::OPEN->value, expiresAt: now()->addHours(10));
        $validOrder = $this->createOrder($openGroup, $customer, OrderStatus::REVISION_REQUIRED->value, PaymentMethod::BANK_TRANSFER->value, revisionExpiresAt: now()->addHours(1));

        // Other user cannot switch -> 403
        Sanctum::actingAs($otherCustomer);
        $this->postJson("/api/v1/orders/{$validOrder->id}/switch-to-wallet")->assertStatus(403);

        // Owner switches -> 200 PAID, balance debited once
        Sanctum::actingAs($customer);
        $this->postJson("/api/v1/orders/{$validOrder->id}/switch-to-wallet")->assertStatus(200);
        $this->assertSame(OrderStatus::PAID, $validOrder->fresh()->status);
        $this->assertSame(PaymentMethod::WALLET, $validOrder->fresh()->payment_method);
        $this->assertSame('75000.00', number_format((float) $customer->fresh()->balance, 2, '.', ''));

        // Retry switch on already PAID order -> 422, no double debit
        $this->postJson("/api/v1/orders/{$validOrder->id}/switch-to-wallet")->assertStatus(422);
        $this->assertSame('75000.00', number_format((float) $customer->fresh()->balance, 2, '.', ''));

        // 2. Blocked on EXPIRED, CANCELLED, CLOSING, and expired OPEN group
        foreach ([GroupStatus::EXPIRED, GroupStatus::CANCELLED, GroupStatus::CLOSING] as $blockedStatus) {
            $g = $this->createGroup($plan, $admin, $blockedStatus->value);
            $o = $this->createOrder($g, $customer, OrderStatus::AWAITING_PAYMENT->value, PaymentMethod::BANK_TRANSFER->value, holdExpiresAt: now()->addMinutes(20));

            $this->postJson("/api/v1/orders/{$o->id}/switch-to-wallet")->assertStatus(422);
            $this->assertSame(OrderStatus::AWAITING_PAYMENT, $o->fresh()->status);
        }

        // Expired OPEN group (scheduler late)
        $lateOpenGroup = $this->createGroup($plan, $admin, GroupStatus::OPEN->value, expiresAt: now()->subMinutes(5));
        $lateOrder = $this->createOrder($lateOpenGroup, $customer, OrderStatus::AWAITING_PAYMENT->value, PaymentMethod::BANK_TRANSFER->value, holdExpiresAt: now()->addMinutes(20));
        $this->postJson("/api/v1/orders/{$lateOrder->id}/switch-to-wallet")->assertStatus(422);
        $this->assertSame('75000.00', number_format((float) $customer->fresh()->balance, 2, '.', ''));
    }

    // =========================================================================
    // SEC-02C — CREDENTIAL ACTIVATION SLA & REFUND MUTUAL EXCLUSION
    // =========================================================================

    public function test_sec02c_activate_group_enforces_credential_sla_and_provisioning_and_refund_exclusion(): void
    {
        $admin = $this->createUser(UserRole::ADMIN->value, 'act-admin@barengan.test');
        $c1 = $this->createUser(UserRole::CUSTOMER->value, 'act-c1@barengan.test', balance: 0);
        $plan = $this->createPlan(capacity: 1, price: 30000, accessType: AccessType::SHARED_LOGIN->value);

        // 1. Aktivasi gagal saat provisioning belum lengkap -> 422
        $groupValid = $this->createGroup($plan, $admin, GroupStatus::WAITING_CREDENTIALS->value, credentialDueAt: now()->addHours(12));
        $orderValid = $this->createOrder($groupValid, $c1, OrderStatus::PAID->value, PaymentMethod::WALLET->value, paidAt: now()->subHour());

        Sanctum::actingAs($admin);
        $this->postJson("/api/v1/admin/provisioning/{$groupValid->id}/activate")->assertStatus(422);

        // Simpan kredensial + profile_label lalu aktivasi sebelum SLA -> 200 ACTIVE
        $this->postJson("/api/v1/admin/provisioning/{$groupValid->id}/credentials", [
            'account_email' => 'shared-valid@example.test',
            'password' => 'DummyPass#2026',
            'order_profile_labels' => [$orderValid->id => 'Profil 1'],
        ])->assertStatus(200);

        $this->postJson("/api/v1/admin/provisioning/{$groupValid->id}/activate")->assertStatus(200);
        $this->assertSame(GroupStatus::ACTIVE, $groupValid->fresh()->status);
        $this->assertSame(OrderStatus::ACTIVE, $orderValid->fresh()->status);

        // RefundService tidak boleh me-refund order pada grup ACTIVE!
        $refunded = app(RefundService::class)->refundSingleOrder($orderValid->fresh(), 'Test race refund vs active');
        $this->assertFalse($refunded);
        $this->assertSame(OrderStatus::ACTIVE, $orderValid->fresh()->status);
        $this->assertSame('0.00', number_format((float) $c1->fresh()->balance, 2, '.', ''));

        // 2. Aktivasi setelah credential_due_at terlewati (scheduler terlambat) -> ditolak 422
        $groupOverdueDirect = $this->createGroup($plan, $admin, GroupStatus::WAITING_CREDENTIALS->value, credentialDueAt: now()->subMinutes(10));
        $orderOverdue = $this->createOrder($groupOverdueDirect, $c1, OrderStatus::PAID->value, PaymentMethod::WALLET->value, paidAt: now()->subHours(50));
        $orderOverdue->update(['profile_label' => 'Profil 1']);
        Credential::create([
            'group_id' => $groupOverdueDirect->id,
            'account_email' => 'overdue@example.test',
            'encrypted_password' => Crypt::encryptString('DummyOverdue#2026'),
            'version' => 1,
            'updated_by' => $admin->id,
        ]);

        try {
            app(CredentialService::class)->activateGroup($groupOverdueDirect, $admin);
            $this->fail('Seharusnya melempar BusinessException CREDENTIAL_SLA_EXPIRED.');
        } catch (BusinessException $e) {
            $this->assertSame(422, $e->getStatusCode());
            $this->assertSame('CREDENTIAL_SLA_EXPIRED', $e->getErrorCode());
        }
        $this->assertSame(GroupStatus::WAITING_CREDENTIALS, $groupOverdueDirect->fresh()->status);

        // Via HTTP: LazyDeadlineEvaluation juga membatalkan grup SLA overdue -> 422 & grup menjadi CANCELLED
        $this->postJson("/api/v1/admin/provisioning/{$groupOverdueDirect->id}/activate")->assertStatus(422);
        $this->assertSame(GroupStatus::CANCELLED, $groupOverdueDirect->fresh()->status);
    }

    // =========================================================================
    // SEC-03 — PERSISTENT SELF-APPROVE TOP-UP AUDIT
    // =========================================================================

    public function test_sec03_self_approve_topup_returns_403_persists_audit_log_and_allows_other_admin(): void
    {
        $adminA = $this->createUser(UserRole::ADMIN->value, 'topup-admin-a@barengan.test', balance: 5000);
        $adminB = $this->createUser(UserRole::ADMIN->value, 'topup-admin-b@barengan.test', balance: 0);
        $customer = $this->createUser(UserRole::CUSTOMER->value, 'topup-cust@barengan.test', balance: 0);

        $tx = WalletTransaction::create([
            'user_id' => $adminA->id,
            'order_id' => null,
            'type' => WalletTransactionType::TOPUP,
            'direction' => WalletDirection::CREDIT,
            'status' => WalletTransactionStatus::PENDING,
            'amount' => 50000,
            'balance_after' => 0,
            'idempotency_key' => 'topup:tx:' . Str::uuid(),
            'note' => 'Top-up milik admin A',
        ]);

        PaymentProof::create([
            'order_id' => null,
            'wallet_transaction_id' => $tx->id,
            'user_id' => $adminA->id,
            'file_path' => 'payment-proofs/topup-dummy.jpg',
            'file_hash' => hash('sha256', 'topup-dummy-' . Str::uuid()),
            'is_duplicate_hash' => false,
            'amount_declared' => 50000,
            'status' => PaymentProofStatus::PENDING,
        ]);

        // 1. Customer tidak dapat mengakses endpoint verifikasi admin -> 403
        Sanctum::actingAs($customer);
        $this->postJson("/api/v1/admin/topups/{$tx->id}/verify", [
            'action' => 'APPROVE',
            'amount_received' => 50000,
        ])->assertStatus(403);

        // 2. Admin A mencoba approve top-up miliknya sendiri -> 403 + audit log persisten setelah rollback
        Sanctum::actingAs($adminA);
        $selfRes = $this->postJson("/api/v1/admin/topups/{$tx->id}/verify", [
            'action' => 'APPROVE',
            'amount_received' => 50000,
        ]);
        $selfRes->assertStatus(403)
            ->assertJsonPath('status', 'error')
            ->assertJsonPath('errors.code', 'SELF_APPROVE_FORBIDDEN');

        // Saldo & status top-up tidak berubah
        $this->assertSame('5000.00', number_format((float) $adminA->fresh()->balance, 2, '.', ''));
        $this->assertSame(WalletTransactionStatus::PENDING, $tx->fresh()->status);

        // Audit log SELF_APPROVE_BLOCKED tetap tersimpan persisten!
        $audit = AuditLog::where('user_id', $adminA->id)
            ->where('action', 'SELF_APPROVE_BLOCKED')
            ->where('entity_type', 'wallet')
            ->where('entity_id', (string) $tx->id)
            ->first();
        $this->assertNotNull($audit, 'Audit log SELF_APPROVE_BLOCKED untuk top-up harus persisten setelah rollback.');
        $this->assertStringNotContainsString('password', strtolower((string) $audit->reason));

        // 3. Admin B yang sah dapat memproses top-up tersebut -> 200 POSTED
        Sanctum::actingAs($adminB);
        $this->postJson("/api/v1/admin/topups/{$tx->id}/verify", [
            'action' => 'APPROVE',
            'amount_received' => 50000,
        ])->assertStatus(200);

        $this->assertSame('55000.00', number_format((float) $adminA->fresh()->balance, 2, '.', ''));
        $this->assertSame(WalletTransactionStatus::POSTED, $tx->fresh()->status);
    }

    // =========================================================================
    // HELPERS
    // =========================================================================

    private function createUser(string $role, string $email, float $balance = 0): User
    {
        return User::create([
            'name' => Str::before($email, '@'),
            'email' => $email,
            'password' => Hash::make('barengan.id'),
            'role' => $role,
            'balance' => $balance,
        ]);
    }

    private function createPlan(int $capacity, float $price, string $accessType): Plan
    {
        $category = Category::firstOrCreate(
            ['slug' => 'sec-streaming'],
            ['name' => 'Sec Streaming', 'is_active' => true]
        );

        $product = Product::create([
            'category_id' => $category->id,
            'name' => 'Sec Product ' . Str::random(4),
            'slug' => 'sec-product-' . strtolower(Str::random(6)),
            'short_description' => 'Ringkasan produk uji keamanan.',
            'description' => 'Deskripsi produk uji keamanan.',
            'usage_guide' => 'Panduan penggunaan produk uji.',
            'publish_status' => ProductStatus::PUBLISHED->value,
        ]);

        return Plan::create([
            'product_id' => $product->id,
            'name' => 'Paket Uji ' . $capacity . ' Slot',
            'duration_days' => 30,
            'capacity' => $capacity,
            'price_per_slot' => $price,
            'access_type' => $accessType,
            'open_duration_hours' => 72,
            'is_active' => true,
        ]);
    }

    private function createGroup(
        Plan $plan,
        User $creator,
        string $status,
        ?Carbon $expiresAt = null,
        ?Carbon $graceEndsAt = null,
        ?Carbon $credentialDueAt = null
    ): Group {
        return Group::create([
            'code' => 'GRP-SEC-' . strtoupper(Str::random(5)),
            'plan_id' => $plan->id,
            'creator_user_id' => $creator->id,
            'status' => $status,
            'price_snapshot' => $plan->price_per_slot,
            'capacity_snapshot' => $plan->capacity,
            'duration_days_snapshot' => $plan->duration_days,
            'access_type_snapshot' => $plan->access_type,
            'opened_at' => now()->subHours(2),
            'expires_at' => $expiresAt ?? now()->addHours(24),
            'grace_ends_at' => $graceEndsAt,
            'credential_due_at' => $credentialDueAt,
        ]);
    }

    private function createOrder(
        Group $group,
        User $user,
        string $status,
        string $paymentMethod,
        ?Carbon $holdExpiresAt = null,
        ?Carbon $revisionExpiresAt = null,
        ?Carbon $paidAt = null
    ): Order {
        return Order::create([
            'order_code' => 'ORD-SEC-' . strtoupper(Str::random(6)),
            'group_id' => $group->id,
            'user_id' => $user->id,
            'status' => $status,
            'payment_method' => $paymentMethod,
            'price_snapshot' => $group->price_snapshot,
            'idempotency_key' => (string) Str::uuid(),
            'hold_expires_at' => $holdExpiresAt,
            'revision_expires_at' => $revisionExpiresAt,
            'invite_email' => $group->access_type_snapshot === AccessType::INVITE ? $user->email : null,
            'invite_status' => $group->access_type_snapshot === AccessType::INVITE ? InviteStatus::PENDING : null,
            'terms_accepted_at' => now(),
            'paid_at' => $paidAt,
        ]);
    }

    private function createPaymentProof(Order $order, User $user, float $amountDeclared): PaymentProof
    {
        return PaymentProof::create([
            'order_id' => $order->id,
            'wallet_transaction_id' => null,
            'user_id' => $user->id,
            'file_path' => 'payment-proofs/sec-dummy.jpg',
            'file_hash' => hash('sha256', 'sec-dummy-' . Str::uuid()),
            'is_duplicate_hash' => false,
            'amount_declared' => $amountDeclared,
            'status' => PaymentProofStatus::PENDING->value,
        ]);
    }
}
