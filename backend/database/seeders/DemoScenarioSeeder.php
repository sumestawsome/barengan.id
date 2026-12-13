<?php

namespace Database\Seeders;

use App\Enums\AccessType;
use App\Enums\GroupStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentProofStatus;
use App\Enums\UserRole;
use App\Enums\WalletDirection;
use App\Enums\WalletTransactionStatus;
use App\Enums\WalletTransactionType;
use App\Models\Group;
use App\Models\Order;
use App\Models\PaymentProof;
use App\Models\Plan;
use App\Models\Product;
use App\Models\User;
use App\Models\WalletTransaction;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

class DemoScenarioSeeder extends Seeder
{
    /**
     * Menyiapkan data simulasi akademik untuk 8 Skenario Demo Wajib UAS Barengan.id.
     *
     * Catatan:
     * - Hanya untuk database demo/testing terisolasi (diblokir pada production & barengan_db).
     * - Aman dijalankan ulang (idempoten via code/order_code/idempotency_key); untuk mereset
     *   skenario yang sudah terlanjur dimutasi saat demo, jalankan:
     *   php artisan migrate:fresh --seed --seeder=DemoScenarioSeeder
     */
    public function run(): void
    {
        $dbName = DB::connection()->getDatabaseName();
        if (app()->isProduction() || $dbName === 'barengan_db') {
            throw new RuntimeException(
                "DemoScenarioSeeder dilarang dijalankan pada environment production atau database utama ({$dbName})."
            );
        }

        // Pastikan kategori, produk, dan paket dasar tersedia tanpa duplikasi
        $this->call([
            UserSeeder::class,
            CategorySeeder::class,
            ProductPlanFaqSeeder::class,
        ]);

        // 1. Akun Fiktif Demo (Hanya role customer & admin)
        $passwordHash = Hash::make('password123');

        $admin = User::updateOrCreate(
            ['email' => 'admin@barengan.id'],
            [
                'name' => 'Admin Barengan',
                'phone' => '081100000001',
                'password' => $passwordHash,
                'role' => UserRole::ADMIN,
                'balance' => 0.00,
            ]
        );

        User::updateOrCreate(
            ['email' => 'admin2@barengan.id'],
            [
                'name' => 'Admin Kedua (QA)',
                'phone' => '081100000002',
                'password' => $passwordHash,
                'role' => UserRole::ADMIN,
                'balance' => 0.00,
            ]
        );

        $budi = User::updateOrCreate(
            ['email' => 'budi@barengan.id'],
            [
                'name' => 'Budi Santoso',
                'phone' => '081234567890',
                'password' => $passwordHash,
                'role' => UserRole::CUSTOMER,
                'balance' => 500000.00,
            ]
        );

        $siti = User::updateOrCreate(
            ['email' => 'siti@barengan.id'],
            [
                'name' => 'Siti Aminah',
                'phone' => '081298765432',
                'password' => $passwordHash,
                'role' => UserRole::CUSTOMER,
                'balance' => 300000.00,
            ]
        );

        $andi = User::firstOrCreate(
            ['email' => 'andi@barengan.id'],
            [
                'name' => 'Andi Pratama',
                'phone' => '081233330001',
                'password' => $passwordHash,
                'role' => UserRole::CUSTOMER,
                'balance' => 150000.00,
            ]
        );

        $rina = User::firstOrCreate(
            ['email' => 'rina@barengan.id'],
            [
                'name' => 'Rina Kusuma',
                'phone' => '081233330002',
                'password' => $passwordHash,
                'role' => UserRole::CUSTOMER,
                'balance' => 150000.00,
            ]
        );

        $dewi = User::firstOrCreate(
            ['email' => 'dewi@barengan.id'],
            [
                'name' => 'Dewi Lestari',
                'phone' => '081233330003',
                'password' => $passwordHash,
                'role' => UserRole::CUSTOMER,
                'balance' => 150000.00,
            ]
        );

        // 2. Ambil Produk & Paket Katalog Resmi (Canva Pro Team INVITE 5 slot & Netflix UHD SHARED_LOGIN 4 slot)
        $canvaProduct = Product::where('slug', 'canva-pro-team')->firstOrFail();
        $canvaPlan = Plan::where('product_id', $canvaProduct->id)
            ->where('access_type', AccessType::INVITE)
            ->where('capacity', 5)
            ->firstOrFail();

        $netflixProduct = Product::where('slug', 'netflix-uhd')->firstOrFail();
        $netflixPlan = Plan::where('product_id', $netflixProduct->id)
            ->where('access_type', AccessType::SHARED_LOGIN)
            ->where('capacity', 4)
            ->firstOrFail();

        // Siapkan 1 berkas bukti fiktif privat untuk antrean verifikasi
        $proofPath = $this->ensureDemoProofFile();
        $proofHash = hash_file('sha256', Storage::disk('private')->path($proofPath));
        $now = now('UTC');
        $demoOpenSeconds = (int) round((float) config('barengan.group_open_hours', 0.08) * 3600);
        $demoHoldSeconds = (int) round((float) config('barengan.hold_minutes', 2) * 60);
        $demoSlaSeconds = (int) round((float) config('barengan.credential_sla_hard_hours', 0.07) * 3600);

        // =========================================================================
        // SKENARIO 1: Rebutan Slot Terakhir (Sisa 1 dari 4 slot Netflix UHD)
        // =========================================================================
        $gRace = Group::firstOrCreate(
            ['code' => 'GRP-DEMO-S1-RACE'],
            [
                'plan_id' => $netflixPlan->id,
                'creator_user_id' => $andi->id,
                'status' => GroupStatus::OPEN,
                'price_snapshot' => $netflixPlan->price_per_slot,
                'capacity_snapshot' => $netflixPlan->capacity,
                'duration_days_snapshot' => $netflixPlan->duration_days,
                'access_type_snapshot' => $netflixPlan->access_type,
                'opened_at' => $now->copy()->subMinutes(1),
                'expires_at' => $now->copy()->addSeconds(max(300, $demoOpenSeconds)),
            ]
        );
        $this->seedPaidOrder($gRace, $andi, 'ORD-DEMO-S1-01', $now);
        $this->seedPaidOrder($gRace, $rina, 'ORD-DEMO-S1-02', $now);
        $this->seedPaidOrder($gRace, $dewi, 'ORD-DEMO-S1-03', $now);

        // =========================================================================
        // SKENARIO 2: Checkout Instan Saldo Dompet (Canva Pro Team INVITE)
        // =========================================================================
        $gWallet = Group::firstOrCreate(
            ['code' => 'GRP-DEMO-S2-WALLET'],
            [
                'plan_id' => $canvaPlan->id,
                'creator_user_id' => $andi->id,
                'status' => GroupStatus::OPEN,
                'price_snapshot' => $canvaPlan->price_per_slot,
                'capacity_snapshot' => $canvaPlan->capacity,
                'duration_days_snapshot' => $canvaPlan->duration_days,
                'access_type_snapshot' => $canvaPlan->access_type,
                'opened_at' => $now->copy()->subMinutes(1),
                'expires_at' => $now->copy()->addSeconds(max(300, $demoOpenSeconds)),
            ]
        );
        $this->seedPaidOrder($gWallet, $andi, 'ORD-DEMO-S2-01', $now, 'andi-canva@example.test');

        // =========================================================================
        // SKENARIO 3: Penolakan Bukti & Revisi (Netflix UHD - Rina PENDING_VERIFICATION)
        // =========================================================================
        $gReject = Group::firstOrCreate(
            ['code' => 'GRP-DEMO-S3-REJECT'],
            [
                'plan_id' => $netflixPlan->id,
                'creator_user_id' => $andi->id,
                'status' => GroupStatus::OPEN,
                'price_snapshot' => $netflixPlan->price_per_slot,
                'capacity_snapshot' => $netflixPlan->capacity,
                'duration_days_snapshot' => $netflixPlan->duration_days,
                'access_type_snapshot' => $netflixPlan->access_type,
                'opened_at' => $now->copy()->subMinutes(1),
                'expires_at' => $now->copy()->addSeconds(max(300, $demoOpenSeconds)),
            ]
        );
        $this->seedPaidOrder($gReject, $andi, 'ORD-DEMO-S3-01', $now);
        $this->seedPendingProofOrder($gReject, $rina, 'ORD-DEMO-S3-02', $proofPath, $proofHash, $now);

        // =========================================================================
        // SKENARIO 4: Pelepasan Slot Timeout Hold (Canva Pro Team - Hold mepet habis)
        // =========================================================================
        $gTimeout = Group::firstOrCreate(
            ['code' => 'GRP-DEMO-S4-TIMEOUT'],
            [
                'plan_id' => $canvaPlan->id,
                'creator_user_id' => $andi->id,
                'status' => GroupStatus::OPEN,
                'price_snapshot' => $canvaPlan->price_per_slot,
                'capacity_snapshot' => $canvaPlan->capacity,
                'duration_days_snapshot' => $canvaPlan->duration_days,
                'access_type_snapshot' => $canvaPlan->access_type,
                'opened_at' => $now->copy()->subMinutes(2),
                'expires_at' => $now->copy()->addSeconds(max(300, $demoOpenSeconds)),
            ]
        );
        $this->seedPaidOrder($gTimeout, $andi, 'ORD-DEMO-S4-01', $now, 'andi-timeout@example.test');
        Order::firstOrCreate(
            ['order_code' => 'ORD-DEMO-S4-HOLD'],
            [
                'group_id' => $gTimeout->id,
                'user_id' => $dewi->id,
                'status' => OrderStatus::AWAITING_PAYMENT,
                'payment_method' => PaymentMethod::BANK_TRANSFER,
                'price_snapshot' => $gTimeout->price_snapshot,
                'hold_expires_at' => $now->copy()->addSeconds(min(20, $demoHoldSeconds)),
                'invite_email' => 'dewi-canva@example.test',
                'idempotency_key' => 'demo:order:s4-hold',
                'terms_accepted_at' => $now,
            ]
        );

        // =========================================================================
        // SKENARIO 5: Penyelamatan Masa Tenggang CLOSING (PAID 3 + PENDING_VERIFICATION 1 = 4)
        // =========================================================================
        $gClosing = Group::firstOrCreate(
            ['code' => 'GRP-DEMO-S5-CLOSING'],
            [
                'plan_id' => $netflixPlan->id,
                'creator_user_id' => $andi->id,
                'status' => GroupStatus::OPEN,
                'price_snapshot' => $netflixPlan->price_per_slot,
                'capacity_snapshot' => $netflixPlan->capacity,
                'duration_days_snapshot' => $netflixPlan->duration_days,
                'access_type_snapshot' => $netflixPlan->access_type,
                'opened_at' => $now->copy()->subMinutes(5),
                'expires_at' => $now->copy()->subSeconds(10),
            ]
        );
        $this->seedPaidOrder($gClosing, $andi, 'ORD-DEMO-S5-01', $now->copy()->subMinutes(4));
        $this->seedPaidOrder($gClosing, $rina, 'ORD-DEMO-S5-02', $now->copy()->subMinutes(3));
        $this->seedPaidOrder($gClosing, $dewi, 'ORD-DEMO-S5-03', $now->copy()->subMinutes(2));
        $this->seedPendingProofOrder($gClosing, $siti, 'ORD-DEMO-S5-04', $proofPath, $proofHash, $now->copy()->subMinutes(1));

        // =========================================================================
        // SKENARIO 6: Auto-Refund Idempoten (Grup gagal expired, 2 order PAID siap refund)
        // =========================================================================
        $gRefund = Group::firstOrCreate(
            ['code' => 'GRP-DEMO-S6-REFUND'],
            [
                'plan_id' => $canvaPlan->id,
                'creator_user_id' => $budi->id,
                'status' => GroupStatus::OPEN,
                'price_snapshot' => $canvaPlan->price_per_slot,
                'capacity_snapshot' => $canvaPlan->capacity,
                'duration_days_snapshot' => $canvaPlan->duration_days,
                'access_type_snapshot' => $canvaPlan->access_type,
                'opened_at' => $now->copy()->subMinutes(10),
                'expires_at' => $now->copy()->subMinutes(1),
            ]
        );
        $this->seedPaidOrder($gRefund, $budi, 'ORD-DEMO-S6-01', $now->copy()->subMinutes(8), 'budi-refund@example.test');
        $this->seedPaidOrder($gRefund, $siti, 'ORD-DEMO-S6-02', $now->copy()->subMinutes(7), 'siti-refund@example.test');

        // =========================================================================
        // SKENARIO 7: Pengamanan Credential Vault (SHARED_LOGIN & INVITE di WAITING_CREDENTIALS)
        // =========================================================================
        $gVaultSl = Group::firstOrCreate(
            ['code' => 'GRP-DEMO-S7-VAULTSL'],
            [
                'plan_id' => $netflixPlan->id,
                'creator_user_id' => $budi->id,
                'status' => GroupStatus::WAITING_CREDENTIALS,
                'price_snapshot' => $netflixPlan->price_per_slot,
                'capacity_snapshot' => $netflixPlan->capacity,
                'duration_days_snapshot' => $netflixPlan->duration_days,
                'access_type_snapshot' => $netflixPlan->access_type,
                'opened_at' => $now->copy()->subMinutes(4),
                'expires_at' => $now->copy()->addMinutes(5),
                'full_at' => $now->copy()->subMinute(),
                'credential_due_at' => $now->copy()->addSeconds(max(120, $demoSlaSeconds)),
            ]
        );
        $this->seedPaidOrder($gVaultSl, $budi, 'ORD-DEMO-S7-SL1', $now->copy()->subMinutes(3));
        $this->seedPaidOrder($gVaultSl, $andi, 'ORD-DEMO-S7-SL2', $now->copy()->subMinutes(3));
        $this->seedPaidOrder($gVaultSl, $rina, 'ORD-DEMO-S7-SL3', $now->copy()->subMinutes(2));
        $this->seedPaidOrder($gVaultSl, $dewi, 'ORD-DEMO-S7-SL4', $now->copy()->subMinutes(2));

        $gVaultInv = Group::firstOrCreate(
            ['code' => 'GRP-DEMO-S7-VAULTINV'],
            [
                'plan_id' => $canvaPlan->id,
                'creator_user_id' => $siti->id,
                'status' => GroupStatus::WAITING_CREDENTIALS,
                'price_snapshot' => $canvaPlan->price_per_slot,
                'capacity_snapshot' => $canvaPlan->capacity,
                'duration_days_snapshot' => $canvaPlan->duration_days,
                'access_type_snapshot' => $canvaPlan->access_type,
                'opened_at' => $now->copy()->subMinutes(4),
                'expires_at' => $now->copy()->addMinutes(5),
                'full_at' => $now->copy()->subMinute(),
                'credential_due_at' => $now->copy()->addSeconds(max(120, $demoSlaSeconds)),
            ]
        );
        $this->seedPaidOrder($gVaultInv, $siti, 'ORD-DEMO-S7-INV1', $now->copy()->subMinutes(3), 'siti-canva@example.test');
        $this->seedPaidOrder($gVaultInv, $andi, 'ORD-DEMO-S7-INV2', $now->copy()->subMinutes(3), 'andi-canva@example.test');
        $this->seedPaidOrder($gVaultInv, $rina, 'ORD-DEMO-S7-INV3', $now->copy()->subMinutes(2), 'rina-canva@example.test');
        $this->seedPaidOrder($gVaultInv, $dewi, 'ORD-DEMO-S7-INV4', $now->copy()->subMinutes(2), 'dewi-canva@example.test');
        $this->seedPaidOrder($gVaultInv, $budi, 'ORD-DEMO-S7-INV5', $now->copy()->subMinutes(1), 'budi-canva@example.test');

        // =========================================================================
        // SKENARIO 8: Pemblokiran Self-Approve Admin (Order + Proof milik admin@barengan.id)
        // =========================================================================
        $gSelf = Group::firstOrCreate(
            ['code' => 'GRP-DEMO-S8-SELF'],
            [
                'plan_id' => $netflixPlan->id,
                'creator_user_id' => $andi->id,
                'status' => GroupStatus::OPEN,
                'price_snapshot' => $netflixPlan->price_per_slot,
                'capacity_snapshot' => $netflixPlan->capacity,
                'duration_days_snapshot' => $netflixPlan->duration_days,
                'access_type_snapshot' => $netflixPlan->access_type,
                'opened_at' => $now->copy()->subMinutes(2),
                'expires_at' => $now->copy()->addSeconds(max(300, $demoOpenSeconds)),
            ]
        );
        $this->seedPaidOrder($gSelf, $andi, 'ORD-DEMO-S8-01', $now->copy()->subMinute());
        $this->seedPendingProofOrder($gSelf, $admin, 'ORD-DEMO-S8-SELF', $proofPath, $proofHash, $now);

        if ($this->command) {
            $this->command->info("DemoScenarioSeeder selesai pada database [{$dbName}]. Seluruh 8 skenario demo siap diuji.");
        }
    }

