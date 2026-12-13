<?php

namespace App\Console\Commands;

use App\Enums\GroupStatus;
use App\Models\Group;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class EnforceCredentialSla extends Command
{
    protected $signature = 'barengan:enforce-credential-sla';

    protected $description = 'Membatalkan grup WAITING_CREDENTIALS yang melewati batas SLA 48 jam (credential_due_at).';

    public function handle(): int
    {
        $now = now('UTC');

        $groupIds = Group::query()
            ->where('status', GroupStatus::WAITING_CREDENTIALS)
            ->whereNotNull('credential_due_at')
            ->where('credential_due_at', '<=', $now)
            ->pluck('id');

        $cancelledCount = 0;

        foreach ($groupIds as $groupId) {
            $processed = DB::transaction(function () use ($groupId, $now): bool {
                /** @var Group|null $group */
                $group = Group::query()->whereKey($groupId)->lockForUpdate()->first();

                if (! $group || $group->status !== GroupStatus::WAITING_CREDENTIALS) {
                    return false;
                }

                if (! $group->credential_due_at || $group->credential_due_at->gt($now)) {
                    return false;
                }

                $group->update([
                    'status' => GroupStatus::CANCELLED,
                    'cancel_reason' => 'Batas SLA penyediaan kredensial (48 jam) terlewati.',
                ]);

                return true;
            });

            if ($processed) {
                $cancelledCount++;
            }
        }

        $this->info("EnforceCredentialSla selesai: {$cancelledCount} grup dibatalkan karena SLA terlewati.");

        return self::SUCCESS;
    }
}
