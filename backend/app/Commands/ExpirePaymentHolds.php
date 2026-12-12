<?php

namespace App\Console\Commands;

use App\Enums\GroupStatus;
use App\Enums\OrderStatus;
use App\Models\Group;
use App\Models\Order;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class ExpirePaymentHolds extends Command
{
    protected $signature = 'barengan:expire-payment-holds';

    protected $description = 'Membatalkan order AWAITING_PAYMENT yang melewati hold_expires_at dan grup DRAFT terkait.';

    public function handle(): int
    {
        $now = now('UTC');

        $orderIds = Order::query()
            ->where('status', OrderStatus::AWAITING_PAYMENT)
            ->whereNotNull('hold_expires_at')
            ->where('hold_expires_at', '<=', $now)
            ->pluck('id');

        $expiredCount = 0;

        foreach ($orderIds as $orderId) {
            $processed = DB::transaction(function () use ($orderId, $now): bool {
                /** @var Order|null $order */
                $order = Order::query()->whereKey($orderId)->lockForUpdate()->first();

                if (! $order || $order->status !== OrderStatus::AWAITING_PAYMENT) {
                    return false;
                }

                if (! $order->hold_expires_at || $order->hold_expires_at->gt($now)) {
                    return false;
                }

                $order->update([
                    'status' => OrderStatus::CANCELLED,
                    'cancel_reason' => 'Batas waktu pembayaran (hold) telah habis.',
                ]);

                /** @var Group|null $group */
                $group = Group::query()->whereKey($order->group_id)->lockForUpdate()->first();
                if ($group && $group->status === GroupStatus::DRAFT) {
                    $group->update([
                        'status' => GroupStatus::CANCELLED,
                        'cancel_reason' => 'Order peserta #1 kedaluwarsa sebelum pembayaran diverifikasi.',
                    ]);
                }

                return true;
            });

            if ($processed) {
                $expiredCount++;
            }
        }

        $this->info("ExpirePaymentHolds selesai: {$expiredCount} order dibatalkan.");

        return self::SUCCESS;
    }
}
