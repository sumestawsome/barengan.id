<?php

namespace App\Services\Order;

use App\Enums\AccessType;
use App\Enums\GroupStatus;
use App\Enums\InviteStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Models\Group;
use App\Models\Order;
use App\Models\Plan;
use App\Models\User;
use App\Services\Group\GroupLifecycleService;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\HttpKernel\Exception\HttpException;

class CheckoutService
{
    public function __construct(
        protected GroupLifecycleService $groupLifecycleService,
        // Inject SlotCounter & WalletService yang sudah tersedia di project
    ) {}

    /**
     * Alur Request Grup Baru + Otomatis Checkout Peserta #1.
     */
    public function requestGroupAndCheckout(User $user, array $dto): Order
    {
        return DB::transaction(function () use ($user, $dto) {
            $plan = Plan::with('product')->findOrFail($dto['plan_id']);
            $group = $this->groupLifecycleService->requestNewGroup($user, $plan);

            $dto['group_id'] = $group->id;
            return $this->processAtomicCheckout($user, $dto);
        });
    }

    /**
     * Checkout atomik ke grup OPEN atau DRAFT milik creator.
     */
    public function checkout(User $user, array $dto): Order
    {
        // Idempotency check di awal untuk mencegah double-click
        if (!empty($dto['idempotency_key'])) {
            $existing = Order::where('idempotency_key', $dto['idempotency_key'])->first();
            if ($existing) {
                return $existing;
            }
        }

        return DB::transaction(function () use ($user, $dto) {
            return $this->processAtomicCheckout($user, $dto);
        });
    }

