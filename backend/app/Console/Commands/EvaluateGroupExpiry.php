<?php

namespace App\Console\Commands;

use App\Enums\GroupStatus;
use App\Enums\OrderStatus;
use App\Models\Group;
use App\Models\Order;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class EvaluateGroupExpiry extends Command
{
    protected $signature = 'barengan:evaluate-group-expiry';

    protected $description = 'Mengevaluasi grup OPEN yang melewati expires_at: pindah ke CLOSING jika (PAID + PENDING_VERIFICATION >= capacity), atau langsung EXPIRED.';

    public function handle(): int
    {
        $now = now('UTC');

        $groupIds = Group::query()
            ->where('status', GroupStatus::OPEN)
            ->whereNotNull('expires_at')
            ->where('expires_at', '<=', $now)
            ->pluck('id');

        $closingCount = 0;
        $expiredCount = 0;

        foreach ($groupIds as $groupId) {
            $result = DB::transaction(function () use ($groupId, $now): ?string {
                /** @var Group|null $group */
                $group = Group::query()->whereKey($groupId)->lockForUpdate()->first();

                if (! $group || $group->status !== GroupStatus::OPEN) {
                    return null;
                }

                if (! $group->expires_at || $group->expires_at->gt($now)) {
                    return null;
                }

                $committedCount = Order::query()
                    ->where('group_id', $group->id)
                    ->whereIn('status', [
                        OrderStatus::PAID,
                        OrderStatus::PENDING_VERIFICATION,
                    ])
                    ->count();

                if ($committedCount >= $group->capacity_snapshot) {
                    $graceSeconds = (int) round((float) config('barengan.closing_grace_hours', 12) * 3600);

                    $group->update([
                        'status' => GroupStatus::CLOSING,
                        'grace_ends_at' => $now->copy()->addSeconds($graceSeconds),
                    ]);

                    return 'CLOSING';
                }

                $group->update([
                    'status' => GroupStatus::EXPIRED,
                    'cancel_reason' => 'Kuota grup tidak terpenuhi hingga batas waktu pengumpulan.',
                ]);

                return 'EXPIRED';
            });

            if ($result === 'CLOSING') {
                $closingCount++;
            } elseif ($result === 'EXPIRED') {
                $expiredCount++;
            }
        }

        $this->info("EvaluateGroupExpiry selesai: {$closingCount} grup CLOSING, {$expiredCount} grup langsung EXPIRED.");

        return self::SUCCESS;
    }
}
