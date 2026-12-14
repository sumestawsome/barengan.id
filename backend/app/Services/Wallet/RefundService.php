<?php

namespace App\Services\Wallet;

use App\Enums\GroupStatus;
use App\Enums\OrderStatus;
use App\Enums\WalletTransactionType;
use App\Models\Group;
use App\Models\Order;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class RefundService
{
    public function __construct(
        private readonly WalletService $walletService,
    ) {}

    /**
     * Memproses auto-refund 100% ke saldo dompet untuk seluruh order yang memenuhi syarat pada suatu grup.
     *
     * ATURAN KERAS (Anti-Mistake):
     * - Order berstatus PENDING_VERIFICATION TIDAK BOLEH di-refund otomatis.
     *   Biarkan tetap di antrean admin agar mutasi banknya diperiksa terlebih dahulu.
     * - Eksekusi dijamin idempoten lewat idempotency_key = "refund:order:{$order->id}"
     *   dan penangkapan UniqueConstraintViolationException jika Cron berjalan bersamaan.
     */
    public function refundGroupOrders(Group $group, string $reason): int
    {
        $eligibleStatuses = $group->status === GroupStatus::CANCELLED
            ? [OrderStatus::PAID, OrderStatus::ACTIVE]
            : [OrderStatus::PAID];

        $orders = Order::query()
            ->where('group_id', $group->id)
            ->whereIn('status', $eligibleStatuses)
            ->get();

        $refundedCount = 0;

        foreach ($orders as $order) {
            if ($this->refundSingleOrder($order, $reason)) {
                $refundedCount++;
            }
        }

        return $refundedCount;
    }

    /**
     * Mengeksekusi refund satu order secara atomik dan idempoten.
     */
    public function refundSingleOrder(Order $order, string $reason): bool
    {
        try {
            return DB::transaction(function () use ($order, $reason): bool {
                // SEC-02C: Kunci Group sebelum Order (lock ordering konsisten dengan CredentialService::activateGroup)
                // dan pastikan grup benar-benar berada pada status terminal EXPIRED / CANCELLED.
                /** @var Group|null $lockedGroup */
                $lockedGroup = Group::query()
                    ->whereKey($order->group_id)
                    ->lockForUpdate()
                    ->first();

                if (! $lockedGroup || ! in_array($lockedGroup->status, [GroupStatus::EXPIRED, GroupStatus::CANCELLED], true)) {
                    return false;
                }

                /** @var Order|null $lockedOrder */
                $lockedOrder = Order::query()
                    ->whereKey($order->id)
                    ->lockForUpdate()
                    ->first();

                if (! $lockedOrder) {
                    return false;
                }

                // Pastikan status masih PAID (atau ACTIVE hanya jika grup CANCELLED) sebelum di-refund
                $eligibleStatuses = $lockedGroup->status === GroupStatus::CANCELLED
                    ? [OrderStatus::PAID, OrderStatus::ACTIVE]
                    : [OrderStatus::PAID];

                if (! in_array($lockedOrder->status, $eligibleStatuses, true)) {
                    return false;
                }

                /** @var User $user */
                $user = User::query()->findOrFail($lockedOrder->user_id);

                $lockedOrder->update([
                    'status' => OrderStatus::REFUNDED,
                    'cancel_reason' => $lockedOrder->cancel_reason ?? $reason,
                ]);

                $this->walletService->postLedgerCredit(
                    user: $user,
                    amount: (float) $lockedOrder->price_snapshot,
                    type: WalletTransactionType::REFUND,
                    idempotencyKey: 'refund:order:' . $lockedOrder->id,
                    orderId: $lockedOrder->id,
                    note: sprintf('Auto-refund 100%% untuk order %s: %s', $lockedOrder->order_code, $reason),
                );

                return true;
            });
        } catch (UniqueConstraintViolationException $e) {
            // Aman: Cron kedua atau eksekusi paralel menabrak idempotency_key UNIQUE
            Log::info('Idempotent refund dilewati karena sudah diproses sebelumnya.', [
                'order_id' => $order->id,
                'idempotency_key' => 'refund:order:' . $order->id,
            ]);

            return false;
        } catch (QueryException $e) {
            // Fallback untuk driver MySQL jika dilempar sebagai QueryException SQLSTATE 23000 (1062 Duplicate entry)
            if ((string) $e->getCode() === '23000') {
                Log::info('Idempotent refund dilewati (SQLSTATE 23000).', [
                    'order_id' => $order->id,
                    'idempotency_key' => 'refund:order:' . $order->id,
                ]);

                return false;
            }

            throw $e;
        }
    }
}