    protected function processAtomicCheckout(User $user, array $dto): Order
    {
        $now = now()->utc();

        // 1. WAJIB KUNCI BARIS GROUP TERLEBIH DAHULU (Pessimistic Lock)
        $group = Group::where('id', $dto['group_id'])->lockForUpdate()->firstOrFail();

        // 2. Validasi Status Grup & Kepemilikan DRAFT
        if ($group->status === GroupStatus::DRAFT) {
            if ((int) $group->creator_user_id !== (int) $user->id) {
                throw new HttpException(403, 'Grup DRAFT hanya dapat diakses oleh pembuatnya.');
            }
        } elseif ($group->status === GroupStatus::OPEN) {
            if ($group->expires_at && $group->expires_at->lte($now)) {
                throw new HttpException(422, 'Batas waktu pengumpulan peserta grup ini telah berakhir.');
            }
        } else {
            throw new HttpException(422, 'Grup tidak sedang menerima pendaftaran peserta baru.');
        }

        // 3. Hitung Slot Terpakai dari Database (Mengunci Slot: AWAITING_PAYMENT, PENDING_VERIFICATION, REVISION_REQUIRED, PAID, ACTIVE)
        $usedSlots = Order::where('group_id', $group->id)
            ->whereIn('status', [
                OrderStatus::AWAITING_PAYMENT,
                OrderStatus::PENDING_VERIFICATION,
                OrderStatus::REVISION_REQUIRED,
                OrderStatus::PAID,
                OrderStatus::ACTIVE,
            ])
            ->count();

        if ($usedSlots >= $group->capacity_snapshot) {
            throw new ConflictHttpException('Maaf, kuota grup baru saja penuh.');
        }

        // 4. Validasi Aturan Bisnis & Input
        if (empty($dto['terms_accepted'])) {
            throw new HttpException(422, 'Anda wajib menyetujui syarat dan ketentuan layanan.');
        }

        if ($group->access_type_snapshot === AccessType::INVITE && empty($dto['invite_email'])) {
            throw new HttpException(422, 'Email tujuan undangan wajib diisi untuk produk INVITE.');
        }

        $paymentMethod = PaymentMethod::from($dto['payment_method']);
        $price = $group->price_snapshot;
        $holdMinutes = (int) config('barengan.hold_minutes', 30);

        // Jika grup masih DRAFT (belum punya expires_at), hold_expires_at = now + 30 menit
        // Jika grup OPEN (punya expires_at), pangkas agar tidak melampaui expires_at
        $defaultHold = $now->copy()->addMinutes($holdMinutes);
        $holdExpiresAt = $group->expires_at
            ? ($defaultHold->lt($group->expires_at) ? $defaultHold : $group->expires_at)
            : $defaultHold;

        $orderStatus = OrderStatus::AWAITING_PAYMENT;
        $paidAt = null;

        // 5. Jika WALLET: Kunci baris User -> Validasi Saldo -> Debit Atomik
        if ($paymentMethod === PaymentMethod::WALLET) {
            $lockedUser = User::where('id', $user->id)->lockForUpdate()->firstOrFail();

            if (bccomp((string) $lockedUser->balance, (string) $price, 2) < 0) {
                throw new HttpException(422, 'Saldo dompet tidak mencukupi untuk menyelesaikan pembayaran.');
            }

            $orderStatus = OrderStatus::PAID;
            $paidAt = $now;
            $holdExpiresAt = null;
        }

        // 6. Simpan Order (Menangkap duplicate active_slot_key -> 409 Conflict)
        try {
            $order = Order::create([
                'order_code' => $this->generateOrderCode($now),
                'group_id' => $group->id,
                'user_id' => $user->id,
                'status' => $orderStatus,
                'payment_method' => $paymentMethod,
                'price_snapshot' => $price,
                'idempotency_key' => $dto['idempotency_key'] ?? (string) Str::uuid(),
                'hold_expires_at' => $holdExpiresAt,
                'invite_email' => $group->access_type_snapshot === AccessType::INVITE ? $dto['invite_email'] : null,
                'invite_status' => $group->access_type_snapshot === AccessType::INVITE ? InviteStatus::PENDING : null,
                'terms_accepted_at' => $now,
                'paid_at' => $paidAt,
            ]);
        } catch (QueryException $e) {
            if (($e->errorInfo[1] ?? null) === 1062) {
                throw new ConflictHttpException('Anda sudah memiliki pesanan aktif pada grup ini.');
            }
            throw $e;
        }

        // 7. Eksekusi Debit Ledger & Transisi Status Grup jika langsung PAID via WALLET
        if ($paymentMethod === PaymentMethod::WALLET) {
            $this->debitWalletForOrder($lockedUser, $order, $price);
            $this->handleOrderPaidTransitions($group);
        }

        return $order->fresh(['group']);
    }

    /**
     * Pembatalan mandiri terbatas: HANYA untuk AWAITING_PAYMENT & REVISION_REQUIRED.
     */
    public function cancelOrder(Order $order, User $user, ?string $reason = null): Order
    {
        if ((int) $order->user_id !== (int) $user->id) {
            throw new HttpException(403, 'Anda tidak memiliki akses ke pesanan ini.');
        }

        return DB::transaction(function () use ($order, $reason) {
            $lockedOrder = Order::where('id', $order->id)->lockForUpdate()->firstOrFail();

            if (!in_array($lockedOrder->status, [OrderStatus::AWAITING_PAYMENT, OrderStatus::REVISION_REQUIRED])) {
                throw new HttpException(422, 'Order yang sudah dibayar atau sedang diverifikasi tidak dapat dibatalkan mandiri.');
            }

            $lockedOrder->update([
                'status' => OrderStatus::CANCELLED,
                'hold_expires_at' => null,
                'revision_expires_at' => null,
                'cancel_reason' => $reason ?? 'Dibatalkan secara mandiri oleh pelanggan.',
            ]);

            // Jika order #1 dari grup DRAFT dibatalkan -> grup DRAFT ikut CANCELLED
            $group = Group::where('id', $lockedOrder->group_id)->lockForUpdate()->firstOrFail();
            if ($group->status === GroupStatus::DRAFT) {
                $group->update([
                    'status' => GroupStatus::CANCELLED,
                    'cancel_reason' => 'Peserta pertama membatalkan pesanan grup DRAFT.',
                ]);
            }

            return $lockedOrder->fresh(['group']);
        });
    }

