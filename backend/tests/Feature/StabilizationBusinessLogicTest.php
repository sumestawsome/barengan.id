<?php

namespace Tests\Feature;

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
use App\Models\AuditLog;
use App\Models\Category;
use App\Models\Group;
use App\Models\Order;
use App\Models\PaymentProof;
use App\Models\Plan;
use App\Models\Product;
use App\Models\User;
use App\Models\WalletTransaction;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class StabilizationBusinessLogicTest extends TestCase
{
    use RefreshDatabase;

    protected function seedCatalogPlan(int $capacity = 2, string $price = '25000.00'): Plan
    {
        $category = Category::create([
            'name' => 'Streaming',
            'slug' => 'streaming-' . Str::lower(Str::random(4)),
            'is_active' => true,
        ]);

        $product = Product::create([
            'category_id' => $category->id,
            'name' => 'Netflix Premium',
            'slug' => 'netflix-premium-' . Str::lower(Str::random(4)),
            'short_description' => 'Streaming 4K',
            'description' => 'Patungan Netflix 4K resmi',
            'usage_guide' => 'Login via Vault',
            'publish_status' => ProductStatus::PUBLISHED,
        ]);

        return Plan::create([
            'product_id' => $product->id,
            'name' => '1 Bulan',
            'duration_days' => 30,
            'capacity' => $capacity,
            'price_per_slot' => $price,
            'access_type' => AccessType::SHARED_LOGIN,
            'open_duration_hours' => 72,
            'is_active' => true,
        ]);
    }

    public function test_bl02_admin_wallet_adjustment_bcmath_idempotency_and_non_negative_guard(): void
    {
        $admin = User::factory()->create(['role' => UserRole::ADMIN]);
        $customer = User::factory()->create(['role' => UserRole::CUSTOMER, 'balance' => '10000.10']);

        // Customer dilarang melakukan adjustment (403)
        Sanctum::actingAs($customer);
        $this->postJson("/api/v1/admin/wallets/{$customer->id}/adjustments", [
            'direction' => 'CREDIT',
            'amount' => 1000,
            'reason' => 'Percobaan ilegal oleh customer',
            'idempotency_key' => 'adj:illegal:1',
        ])->assertStatus(403);

        // Admin CREDIT dengan presisi desimal BCMath (10000.10 + 0.20 = 10000.30)
        Sanctum::actingAs($admin);
        $creditRes = $this->postJson("/api/v1/admin/wallets/{$customer->id}/adjustments", [
            'direction' => 'CREDIT',
            'amount' => 0.20,
            'reason' => 'Koreksi selisih desimal transfer bank',
            'idempotency_key' => 'adj:bcmath:1',
        ]);

        $creditRes->assertStatus(201)
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.type', WalletTransactionType::ADJUSTMENT->value)
            ->assertJsonPath('data.direction', WalletDirection::CREDIT->value)
            ->assertJsonPath('data.status', WalletTransactionStatus::POSTED->value)
            ->assertJsonPath('data.balance_after', '10000.30');

        $this->assertSame('10000.30', (string) $customer->fresh()->balance);

        // Replay dengan idempotency_key dan payload sama -> idempoten (tidak kredit ganda)
        $replayRes = $this->postJson("/api/v1/admin/wallets/{$customer->id}/adjustments", [
            'direction' => 'CREDIT',
            'amount' => 0.20,
            'reason' => 'Koreksi selisih desimal transfer bank',
            'idempotency_key' => 'adj:bcmath:1',
        ]);
        $replayRes->assertStatus(201);
        $this->assertSame('10000.30', (string) $customer->fresh()->balance);
        $this->assertSame(1, WalletTransaction::where('idempotency_key', 'adj:bcmath:1')->count());

        // Replay dengan idempotency_key sama tapi payload berbeda -> 409 Conflict
        $this->postJson("/api/v1/admin/wallets/{$customer->id}/adjustments", [
            'direction' => 'CREDIT',
            'amount' => 5000,
            'reason' => 'Payload berbeda',
            'idempotency_key' => 'adj:bcmath:1',
        ])->assertStatus(409)
            ->assertJsonPath('errors.code', 'IDEMPOTENCY_PAYLOAD_MISMATCH');

        // Debit melebihi saldo -> 422 INSUFFICIENT_BALANCE (saldo tidak boleh negatif)
        $this->postJson("/api/v1/admin/wallets/{$customer->id}/adjustments", [
            'direction' => 'DEBIT',
            'amount' => 50000,
            'reason' => 'Debit melebihi saldo',
            'idempotency_key' => 'adj:overdebit:1',
        ])->assertStatus(422)
            ->assertJsonPath('errors.code', 'INSUFFICIENT_BALANCE');

        $this->assertSame('10000.30', (string) $customer->fresh()->balance);

        // Audit log tercatat
        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $admin->id,
            'action' => 'WALLET_ADJUSTMENT_POSTED',
            'entity_type' => 'wallet',
        ]);
    }

    public function test_bl01_correct_approval_enforces_dual_admin_reverses_overpayment_and_reopens_group(): void
    {
        $adminA = User::factory()->create(['role' => UserRole::ADMIN]);
        $adminB = User::factory()->create(['role' => UserRole::ADMIN]);
        $customer1 = User::factory()->create(['role' => UserRole::CUSTOMER, 'balance' => '5000.00']);
        $customer2 = User::factory()->create(['role' => UserRole::CUSTOMER, 'balance' => '0.00']);

        $plan = $this->seedCatalogPlan(2, '25000.00');
        $group = Group::create([
            'code' => 'GRP-CORR-01',
            'plan_id' => $plan->id,
            'creator_user_id' => $customer1->id,
            'status' => GroupStatus::WAITING_CREDENTIALS,
            'price_snapshot' => '25000.00',
            'capacity_snapshot' => 2,
            'duration_days_snapshot' => 30,
            'access_type_snapshot' => AccessType::SHARED_LOGIN,
            'opened_at' => now('UTC')->subHours(2),
            'expires_at' => now('UTC')->addHours(70),
            'full_at' => now('UTC')->subMinutes(10),
            'credential_due_at' => now('UTC')->addHours(48),
        ]);

        $order1 = Order::create([
            'order_code' => 'ORD-CORR-001',
            'group_id' => $group->id,
            'user_id' => $customer1->id,
            'status' => OrderStatus::PAID,
            'payment_method' => PaymentMethod::BANK_TRANSFER,
            'price_snapshot' => '25000.00',
            'idempotency_key' => 'chk:corr:1',
            'terms_accepted_at' => now('UTC'),
            'paid_at' => now('UTC')->subMinutes(15),
        ]);

        Order::create([
            'order_code' => 'ORD-CORR-002',
            'group_id' => $group->id,
            'user_id' => $customer2->id,
            'status' => OrderStatus::PAID,
            'payment_method' => PaymentMethod::WALLET,
            'price_snapshot' => '25000.00',
            'idempotency_key' => 'chk:corr:2',
            'terms_accepted_at' => now('UTC'),
            'paid_at' => now('UTC')->subMinutes(10),
        ]);

        $proof1 = PaymentProof::create([
            'order_id' => $order1->id,
            'user_id' => $customer1->id,
            'file_path' => 'payment-proofs/sample.jpg',
            'file_hash' => hash('sha256', 'sample-proof-1'),
            'is_duplicate_hash' => false,
            'amount_declared' => '30000.00',
            'amount_received' => '30000.00',
            'status' => PaymentProofStatus::APPROVED,
            'reviewed_by' => $adminA->id,
            'reviewed_at' => now('UTC')->subMinutes(15),
        ]);

        // Simulasikan overpayment PAYMENT_CREDIT Rp 5.000 yang sudah POSTED sebelumnya
        $overpaymentTx = WalletTransaction::create([
            'user_id' => $customer1->id,
            'order_id' => $order1->id,
            'type' => WalletTransactionType::PAYMENT_CREDIT,
            'direction' => WalletDirection::CREDIT,
            'status' => WalletTransactionStatus::POSTED,
            'amount' => '5000.00',
            'balance_after' => '5000.00',
            'idempotency_key' => "payment_credit:proof:{$proof1->id}",
            'note' => 'Kelebihan bayar sebelumnya',
        ]);

        // 1. Admin A (penyetuju awal) mencoba mengoreksi sendiri -> 403 + audit log persisten
        Sanctum::actingAs($adminA);
        $this->postJson("/api/v1/admin/groups/{$group->id}/correct-approval", [
            'order_id' => $order1->id,
            'reason' => 'Mutasi bank ternyata belum masuk rekening',
        ])->assertStatus(403)
            ->assertJsonPath('status', 'error')
            ->assertJsonPath('errors.code', 'SAME_ADMIN_CORRECTION_FORBIDDEN');

        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $adminA->id,
            'action' => 'CORRECTION_SAME_ADMIN_BLOCKED',
            'entity_type' => 'group',
            'entity_id' => (string) $group->id,
        ]);

        // 2. Admin B (admin berbeda) berhasil melakukan koreksi
        Sanctum::actingAs($adminB);
        $res = $this->postJson("/api/v1/admin/groups/{$group->id}/correct-approval", [
            'order_id' => $order1->id,
            'reason' => 'Verifikasi ulang mutasi bank: dana belum diterima',
        ]);

        $res->assertStatus(200)
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.group.status', GroupStatus::OPEN->value)
            ->assertJsonPath('data.order.status', OrderStatus::CANCELLED->value);

        $group->refresh();
        $order1->refresh();
        $proof1->refresh();
        $customer1->refresh();

        $this->assertSame(GroupStatus::OPEN, $group->status);
        $this->assertNull($group->full_at);
        $this->assertNull($group->credential_due_at);
        $this->assertTrue($group->expires_at->greaterThan(now('UTC')->addHours(23)));

        $this->assertSame(OrderStatus::CANCELLED, $order1->status);
        $this->assertSame(PaymentProofStatus::REJECTED, $proof1->status);

        // Overpayment Rp 5.000 dibalik lewat ADJUSTMENT DEBIT immutable (baris PAYMENT_CREDIT tetap POSTED)
        $this->assertSame('0.00', (string) $customer1->balance);
        $this->assertSame(WalletTransactionStatus::POSTED, $overpaymentTx->fresh()->status);
        $this->assertDatabaseHas('wallet_transactions', [
            'user_id' => $customer1->id,
            'type' => WalletTransactionType::ADJUSTMENT->value,
            'direction' => WalletDirection::DEBIT->value,
            'status' => WalletTransactionStatus::POSTED->value,
            'amount' => '5000.00',
            'idempotency_key' => "adj:correct-approval:proof:{$proof1->id}",
        ]);

        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $adminB->id,
            'action' => 'CORRECT_APPROVAL',
            'entity_type' => 'group',
            'entity_id' => (string) $group->id,
        ]);

        // 3. Grup ACTIVE tidak boleh dikoreksi (422)
        $group->update(['status' => GroupStatus::ACTIVE]);
        $this->postJson("/api/v1/admin/groups/{$group->id}/correct-approval", [
            'order_id' => $order1->id,
            'reason' => 'Mencoba koreksi saat grup sudah aktif',
        ])->assertStatus(422)
            ->assertJsonPath('errors.code', 'CORRECTION_NOT_ALLOWED');
    }

    public function test_bl03_late_transfer_reconciliation_credits_wallet_idempotently_without_reactivating_order(): void
    {
        $admin = User::factory()->create(['role' => UserRole::ADMIN]);
        $customer = User::factory()->create(['role' => UserRole::CUSTOMER, 'balance' => '1000.00']);
        $plan = $this->seedCatalogPlan(3, '25000.00');

        $group = Group::create([
            'code' => 'GRP-LATE-01',
            'plan_id' => $plan->id,
            'creator_user_id' => $customer->id,
            'status' => GroupStatus::OPEN,
            'price_snapshot' => '25000.00',
            'capacity_snapshot' => 3,
            'duration_days_snapshot' => 30,
            'access_type_snapshot' => AccessType::SHARED_LOGIN,
            'opened_at' => now('UTC')->subHours(1),
            'expires_at' => now('UTC')->addHours(71),
        ]);

        $cancelledOrder = Order::create([
            'order_code' => 'ORD-LATE-001',
            'group_id' => $group->id,
            'user_id' => $customer->id,
            'status' => OrderStatus::CANCELLED,
            'payment_method' => PaymentMethod::BANK_TRANSFER,
            'price_snapshot' => '25000.00',
            'idempotency_key' => 'chk:late:1',
            'terms_accepted_at' => now('UTC')->subHour(),
            'cancel_reason' => 'Batas waktu hold 30 menit habis.',
        ]);

        Sanctum::actingAs($admin);

        // Rekonsiliasi pertama -> kredit 25000.00 sebagai PAYMENT_CREDIT, order tetap CANCELLED
        $res1 = $this->postJson("/api/v1/admin/orders/{$cancelledOrder->id}/reconcile-late-transfer", [
            'amount_received' => 25000,
            'bank_reference' => 'BCA-20261215-001',
            'note' => 'Customer transfer 10 menit setelah hold habis',
        ]);

        $res1->assertStatus(200)
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.order_status', OrderStatus::CANCELLED->value)
            ->assertJsonPath('data.idempotent_replay', false)
            ->assertJsonPath('data.credited_amount', '25000.00');

        $this->assertSame(OrderStatus::CANCELLED, $cancelledOrder->fresh()->status);
        $this->assertSame('26000.00', (string) $customer->fresh()->balance);

        // Replay dengan referensi bank yang sama -> idempoten, tidak kredit ganda
        $res2 = $this->postJson("/api/v1/admin/orders/{$cancelledOrder->id}/reconcile-late-transfer", [
            'amount_received' => 25000,
            'bank_reference' => 'BCA-20261215-001',
            'note' => 'Customer transfer 10 menit setelah hold habis',
        ]);

        $res2->assertStatus(200)
            ->assertJsonPath('data.idempotent_replay', true);

        $this->assertSame('26000.00', (string) $customer->fresh()->balance);

        // Referensi transfer bank yang sama TIDAK boleh dikreditkan lagi lewat order CANCELLED lain (409)
        $otherCancelledOrder = Order::create([
            'order_code' => 'ORD-LATE-003',
            'group_id' => $group->id,
            'user_id' => $customer->id,
            'status' => OrderStatus::CANCELLED,
            'payment_method' => PaymentMethod::BANK_TRANSFER,
            'price_snapshot' => '25000.00',
            'idempotency_key' => 'chk:late:3',
            'terms_accepted_at' => now('UTC')->subHour(),
            'cancel_reason' => 'Order lain yang juga batal.',
        ]);

        $this->postJson("/api/v1/admin/orders/{$otherCancelledOrder->id}/reconcile-late-transfer", [
            'amount_received' => 25000,
            'bank_reference' => 'BCA-20261215-001',
            'note' => 'Percobaan klaim ulang referensi bank sama pada order berbeda',
        ])->assertStatus(409)
            ->assertJsonPath('errors.code', 'BANK_REFERENCE_ALREADY_RECONCILED');

        $this->assertSame('26000.00', (string) $customer->fresh()->balance);

        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $admin->id,
            'action' => 'RECONCILE_LATE_TRANSFER',
            'entity_type' => 'order',
            'entity_id' => (string) $cancelledOrder->id,
        ]);

        // Order PAID tidak boleh direkonsiliasi sebagai late transfer (422)
        $paidOrder = Order::create([
            'order_code' => 'ORD-LATE-002',
            'group_id' => $group->id,
            'user_id' => $customer->id,
            'status' => OrderStatus::PAID,
            'payment_method' => PaymentMethod::WALLET,
            'price_snapshot' => '25000.00',
            'idempotency_key' => 'chk:late:2',
            'terms_accepted_at' => now('UTC'),
            'paid_at' => now('UTC'),
        ]);

        $this->postJson("/api/v1/admin/orders/{$paidOrder->id}/reconcile-late-transfer", [
            'amount_received' => 25000,
            'bank_reference' => 'BCA-20261215-002',
            'note' => 'Seharusnya ditolak karena order sudah PAID',
        ])->assertStatus(422)
            ->assertJsonPath('errors.code', 'ORDER_NOT_ELIGIBLE_FOR_LATE_TRANSFER');
    }

    public function test_bl04_public_and_draft_group_progress_endpoint_with_data_minimization(): void
    {
        $admin = User::factory()->create(['role' => UserRole::ADMIN]);
        $creator = User::factory()->create(['role' => UserRole::CUSTOMER]);
        $otherUser = User::factory()->create(['role' => UserRole::CUSTOMER]);
        $plan = $this->seedCatalogPlan(4, '25000.00');

        $openGroup = Group::create([
            'code' => 'GRP-PUB-01',
            'plan_id' => $plan->id,
            'creator_user_id' => $creator->id,
            'status' => GroupStatus::OPEN,
            'price_snapshot' => '25000.00',
            'capacity_snapshot' => 4,
            'duration_days_snapshot' => 30,
            'access_type_snapshot' => AccessType::SHARED_LOGIN,
            'opened_at' => now('UTC'),
            'expires_at' => now('UTC')->addHours(72),
        ]);

        Order::create([
            'order_code' => 'ORD-PUB-1',
            'group_id' => $openGroup->id,
            'user_id' => $creator->id,
            'status' => OrderStatus::PAID,
            'payment_method' => PaymentMethod::WALLET,
            'price_snapshot' => '25000.00',
            'idempotency_key' => 'chk:pub:1',
            'terms_accepted_at' => now('UTC'),
            'paid_at' => now('UTC'),
        ]);

        Order::create([
            'order_code' => 'ORD-PUB-2',
            'group_id' => $openGroup->id,
            'user_id' => $otherUser->id,
            'status' => OrderStatus::AWAITING_PAYMENT,
            'payment_method' => PaymentMethod::BANK_TRANSFER,
            'price_snapshot' => '25000.00',
            'idempotency_key' => 'chk:pub:2',
            'hold_expires_at' => now('UTC')->addMinutes(30),
            'terms_accepted_at' => now('UTC'),
        ]);

        // Publik dapat mengakses grup OPEN tanpa bocoran PII/orders/credentials
        $pubRes = $this->getJson("/api/v1/groups/{$openGroup->id}");
        $pubRes->assertStatus(200)
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.paid_count', 1)
            ->assertJsonPath('data.locked_count', 2)
            ->assertJsonPath('data.remaining_slots', 2)
            ->assertJsonStructure(['status', 'message', 'data', 'meta', 'server_time']);

        $data = $pubRes->json('data');
        $this->assertArrayNotHasKey('orders', $data);
        $this->assertArrayNotHasKey('credential', $data);
        $this->assertArrayNotHasKey('credentials', $data);
        $this->assertArrayNotHasKey('payment_proofs', $data);

        // Grup DRAFT diblokir untuk guest & user lain, diizinkan untuk creator & admin
        $draftGroup = Group::create([
            'code' => 'GRP-DRF-01',
            'plan_id' => $plan->id,
            'creator_user_id' => $creator->id,
            'status' => GroupStatus::DRAFT,
            'price_snapshot' => '25000.00',
            'capacity_snapshot' => 4,
            'duration_days_snapshot' => 30,
            'access_type_snapshot' => AccessType::SHARED_LOGIN,
        ]);

        $this->getJson("/api/v1/groups/{$draftGroup->id}")
            ->assertStatus(403)
            ->assertJsonPath('errors.code', 'DRAFT_GROUP_FORBIDDEN');

        Sanctum::actingAs($otherUser);
        $this->getJson("/api/v1/groups/{$draftGroup->id}")
            ->assertStatus(403)
            ->assertJsonPath('errors.code', 'DRAFT_GROUP_FORBIDDEN');

        Sanctum::actingAs($creator);
        $this->getJson("/api/v1/groups/{$draftGroup->id}")
            ->assertStatus(200)
            ->assertJsonPath('data.status', GroupStatus::DRAFT->value);

        Sanctum::actingAs($admin);
        $this->getJson("/api/v1/groups/{$draftGroup->id}")
            ->assertStatus(200)
            ->assertJsonPath('data.status', GroupStatus::DRAFT->value);
    }

    public function test_be_fix05_all_seven_scheduled_commands_execute_cleanly(): void
    {
        $commands = [
            'barengan:expire-payment-holds',
            'barengan:expire-revisions',
            'barengan:evaluate-group-expiry',
            'barengan:evaluate-closing-grace',
            'barengan:enforce-credential-sla',
            'barengan:process-refunds',
            'barengan:process-subscription-lifecycle',
        ];

        foreach ($commands as $cmd) {
            $exitCode = Artisan::call($cmd);
            $this->assertSame(0, $exitCode, "Scheduled command {$cmd} failed with exit code {$exitCode}");
        }
    }
}
