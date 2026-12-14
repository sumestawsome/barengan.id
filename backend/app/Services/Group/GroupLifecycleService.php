<?php

namespace App\Services\Group;

use App\Contracts\SlotCounter;
use App\Enums\GroupStatus;
use App\Enums\OrderStatus;
use App\Exceptions\BusinessException;
use App\Models\Group;
use App\Models\Plan;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Support\Str;

class GroupLifecycleService
{
    public function __construct(
        protected SlotCounter $slotCounter
    ) {}

    /**
     * Membuat grup baru berstatus DRAFT secara langsung tanpa approval admin.
     * Menangkap pelanggaran unique constraint draft_key dan melempar 409 Conflict.
     */
    public function requestNewGroup(User $user, Plan $plan): Group
    {
        if (!$plan->is_active || !$plan->product || $plan->product->publish_status->value !== 'PUBLISHED') {
            throw new BusinessException('Paket layanan tidak aktif atau belum dipublikasikan.', 422, 'PLAN_INACTIVE');
        }

        try {
            return Group::create([
                'code' => $this->generateGroupCode($plan),
                'plan_id' => $plan->id,
                'creator_user_id' => $user->id,
                'status' => GroupStatus::DRAFT,
                'price_snapshot' => $plan->price_per_slot,
                'capacity_snapshot' => $plan->capacity,
                'duration_days_snapshot' => $plan->duration_days,
                'access_type_snapshot' => $plan->access_type,
            ]);
        } catch (QueryException $e) {
            if (($e->errorInfo[1] ?? null) === 1062) {
                throw new BusinessException('Anda sudah memiliki pengajuan grup DRAFT aktif untuk paket ini.', 409, 'DRAFT_ALREADY_EXISTS');
            }
            throw $e;
        }
    }

    /**
     * Dipanggil saat order peserta #1 terverifikasi lunas (PAID).
     * Mengubah status DRAFT -> OPEN dan memulai hitung mundur expires_at.
     */
    public function activateDraftToOpen(Group $group): Group
    {
        if ($group->status !== GroupStatus::DRAFT) {
            return $group;
        }

        $now = now()->utc();
        $openHours = (float) (config('barengan.demo_mode')
            ? config('barengan.group_open_hours', 0.08)
            : ($group->plan?->open_duration_hours ?? config('barengan.group_open_hours', 72)));

        $group->update([
            'status' => GroupStatus::OPEN,
            'opened_at' => $now,
            'expires_at' => $now->copy()->addSeconds((int) round($openHours * 3600)),
        ]);

        return $group->refresh();
    }

    /**
     * Mengecek apakah jumlah order PAID telah memenuhi kapasitas grup.
     * Jika penuh, memindahkan grup ke WAITING_CREDENTIALS dan memulai SLA 48 jam.
     */
    public function checkAndMarkFull(Group $group): Group
{
    $paidCount = $group->orders()
        ->where('status', OrderStatus::PAID)
        ->count();

    if ($paidCount >= $group->capacity_snapshot && in_array($group->status, [GroupStatus::OPEN, GroupStatus::CLOSING])) {
        $now = now()->utc();
        $slaHours = (float) config('barengan.credential_sla_hard_hours', 48);

        $group->update([
            'status' => GroupStatus::WAITING_CREDENTIALS,
            'full_at' => $now,
            'credential_due_at' => $now->copy()->addSeconds((int) round($slaHours * 3600)),
        ]);
    }

    return $group->refresh();
}

    public function evaluateClosingGroup(Group $group): Group
    {
        $group->refresh();

        if ($group->status !== GroupStatus::CLOSING) {
            return $group;
        }

        $validCount = $group->orders()
            ->whereIn('status', [OrderStatus::PAID, OrderStatus::PENDING_VERIFICATION])
            ->count();

        if ($validCount < $group->capacity_snapshot) {
            $group->update([
                'status' => GroupStatus::EXPIRED,
            ]);
        }

        return $group->refresh();
}

    private function generateGroupCode(Plan $plan): string
    {
        $prefix = strtoupper(Str::slug(Str::limit($plan->product->name ?? 'GRP', 3, ''), ''));
        $prefix = str_pad($prefix, 3, 'X');

        return sprintf('GRP-%s-%s', $prefix, strtoupper(Str::random(5)));
    }
}