<?php

namespace App\Console\Commands;

use App\Enums\GroupStatus;
use App\Enums\OrderStatus;
use App\Models\Group;
use App\Models\Order;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class ExpireRevisions extends Command
{
    protected $signature = 'barengan:expire-revisions';

    protected $description = 'Membatalkan order REVISION_REQUIRED yang melewati revision_expires_at.';

    public function handle(): int
    {
        $now = now('UTC');

        $orderIds = Order::query()
            ->where('status', OrderStatus::REVISION_REQUIRED)
            ->whereNotNull('revision_expires_at')
            ->where('revision_expires_at', '<=', $now)
            ->pluck('id');

        $expiredCount = 0;

        foreach ($orderIds as $orderId) {
            $processed = DB::transaction(function () use ($orderId, $now): bool {
                /** @var Order|null $order */
                $order = Order::query()->whereKey($orderId)->lockForUpdate()->first();

                if (! $order || $order->status !== OrderStatus::REVISION_REQUIRED) {
                    return false;
                }

                if (! $order->revision_expires_at || $order->revision_expires_at->gt($now)) {
                    return false;
                }

                $order->update([
                    'status' => OrderStatus::CANCELLED,
                    'cancel_reason' => 'Batas waktu revisi bukti pembayaran telah habis.',
                ]);

                /** @var Group|null $group */
                $group = Group::query()->whereKey($order->group_id)->lockForUpdate()->first();
                if ($group && $group->status === GroupStatus::DRAFT) {
                    $group->update([
                        'status' => GroupStatus::CANCELLED,
                        'cancel_reason' => 'Revisi pembayaran peserta #1 kedaluwarsa.',
                    ]);
                }

                return true;
            });

            if ($processed) {
                $expiredCount++;
            }
        }

        $this->info("ExpireRevisions selesai: {$expiredCount} order dibatalkan.");

        return self::SUCCESS;
    }
}
