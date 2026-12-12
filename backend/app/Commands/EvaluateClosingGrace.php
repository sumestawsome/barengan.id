<?php

namespace App\Console\Commands;

use App\Enums\GroupStatus;
use App\Enums\OrderStatus;
use App\Models\Group;
use App\Models\Order;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class EvaluateClosingGrace extends Command
{
    protected $signature = 'barengan:evaluate-closing-grace';

    protected $description = 'Mengevaluasi grup CLOSING yang melewati grace_ends_at menjadi EXPIRED (atau WAITING_CREDENTIALS jika sudah penuh PAID).';

    public function handle(): int
    {
        $now = now('UTC');

        $groupIds = Group::query()
            ->where('status', GroupStatus::CLOSING)
            ->whereNotNull('grace_ends_at')
            ->where('grace_ends_at', '<=', $now)
            ->pluck('id');

        $expiredCount = 0;
        $waitingCount = 0;

        foreach ($groupIds as $groupId) {
            $result = DB::transaction(function () use ($groupId, $now): ?string {
                /** @var Group|null $group */
                $group = Group::query()->whereKey($groupId)->lockForUpdate()->first();

                if (! $group || $group->status !== GroupStatus::CLOSING) {
                    return null;
                }

                if (! $group->grace_ends_at || $group->grace_ends_at->gt($now)) {
                    return null;
                }

                $paidCount = Order::query()
                    ->where('group_id', $group->id)
                    ->where('status', OrderStatus::PAID)
                    ->count();

                if ($paidCount >= $group->capacity_snapshot) {
                    $slaSeconds = (int) round((float) config('barengan.credential_sla_hard_hours', 48) * 3600);

                    $group->update([
                        'status' => GroupStatus::WAITING_CREDENTIALS,
                        'full_at' => $group->full_at ?? $now,
                        'credential_due_at' => $now->copy()->addSeconds($slaSeconds),
                    ]);

                    return 'WAITING_CREDENTIALS';
                }

                $group->update([
                    'status' => GroupStatus::EXPIRED,
                    'cancel_reason' => 'Masa tenggang verifikasi CLOSING habis dan kuota lunas belum terpenuhi.',
                ]);

                return 'EXPIRED';
            });

            if ($result === 'EXPIRED') {
                $expiredCount++;
            } elseif ($result === 'WAITING_CREDENTIALS') {
                $waitingCount++;
            }
        }

        $this->info("EvaluateClosingGrace selesai: {$expiredCount} grup EXPIRED, {$waitingCount} grup WAITING_CREDENTIALS.");

        return self::SUCCESS;
    }
}
