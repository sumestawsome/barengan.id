<?php

namespace App\Console\Commands;

use App\Enums\GroupStatus;
use App\Enums\OrderStatus;
use App\Models\Group;
use App\Services\Wallet\RefundService;
use Illuminate\Console\Command;

class ProcessRefunds extends Command
{
    protected $signature = 'barengan:process-refunds';

    protected $description = 'Menjalankan auto-refund 100% secara idempoten untuk grup EXPIRED atau CANCELLED yang masih memiliki order PAID.';

    public function handle(RefundService $refundService): int
    {
        $groups = Group::query()
            ->whereIn('status', [GroupStatus::EXPIRED, GroupStatus::CANCELLED])
            ->whereHas('orders', function ($query): void {
                // PENTING: Order PENDING_VERIFICATION TIDAK BOLEH masuk daftar auto-refund!
                $query->whereIn('status', [OrderStatus::PAID, OrderStatus::ACTIVE]);
            })
            ->get();

        $totalRefunded = 0;

        foreach ($groups as $group) {
            $reason = $group->cancel_reason
                ?? ($group->status === GroupStatus::EXPIRED
                    ? 'Grup kedaluwarsa karena kuota tidak terpenuhi.'
                    : 'Grup dibatalkan.');

            $totalRefunded += $refundService->refundGroupOrders($group, $reason);
        }

        $this->info("ProcessRefunds selesai: {$totalRefunded} order berhasil di-refund.");

        return self::SUCCESS;
    }
}