    private function seedPaidOrder(
        Group $group,
        User $user,
        string $orderCode,
        \DateTimeInterface $paidAt,
        ?string $inviteEmail = null
    ): Order {
        $order = Order::firstOrCreate(
            ['order_code' => $orderCode],
            [
                'group_id' => $group->id,
                'user_id' => $user->id,
                'status' => OrderStatus::PAID,
                'payment_method' => PaymentMethod::WALLET,
                'price_snapshot' => $group->price_snapshot,
                'invite_email' => $inviteEmail,
                'paid_at' => $paidAt,
                'idempotency_key' => 'demo:order:' . strtolower($orderCode),
                'terms_accepted_at' => $paidAt,
            ]
        );

        WalletTransaction::firstOrCreate(
            ['idempotency_key' => "debit:order:{$order->id}"],
            [
                'user_id' => $user->id,
                'order_id' => $order->id,
                'type' => WalletTransactionType::CHECKOUT_DEBIT,
                'direction' => WalletDirection::DEBIT,
                'status' => WalletTransactionStatus::POSTED,
                'amount' => $group->price_snapshot,
                'balance_after' => $user->balance,
                'note' => "Pembayaran simulasi demo {$orderCode}",
            ]
        );

        return $order;
    }

    private function seedPendingProofOrder(
        Group $group,
        User $user,
        string $orderCode,
        string $proofPath,
        string $proofHash,
        \DateTimeInterface $createdAt
    ): Order {
        $order = Order::firstOrCreate(
            ['order_code' => $orderCode],
            [
                'group_id' => $group->id,
                'user_id' => $user->id,
                'status' => OrderStatus::PENDING_VERIFICATION,
                'payment_method' => PaymentMethod::BANK_TRANSFER,
                'price_snapshot' => $group->price_snapshot,
                'hold_expires_at' => $createdAt->copy()->addMinutes(2),
                'idempotency_key' => 'demo:order:' . strtolower($orderCode),
                'terms_accepted_at' => $createdAt,
            ]
        );

        if (! PaymentProof::where('order_id', $order->id)->exists()) {
            PaymentProof::create([
                'order_id' => $order->id,
                'wallet_transaction_id' => null,
                'user_id' => $user->id,
                'file_path' => $proofPath,
                'file_hash' => $proofHash,
                'is_duplicate_hash' => false,
                'amount_declared' => $group->price_snapshot,
                'status' => PaymentProofStatus::PENDING,
            ]);
        }

        return $order;
    }

    private function ensureDemoProofFile(): string
    {
        $relativePath = 'payment-proofs/demo-proof-placeholder.png';
        if (! Storage::disk('private')->exists($relativePath)) {
            $png = base64_decode(
                'iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFElEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC',
                true
            );
            Storage::disk('private')->put($relativePath, $png ?: Str::random(32));
        }

        return $relativePath;
    }
}