    /**
     * Ganti metode bayar dari BANK_TRANSFER ke WALLET tanpa memperpanjang timer.
     */
    public function switchToWallet(Order $order, User $user): Order
    {
        if ((int) $order->user_id !== (int) $user->id) {
            throw new HttpException(403, 'Anda tidak memiliki akses ke pesanan ini.');
        }

        return DB::transaction(function () use ($order, $user) {
            $now = now()->utc();
            $group = Group::where('id', $order->group_id)->lockForUpdate()->firstOrFail();
            $lockedOrder = Order::where('id', $order->id)->lockForUpdate()->firstOrFail();

            if (!in_array($lockedOrder->status, [OrderStatus::AWAITING_PAYMENT, OrderStatus::REVISION_REQUIRED])) {
                throw new HttpException(422, 'Metode pembayaran hanya dapat diubah saat menunggu pembayaran atau revisi.');
            }

            // Lazy Deadline Check (tanpa perpanjangan timer)
            if ($lockedOrder->status === OrderStatus::AWAITING_PAYMENT && $lockedOrder->hold_expires_at?->lte($now)) {
                throw new HttpException(422, 'Batas waktu pembayaran pesanan telah habis.');
            }
            if ($lockedOrder->status === OrderStatus::REVISION_REQUIRED && $lockedOrder->revision_expires_at?->lte($now)) {
                throw new HttpException(422, 'Batas waktu revisi pembayaran telah habis.');
            }

            $lockedUser = User::where('id', $user->id)->lockForUpdate()->firstOrFail();
            $price = $lockedOrder->price_snapshot;

            if (bccomp((string) $lockedUser->balance, (string) $price, 2) < 0) {
                throw new HttpException(422, 'Saldo dompet tidak mencukupi.');
            }

            $lockedOrder->update([
                'payment_method' => PaymentMethod::WALLET,
                'status' => OrderStatus::PAID,
                'paid_at' => $now,
                'hold_expires_at' => null,
                'revision_expires_at' => null,
            ]);

            $this->debitWalletForOrder($lockedUser, $lockedOrder, $price);
            $this->handleOrderPaidTransitions($group);

            return $lockedOrder->fresh(['group']);
        });
    }

    protected function handleOrderPaidTransitions(Group $group): void
    {
        if ($group->status === GroupStatus::DRAFT) {
            $group = $this->groupLifecycleService->activateDraftToOpen($group);
        }

        $this->groupLifecycleService->checkAndMarkFull($group);
    }

    protected function debitWalletForOrder(User $lockedUser, Order $order, string $amount): void
    {
        // Catatan: Jika WalletService sudah tersedia di project Anda, panggil $this->walletService->debit(...) di sini.
        // Berikut fallback atomik sesuai spesifikasi tabel wallet_transactions di erd.md:
        $newBalance = bcsub((string) $lockedUser->balance, $amount, 2);
        $lockedUser->update(['balance' => $newBalance]);

        DB::table('wallet_transactions')->insert([
            'user_id' => $lockedUser->id,
            'order_id' => $order->id,
            'type' => 'CHECKOUT_DEBIT',
            'direction' => 'DEBIT',
            'status' => 'POSTED',
            'amount' => $amount,
            'balance_after' => $newBalance,
            'idempotency_key' => "debit:order:{$order->id}",
            'note' => "Pembayaran order {$order->order_code}",
            'created_at' => now()->utc(),
            'updated_at' => now()->utc(),
        ]);
    }

    private function generateOrderCode($now): string
    {
        return sprintf('ORD-%s-%s', $now->format('Ymd'), strtoupper(Str::random(5)));
    }
}