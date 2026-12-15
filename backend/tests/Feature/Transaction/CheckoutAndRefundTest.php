<?php

namespace Tests\Feature\Transaction;

use App\Enums\AccessType;
use App\Enums\GroupStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentProofStatus;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Enums\WalletDirection;
use App\Enums\WalletTransactionStatus;
use App\Enums\WalletTransactionType;
use App\Models\Category;
use App\Models\Credential;
use App\Models\Group;
use App\Models\Order;
use App\Models\PaymentProof;
use App\Models\Plan;
use App\Models\Product;
use App\Models\User;
use App\Models\WalletTransaction;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CheckoutAndRefundTest extends TestCase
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

    public function test_admin_cannot_self_approve_own_order_and_is_logged_in_audit_logs(): void
    {
        $admin = $this->createUser(UserRole::ADMIN->value, 'admin-self@barengan.test');
        $plan = $this->createPlan(capacity: 5, price: 25000, accessType: AccessType::SHARED_LOGIN->value);
        $group = $this->createGroup($plan, $admin, GroupStatus::OPEN->value);

        $order = $this->createOrder($group, $admin, OrderStatus::PENDING_VERIFICATION->value, PaymentMethod::BANK_TRANSFER->value);
        $proof = $this->createPaymentProof($order, $admin, 25000);

        Sanctum::actingAs($admin);

        $response = $this->postJson("/api/v1/admin/verifications/{$proof->id}/approve", [
            'amount_received' => 25000,
        ]);

        $response->assertStatus(403)
            ->assertJsonPath('status', 'error')
            ->assertJsonPath('errors.code', 'SELF_APPROVE_FORBIDDEN');

        $this->assertDatabaseHas('payment_proofs', [
            'id' => $proof->id,
            'status' => PaymentProofStatus::PENDING->value,
        ]);

        $this->assertDatabaseHas('orders', [
            'id' => $order->id,
            'status' => OrderStatus::PENDING_VERIFICATION->value,
        ]);

        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $admin->id,
            'action' => 'SELF_APPROVE_BLOCKED',
        ]);
    }

    public function test_auto_refund_is_idempotent_when_run_twice_for_expired_group(): void
    {
        $customer = $this->createUser(UserRole::CUSTOMER->value, 'refund-user@barengan.test', balance: 10000);
        $admin = $this->createUser(UserRole::ADMIN->value, 'admin-ops@barengan.test');
        $plan = $this->createPlan(capacity: 5, price: 25000, accessType: AccessType::SHARED_LOGIN->value);
        $group = $this->createGroup($plan, $admin, GroupStatus::EXPIRED->value);

        $order = $this->createOrder(
            group: $group,
            user: $customer,
            status: OrderStatus::PAID->value,
            paymentMethod: PaymentMethod::BANK_TRANSFER->value,
            paidAt: now()->subHours(2)
        );

        // Jalankan command auto-refund 2x berturut-turut
        $this->artisan('barengan:process-refunds')->assertExitCode(0);
        $this->artisan('barengan:process-refunds')->assertExitCode(0);

        $customer->refresh();
        $order->refresh();

        $this->assertSame('35000.00', number_format((float) $customer->balance, 2, '.', ''));
        $this->assertSame(OrderStatus::REFUNDED->value, $order->status->value ?? $order->status);

        $refundCount = WalletTransaction::query()
            ->where('user_id', $customer->id)
            ->where('order_id', $order->id)
            ->where('type', WalletTransactionType::REFUND->value)
            ->where('idempotency_key', "refund:order:{$order->id}")
            ->count();

        $this->assertSame(1, $refundCount);
    }

    public function test_group_expiry_transitions_to_closing_when_paid_plus_pending_meets_capacity(): void
    {
        $admin = $this->createUser(UserRole::ADMIN->value, 'admin-closing@barengan.test');
        $user1 = $this->createUser(UserRole::CUSTOMER->value, 'u1-closing@barengan.test');
        $user2 = $this->createUser(UserRole::CUSTOMER->value, 'u2-closing@barengan.test');

        $plan = $this->createPlan(capacity: 2, price: 25000, accessType: AccessType::SHARED_LOGIN->value);
        $group = $this->createGroup(
            plan: $plan,
            creator: $admin,
            status: GroupStatus::OPEN->value,
            expiresAt: now()->subMinute()
        );

        $this->createOrder($group, $user1, OrderStatus::PAID->value, PaymentMethod::WALLET->value, paidAt: now()->subHours(1));
        $this->createOrder($group, $user2, OrderStatus::PENDING_VERIFICATION->value, PaymentMethod::BANK_TRANSFER->value);

        $this->artisan('barengan:evaluate-group-expiry')->assertExitCode(0);

        $group->refresh();
        $this->assertSame(GroupStatus::CLOSING->value, $group->status->value ?? $group->status);
        $this->assertNotNull($group->grace_ends_at);
    }

    public function test_group_expiry_transitions_directly_to_expired_when_capacity_cannot_be_met(): void
    {
        $admin = $this->createUser(UserRole::ADMIN->value, 'admin-exp@barengan.test');
        $user1 = $this->createUser(UserRole::CUSTOMER->value, 'u1-exp@barengan.test');

        $plan = $this->createPlan(capacity: 3, price: 25000, accessType: AccessType::SHARED_LOGIN->value);
        $group = $this->createGroup(
            plan: $plan,
            creator: $admin,
            status: GroupStatus::OPEN->value,
            expiresAt: now()->subMinute()
        );

        // Baru 1 PAID dari kapasitas 3 -> tidak memenuhi kapasitas saat expires_at lewat
        $this->createOrder($group, $user1, OrderStatus::PAID->value, PaymentMethod::WALLET->value, paidAt: now()->subHours(1));

        $this->artisan('barengan:evaluate-group-expiry')->assertExitCode(0);

        $group->refresh();
        $this->assertSame(GroupStatus::EXPIRED->value, $group->status->value ?? $group->status);
    }

    public function test_last_slot_concurrency_allows_only_one_checkout_and_rejects_second_with_409(): void
    {
        $admin = $this->createUser(UserRole::ADMIN->value, 'admin-race@barengan.test');
        $existingMember = $this->createUser(UserRole::CUSTOMER->value, 'member1@barengan.test');
        $challengerA = $this->createUser(UserRole::CUSTOMER->value, 'challengerA@barengan.test');
        $challengerB = $this->createUser(UserRole::CUSTOMER->value, 'challengerB@barengan.test');

        $plan = $this->createPlan(capacity: 2, price: 25000, accessType: AccessType::INVITE->value);
        $group = $this->createGroup($plan, $admin, GroupStatus::OPEN->value);

        // Terisi 1 dari 2 slot -> sisa tepat 1 slot terakhir
        $this->createOrder($group, $existingMember, OrderStatus::PAID->value, PaymentMethod::WALLET->value, inviteEmail: 'm1@example.com');

        Sanctum::actingAs($challengerA);
        $resA = $this->postJson('/api/v1/checkout', [
            'group_id' => $group->id,
            'payment_method' => PaymentMethod::BANK_TRANSFER->value,
            'invite_email' => 'a@example.com',
            'terms_accepted' => true,
            'idempotency_key' => (string) Str::uuid(),
        ]);

        $resA->assertStatus(201)
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.status', OrderStatus::AWAITING_PAYMENT->value);

        Sanctum::actingAs($challengerB);
        $resB = $this->postJson('/api/v1/checkout', [
            'group_id' => $group->id,
            'payment_method' => PaymentMethod::BANK_TRANSFER->value,
            'invite_email' => 'b@example.com',
            'terms_accepted' => true,
            'idempotency_key' => (string) Str::uuid(),
        ]);

       $resB->assertStatus(409)
            ->assertJsonPath('message', 'Maaf, kuota grup baru saja penuh.');
    }

    public function test_wallet_checkout_immediately_debits_balance_and_marks_order_paid(): void
    {
        $admin = $this->createUser(UserRole::ADMIN->value, 'admin-wallet@barengan.test');
        $customer = $this->createUser(UserRole::CUSTOMER->value, 'wallet-buyer@barengan.test', balance: 60000);

        $plan = $this->createPlan(capacity: 5, price: 25000, accessType: AccessType::SHARED_LOGIN->value);
        $group = $this->createGroup($plan, $admin, GroupStatus::OPEN->value);

        Sanctum::actingAs($customer);
        $response = $this->postJson('/api/v1/checkout', [
            'group_id' => $group->id,
            'payment_method' => PaymentMethod::WALLET->value,
            'terms_accepted' => true,
            'idempotency_key' => (string) Str::uuid(),
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.status', OrderStatus::PAID->value);

        $customer->refresh();
        $this->assertSame('35000.00', number_format((float) $customer->balance, 2, '.', ''));

        $this->assertDatabaseHas('wallet_transactions', [
            'user_id' => $customer->id,
            'type' => WalletTransactionType::CHECKOUT_DEBIT->value,
            'direction' => WalletDirection::DEBIT->value,
            'status' => WalletTransactionStatus::POSTED->value,
            'amount' => 25000.00,
        ]);
    }

    public function test_rejecting_payment_proof_sets_revision_required_and_hold_timeout_releases_slot(): void
    {
        $admin = $this->createUser(UserRole::ADMIN->value, 'admin-rev@barengan.test');
        $customer = $this->createUser(UserRole::CUSTOMER->value, 'rev-buyer@barengan.test');

        $plan = $this->createPlan(capacity: 3, price: 25000, accessType: AccessType::SHARED_LOGIN->value);
        $group = $this->createGroup($plan, $admin, GroupStatus::OPEN->value);

        // 1. Upload bukti bayar pada storage fake (tidak mengotori storage/app/private)
        $order = $this->createOrder($group, $customer, OrderStatus::AWAITING_PAYMENT->value, PaymentMethod::BANK_TRANSFER->value);

        Sanctum::actingAs($customer);
        $uploadRes = $this->post('/api/v1/payment-proofs', [
            'order_id' => $order->id,
            'amount_declared' => 25000,
            'proof_file' => UploadedFile::fake()->createWithContent(
                'struk.jpg',
                base64_decode('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==')
            ),
        ], ['Accept' => 'application/json']);

        $uploadRes->assertStatus(201)
            ->assertJsonPath('data.order_status', OrderStatus::PENDING_VERIFICATION->value);

        $proofId = $uploadRes->json('data.proof_id');

        // 2. Admin reject bukti -> REVISION_REQUIRED (2 jam)
        Sanctum::actingAs($admin);
        $rejectRes = $this->postJson("/api/v1/admin/verifications/{$proofId}/reject", [
            'rejection_reason' => 'FOTO_BURAM',
            'note' => 'Nominal transfer tidak terbaca jelas.',
        ]);

        $rejectRes->assertStatus(200)
            ->assertJsonPath('data.order_status', OrderStatus::REVISION_REQUIRED->value)
            ->assertJsonPath('data.rejection_count', 1);

        // 3. Simulasi hold timeout pada order lain -> slot dilepas (CANCELLED)
        $customer2 = $this->createUser(UserRole::CUSTOMER->value, 'timeout-buyer@barengan.test');
        $expiredHoldOrder = $this->createOrder(
            group: $group,
            user: $customer2,
            status: OrderStatus::AWAITING_PAYMENT->value,
            paymentMethod: PaymentMethod::BANK_TRANSFER->value,
            holdExpiresAt: now()->subMinute()
        );

        $this->artisan('barengan:expire-payment-holds')->assertExitCode(0);

        $expiredHoldOrder->refresh();
        $this->assertSame(OrderStatus::CANCELLED->value, $expiredHoldOrder->status->value ?? $expiredHoldOrder->status);
        $this->assertNull($expiredHoldOrder->active_slot_key);
    }

    public function test_credential_vault_is_blocked_before_active_and_decrypts_with_access_log_when_active(): void
    {
        $admin = $this->createUser(UserRole::ADMIN->value, 'admin-vault@barengan.test');
        $customer = $this->createUser(UserRole::CUSTOMER->value, 'vault-user@barengan.test');

        $plan = $this->createPlan(capacity: 2, price: 30000, accessType: AccessType::SHARED_LOGIN->value);
        $group = $this->createGroup($plan, $admin, GroupStatus::WAITING_CREDENTIALS->value);

        $order = $this->createOrder(
            group: $group,
            user: $customer,
            status: OrderStatus::PAID->value,
            paymentMethod: PaymentMethod::WALLET->value,
            profileLabel: 'Profil 1',
            paidAt: now()->subMinutes(10)
        );

        $credential = Credential::create([
            'group_id' => $group->id,
            'account_email' => 'netflix.grup@barengan-demo.id',
            'encrypted_password' => Crypt::encryptString('DemoPass#2026!'),
            'notes' => 'Gunakan khusus Profil 1.',
            'version' => 1,
            'updated_by' => $admin->id,
        ]);

        Sanctum::actingAs($customer);

        // Saat grup masih WAITING_CREDENTIALS / order PAID -> akses Vault wajib ditolak
        $lockedRes = $this->getJson("/api/v1/vault/orders/{$order->id}");
        $this->assertTrue(in_array($lockedRes->status(), [403, 422], true));

        // Aktifkan grup & order -> server mendekripsi dan mencatat credential_access_logs
        $group->update([
            'status' => GroupStatus::ACTIVE->value,
            'starts_at' => now(),
            'ends_at' => now()->addDays(30),
        ]);
        $order->update(['status' => OrderStatus::ACTIVE->value]);

        $activeRes = $this->getJson("/api/v1/vault/orders/{$order->id}");
        $activeRes->assertStatus(200)
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.credentials.account_email', 'netflix.grup@barengan-demo.id')
            ->assertJsonPath('data.credentials.password', 'DemoPass#2026!')
            ->assertJsonPath('data.credentials.profile_label', 'Profil 1');

        $this->assertDatabaseHas('credential_access_logs', [
            'credential_id' => $credential->id,
            'user_id' => $customer->id,
            'order_id' => $order->id,
        ]);
    }

    // -------------------------------------------------------------------------
    // Helper Seeder Internal (Self-Contained, Sesuai Kontrak erd.md)
    // -------------------------------------------------------------------------

    private function createUser(string $role, string $email, float $balance = 0): User
    {
        return User::create([
            'name' => Str::before($email, '@'),
            'email' => $email,
            'phone' => '081234567890',
            'password' => Hash::make('password123'),
            'role' => $role,
            'balance' => $balance,
        ]);
    }

    private function createPlan(int $capacity, float $price, string $accessType): Plan
    {
        $category = Category::firstOrCreate(
            ['slug' => 'hiburan'],
            ['name' => 'Hiburan', 'icon' => 'tv']
        );

        $product = Product::create([
            'category_id' => $category->id,
            'name' => 'Produk Demo ' . Str::random(5),
            'slug' => 'produk-demo-' . Str::lower(Str::random(6)),
            'short_description' => 'Deskripsi singkat produk demo.',
            'description' => 'Deskripsi lengkap produk demo untuk feature test.',
            'usage_guide' => 'Ikuti panduan penggunaan di Credential Vault.',
            'publish_status' => ProductStatus::PUBLISHED->value,
        ]);

        return Plan::create([
            'product_id' => $product->id,
            'name' => '1 Bulan',
            'duration_days' => 30,
            'capacity' => $capacity,
            'price_per_slot' => $price,
            'open_duration_hours' => 72,
            'access_type' => $accessType,
            'is_active' => true,
        ]);
    }

    private function createGroup(
        Plan $plan,
        User $creator,
        string $status,
        ?Carbon $expiresAt = null
    ): Group {
        return Group::create([
            'code' => 'GRP-' . strtoupper(Str::random(6)),
            'plan_id' => $plan->id,
            'creator_user_id' => $creator->id,
            'status' => $status,
            'price_snapshot' => $plan->price_per_slot,
            'capacity_snapshot' => $plan->capacity,
            'duration_days_snapshot' => $plan->duration_days,
            'access_type_snapshot' => $plan->access_type,
            'opened_at' => now()->subHours(2),
            'expires_at' => $expiresAt ?? now()->addHours(70),
        ]);
    }

    private function createOrder(
        Group $group,
        User $user,
        string $status,
        string $paymentMethod,
        ?string $inviteEmail = null,
        ?string $profileLabel = null,
        ?Carbon $holdExpiresAt = null,
        ?Carbon $paidAt = null
    ): Order {
        return Order::create([
            'order_code' => 'ORD-' . now()->format('Ymd') . '-' . strtoupper(Str::random(5)),
            'group_id' => $group->id,
            'user_id' => $user->id,
            'status' => $status,
            'payment_method' => $paymentMethod,
            'price_snapshot' => $group->price_snapshot,
            'idempotency_key' => (string) Str::uuid(),
            'hold_expires_at' => $holdExpiresAt ?? now()->addMinutes(30),
            'rejection_count' => 0,
            'invite_email' => $inviteEmail,
            'profile_label' => $profileLabel,
            'terms_accepted_at' => now(),
            'paid_at' => $paidAt,
        ]);
    }

    private function createPaymentProof(Order $order, User $user, float $amountDeclared): PaymentProof
    {
        $fakePath = 'payment-proofs/' . Str::uuid() . '.jpg';
        Storage::disk('private')->put($fakePath, 'fake-image-content');

        return PaymentProof::create([
            'order_id' => $order->id,
            'user_id' => $user->id,
            'file_path' => $fakePath,
            'file_hash' => hash('sha256', 'fake-image-content-' . Str::uuid()),
            'is_duplicate_hash' => false,
            'amount_declared' => $amountDeclared,
            'status' => PaymentProofStatus::PENDING->value,
        ]);
    }

    public function test_order_show_returns_group_paid_count_and_masked_members_after_wallet_checkout(): void
    {
        $admin = $this->createUser(UserRole::ADMIN->value, 'admin-show-progress@barengan.test');
        $customer = User::factory()->create([
            'name' => 'Budi Santoso',
            'email' => 'budi-progress@barengan.test',
            'role' => UserRole::CUSTOMER->value,
            'balance' => 60000,
        ]);

        $plan = $this->createPlan(capacity: 5, price: 15000, accessType: AccessType::SHARED_LOGIN->value);
        $group = $this->createGroup($plan, $admin, GroupStatus::OPEN->value);

        Sanctum::actingAs($customer);
        $checkoutRes = $this->postJson('/api/v1/checkout', [
            'group_id' => $group->id,
            'payment_method' => PaymentMethod::WALLET->value,
            'terms_accepted' => true,
            'idempotency_key' => (string) Str::uuid(),
        ]);

        $checkoutRes->assertStatus(201);
        $orderId = $checkoutRes->json('data.id');

        $showRes = $this->getJson("/api/v1/orders/{$orderId}");
        $showRes->assertStatus(200)
            ->assertJsonPath('data.group.paid_count', 1)
            ->assertJsonPath('data.group.remaining_slots', 4)
            ->assertJsonPath('data.group.members.0.masked_name', 'B*** S***')
            ->assertJsonMissing(['email' => 'budi-progress@barengan.test']);
    }

    public function test_admin_verification_queue_includes_price_snapshot_private_proof_auth_and_bcmath_overpayment(): void
    {
        Storage::fake('private');

        $admin = $this->createUser(UserRole::ADMIN->value, 'admin-verif-r01@barengan.test');
        $customer = $this->createUser(UserRole::CUSTOMER->value, 'buyer-verif-r01@barengan.test', balance: 0);

        $plan = $this->createPlan(capacity: 4, price: 25000, accessType: AccessType::SHARED_LOGIN->value);
        $group = $this->createGroup($plan, $admin, GroupStatus::OPEN->value);
        $order = $this->createOrder($group, $customer, OrderStatus::PENDING_VERIFICATION->value, PaymentMethod::BANK_TRANSFER->value);
        $proof = $this->createPaymentProof($order, $customer, 25000.75);

        Sanctum::actingAs($customer);
        $this->getJson("/api/v1/admin/proofs/{$proof->id}/image")->assertStatus(403);

        Sanctum::actingAs($admin);
        $queueRes = $this->getJson('/api/v1/admin/verifications');
        $queueRes->assertStatus(200)
            ->assertJsonPath('data.0.order.order_code', $order->order_code)
            ->assertJsonPath('data.0.order.price_snapshot', '25000.00')
            ->assertJsonPath('data.0.order.group.code', $group->code);

        $this->get("/api/v1/admin/proofs/{$proof->id}/image")->assertStatus(200);
        $this->get('/api/v1/admin/proofs/999999/image')->assertStatus(404);

        $approveRes = $this->postJson("/api/v1/admin/verifications/{$proof->id}/approve", [
            'amount_received' => 25000.75,
        ]);

        $approveRes->assertStatus(200)
            ->assertJsonPath('data.overpayment_credited', '0.75');

        $customer->refresh();
        $this->assertSame('0.75', number_format((float) $customer->balance, 2, '.', ''));
    }
}