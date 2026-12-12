<?php

namespace App\Console\Commands;

use App\Enums\GroupStatus;
use App\Enums\OrderStatus;
use App\Models\Group;
use App\Models\Order;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class ProcessSubscriptionLifecycle extends Command
{
    protected $signature = 'barengan:process-subscription-lifecycle';

    protected $description = 'Mengubah grup ACTIVE dan seluruh order ACTIVE di dalamnya menjadi COMPLETED setelah melewati ends_at.';

    public function handle(): int
    {
        $now = now('UTC');

        $groupIds = Group::query()
            ->where('status', GroupStatus::ACTIVE)
            ->whereNotNull('ends_at')
            ->where('ends_at', '<=', $now)
            ->pluck('id');

        $completedGroups = 0;

        foreach ($groupIds as $groupId) {
            $processed = DB::transaction(function () use ($groupId, $now): bool {
                /** @var Group|null $group */
                $group = Group::query()->whereKey($groupId)->lockForUpdate()->first();

                if (! $group || $group->status !== GroupStatus::ACTIVE) {
                    return false;
                }

                if (! $group->ends_at || $group->ends_at->gt($now)) {
                    return false;
                }

                $group->update([
                    'status' => GroupStatus::COMPLETED,
                ]);

                Order::query()
                    ->where('group_id', $group->id)
                    ->where('status', OrderStatus::ACTIVE)
                    ->update([
                        'status' => OrderStatus::COMPLETED,
                    ]);

                return true;
            });

            if ($processed) {
                $completedGroups++;
            }
        }

        $this->info("ProcessSubscriptionLifecycle selesai: {$completedGroups} grup menjadi COMPLETED.");

        return self::SUCCESS;
    }
}
