<?php

namespace App\Services\Order;

use App\Contracts\SlotCounter;
use App\Enums\AccessType;
use App\Enums\GroupStatus;
use App\Enums\InviteStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Exceptions\BusinessException;
use App\Models\Group;
use App\Models\Order;
use App\Models\Plan;
use App\Models\User;
use App\Services\Group\GroupLifecycleService;
use Illuminate\Database\QueryException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class CheckoutService
{
    public function __construct(
        protected GroupLifecycleService $groupLifecycleService,
        protected SlotCounter $slotCounter
    ) {}

    /**
     * Alur Request Grup Baru + Otomatis Checkout Peserta #1.
     */
    public function requestGroupAndCheckout(User $user, array $dto): Order
    {
        if (!empty($dto['idempotency_key'])) {
            $existing = $this->resolveExistingIdempotentOrder($user, (string) $dto['idempotency_key'], $dto, true);
            if ($existing !== null) {
                return $existing;
            }
        }

        try {
            return DB::transaction(function () use ($user, $dto) {
                $plan = Plan::with('product')->findOrFail($dto['plan_id']);
                $group = $this->groupLifecycleService->requestNewGroup($user, $plan);

                $dto['group_id'] = $group->id;
                return $this->processAtomicCheckout($user, $dto, true);
            });
        } catch (UniqueConstraintViolationException|QueryException $e) {
            if ($this->isUniqueConstraintViolation($e) && !empty($dto['idempotency_key'])) {
                $existing = $this->resolveExistingIdempotentOrder($user, (string) $dto['idempotency_key'], $dto, true);
                if ($existing !== null) {
                    return $existing;
                }
            }

            if ($this->isUniqueConstraintViolation($e)) {
                throw new BusinessException('Anda sudah memiliki pesanan aktif pada grup ini.', 409, 'DUPLICATE_ACTIVE_ORDER');
            }

            throw $e;
        }
    }

    /**
     * Checkout atomik ke grup OPEN atau DRAFT milik creator.
     */
    public function checkout(User $user, array $dto): Order
    {
        if (!empty($dto['idempotency_key'])) {
            $existing = $this->resolveExistingIdempotentOrder($user, (string) $dto['idempotency_key'], $dto, false);
            if ($existing !== null) {
                return $existing;
            }
        }

        try {
            return DB::transaction(function () use ($user, $dto) {
                return $this->processAtomicCheckout($user, $dto, false);
            });
        } catch (UniqueConstraintViolationException|QueryException $e) {
            if ($this->isUniqueConstraintViolation($e) && !empty($dto['idempotency_key'])) {
                $existing = $this->resolveExistingIdempotentOrder($user, (string) $dto['idempotency_key'], $dto, false);
                if ($existing !== null) {
                    return $existing;
                }
            }

            if ($this->isUniqueConstraintViolation($e)) {
                throw new BusinessException('Anda sudah memiliki pesanan aktif pada grup ini.', 409, 'DUPLICATE_ACTIVE_ORDER');
            }

            throw $e;
        }
    }

    protected function resolveExistingIdempotentOrder(User $user, string $idempotencyKey, array $dto, bool $isGroupRequest): ?Order
    {
        $existing = Order::with('group')
            ->where('idempotency_key', $idempotencyKey)
            ->first();

        if (! $existing) {
            return null;
        }

        // SEC-01: Larang keras kebocoran order lintas akun; pesan generik tanpa detail pemilik/order lain
        if ((int) $existing->user_id !== (int) $user->id) {
            throw new BusinessException(
                'Idempotency key sudah digunakan dan tidak dapat dipakai ulang.',
                409,
                'IDEMPOTENCY_KEY_CONFLICT'
            );
        }

        // SEC-01: Validasi kesesuaian payload untuk pemilik yang sama
        $existingMethod = $existing->payment_method instanceof PaymentMethod
            ? $existing->payment_method->value
            : (string) $existing->payment_method;

        if ($existingMethod !== (string) ($dto['payment_method'] ?? '')) {
            throw new BusinessException(
                'Idempotency key sudah digunakan dengan parameter pesanan yang berbeda.',
                409,
                'IDEMPOTENCY_PAYLOAD_MISMATCH'
            );
        }

        if ($isGroupRequest) {
            if ((int) ($existing->group?->plan_id ?? 0) !== (int) ($dto['plan_id'] ?? 0)) {
                throw new BusinessException(
                    'Idempotency key sudah digunakan dengan parameter pesanan yang berbeda.',
                    409,
                    'IDEMPOTENCY_PAYLOAD_MISMATCH'
                );
            }
        } else {
            if ((int) $existing->group_id !== (int) ($dto['group_id'] ?? 0)) {
                throw new BusinessException(
                    'Idempotency key sudah digunakan dengan parameter pesanan yang berbeda.',
                    409,
                    'IDEMPOTENCY_PAYLOAD_MISMATCH'
                );
            }

            if (isset($dto['plan_id']) && (int) ($existing->group?->plan_id ?? 0) !== (int) $dto['plan_id']) {
                throw new BusinessException(
                    'Idempotency key sudah digunakan dengan parameter pesanan yang berbeda.',
                    409,
                    'IDEMPOTENCY_PAYLOAD_MISMATCH'
                );
            }
        }

        if ($existing->group?->access_type_snapshot === AccessType::INVITE) {
            $existingEmail = strtolower(trim((string) ($existing->invite_email ?? '')));
            $requestEmail = strtolower(trim((string) ($dto['invite_email'] ?? '')));

            if ($existingEmail !== $requestEmail) {
                throw new BusinessException(
                    'Idempotency key sudah digunakan dengan parameter pesanan yang berbeda.',
                    409,
                    'IDEMPOTENCY_PAYLOAD_MISMATCH'
                );
            }
        }

        return $existing->fresh(['group']);
    }

    protected function isUniqueConstraintViolation(QueryException $e): bool
    {
        $driverCode = $e->errorInfo[1] ?? null;

        return $e instanceof UniqueConstraintViolationException
            || $driverCode === 1062
            || $driverCode === 19
            || (string) $e->getCode() === '23000';
    }

    protected function processAtomicCheckout(User $user, array $dto, bool $isGroupRequest = false): Order
    {
        $now = now()->utc();

        // 1. WAJIB KUNCI BARIS GROUP TERLEBIH DAHULU (Pessimistic Lock)
        $group = Group::where('id', $dto['group_id'])->lockForUpdate()->firstOrFail();

        // 1b. Re-check idempotency setelah lock diperoleh untuk mencegah race condition antar request paralel
        if (!empty($dto['idempotency_key'])) {
            $existing = $this->resolveExistingIdempotentOrder($user, (string) $dto['idempotency_key'], $dto, $isGroupRequest);
            if ($existing !== null) {
                return $existing;
            }
        }

        // 2. Validasi Status Grup & Kepemilikan DRAFT
        if ($group->status === GroupStatus::DRAFT) {
            if ((int) $group->creator_user_id !== (int) $user->id) {
                throw new BusinessException('Grup DRAFT hanya dapat diakses oleh pembuatnya.', 403, 'DRAFT_GROUP_FORBIDDEN');
            }
        } elseif ($group->status === GroupStatus::OPEN) {
            if ($group->expires_at && $group->expires_at->lte($now)) {
                throw new BusinessException('Batas waktu pengumpulan peserta grup ini telah berakhir.', 422, 'GROUP_EXPIRED');
            }
        } elseif ($group->status === GroupStatus::WAITING_CREDENTIALS) {
            throw new BusinessException('Maaf, kuota grup baru saja penuh.', 409, 'GROUP_SLOT_FULL');
        } else {
            throw new BusinessException('Grup tidak sedang menerima pendaftaran peserta baru.', 422, 'GROUP_NOT_OPEN');
        }

        // 3. Hitung Slot Terpakai via Contracts\SlotCounter
        $usedSlots = $this->slotCounter->countUsedSlots($group->id);

        if ($usedSlots >= $group->capacity_snapshot) {
            throw new BusinessException('Maaf, kuota grup baru saja penuh.', 409, 'GROUP_SLOT_FULL');
        }

        // 4. Validasi Aturan Bisnis & Input
        if (empty($dto['terms_accepted'])) {
            throw new BusinessException('Anda wajib menyetujui syarat dan ketentuan layanan.', 422, 'TERMS_NOT_ACCEPTED');
        }

        if ($group->access_type_snapshot === AccessType::INVITE && empty($dto['invite_email'])) {
            throw new BusinessException('Email tujuan undangan wajib diisi untuk produk INVITE.', 422, 'INVITE_EMAIL_REQUIRED');
        }

        $paymentMethod = PaymentMethod::from($dto['payment_method']);
        $price = $group->price_snapshot;
        $holdMinutes = (float) config('barengan.hold_minutes', 30);

        // Gunakan addSeconds agar pecahan menit di Demo Mode tidak terpotong menjadi 0
        $defaultHold = $now->copy()->addSeconds((int) round($holdMinutes * 60));
        $holdExpiresAt = $group->expires_at
            ? ($defaultHold->lt($group->expires_at) ? $defaultHold : $group->expires_at)
            : $defaultHold;

        $orderStatus = OrderStatus::AWAITING_PAYMENT;
        $paidAt = null;

        // 5. Jika WALLET: Kunci baris User -> Validasi Saldo -> Debit Atomik
        if ($paymentMethod === PaymentMethod::WALLET) {
            $lockedUser = User::where('id', $user->id)->lockForUpdate()->firstOrFail();

            if (bccomp((string) $lockedUser->balance, (string) $price, 2) < 0) {
                throw new BusinessException('Saldo dompet tidak mencukupi untuk menyelesaikan pembayaran.', 422, 'INSUFFICIENT_BALANCE');
            }

            $orderStatus = OrderStatus::PAID;
            $paidAt = $now;
            $holdExpiresAt = null;
        }

        // 6. Simpan Order (Menangkap duplicate idempotency_key / active_slot_key di outer handler)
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
            throw new BusinessException('Anda tidak memiliki akses ke pesanan ini.', 403, 'ORDER_FORBIDDEN');
        }

        return DB::transaction(function () use ($order, $reason) {
            $lockedOrder = Order::where('id', $order->id)->lockForUpdate()->firstOrFail();

            if (!in_array($lockedOrder->status, [OrderStatus::AWAITING_PAYMENT, OrderStatus::REVISION_REQUIRED])) {
                throw new BusinessException('Order yang sudah dibayar atau sedang diverifikasi tidak dapat dibatalkan mandiri.', 422, 'ORDER_CANCEL_NOT_ALLOWED');
            }

            $lockedOrder->update([
                'status' => OrderStatus::CANCELLED,
                'hold_expires_at' => null,
                'revision_expires_at' => null,
                'cancel_reason' => $reason ?? 'Dibatalkan secara mandiri oleh pelanggan.',
            ]);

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
            throw new BusinessException('Anda tidak memiliki akses ke pesanan ini.', 403, 'ORDER_FORBIDDEN');
        }

        return DB::transaction(function () use ($order, $user) {
            $now = now()->utc();
            $group = Group::where('id', $order->group_id)->lockForUpdate()->firstOrFail();
            $lockedOrder = Order::where('id', $order->id)->lockForUpdate()->firstOrFail();

            if ((int) $lockedOrder->user_id !== (int) $user->id) {
                throw new BusinessException('Anda tidak memiliki akses ke pesanan ini.', 403, 'ORDER_FORBIDDEN');
            }

            // SEC-02B: Pastikan grup masih menerima pembayaran (bukan terminal / CLOSING / sudah lewat deadline)
            if ($group->status === GroupStatus::DRAFT) {
                if ((int) $group->creator_user_id !== (int) $user->id) {
                    throw new BusinessException('Grup DRAFT hanya dapat diakses oleh pembuatnya.', 403, 'DRAFT_GROUP_FORBIDDEN');
                }
            } elseif ($group->status === GroupStatus::OPEN) {
                if ($group->expires_at && $group->expires_at->lte($now)) {
                    throw new BusinessException('Batas waktu pengumpulan peserta grup ini telah berakhir.', 422, 'GROUP_EXPIRED');
                }
            } else {
                throw new BusinessException('Status grup sudah tidak menerima perubahan metode pembayaran.', 422, 'GROUP_NOT_OPEN');
            }

            if (!in_array($lockedOrder->status, [OrderStatus::AWAITING_PAYMENT, OrderStatus::REVISION_REQUIRED], true)) {
                throw new BusinessException('Metode pembayaran hanya dapat diubah saat menunggu pembayaran atau revisi.', 422, 'SWITCH_WALLET_NOT_ALLOWED');
            }

            if ($lockedOrder->payment_method === PaymentMethod::WALLET) {
                throw new BusinessException('Pesanan ini sudah menggunakan metode pembayaran saldo dompet.', 422, 'ALREADY_WALLET');
            }

            if ($lockedOrder->status === OrderStatus::AWAITING_PAYMENT && $lockedOrder->hold_expires_at?->lte($now)) {
                throw new BusinessException('Batas waktu pembayaran pesanan telah habis.', 422, 'ORDER_HOLD_EXPIRED');
            }
            if ($lockedOrder->status === OrderStatus::REVISION_REQUIRED && $lockedOrder->revision_expires_at?->lte($now)) {
                throw new BusinessException('Batas waktu revisi pembayaran telah habis.', 422, 'ORDER_REVISION_EXPIRED');
            }

            $lockedUser = User::where('id', $user->id)->lockForUpdate()->firstOrFail();
            $price = $lockedOrder->price_snapshot;

            if (bccomp((string) $lockedUser->balance, (string) $price, 2) < 0) {
                throw new BusinessException('Saldo dompet tidak mencukupi.', 422, 'INSUFFICIENT_BALANCE');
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

    private function generateOrderCode(\Carbon\CarbonInterface $now): string
    {
        return sprintf('ORD-%s-%s', $now->format('Ymd'), strtoupper(Str::random(5)));
    }
}