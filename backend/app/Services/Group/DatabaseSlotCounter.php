<?php

namespace App\Services\Group;

use App\Contracts\SlotCounter;
use App\Enums\OrderStatus;
use App\Models\Order;

class DatabaseSlotCounter implements SlotCounter
{
    public const LOCKING_STATUSES = [
        OrderStatus::AWAITING_PAYMENT->value,
        OrderStatus::PENDING_VERIFICATION->value,
        OrderStatus::REVISION_REQUIRED->value,
        OrderStatus::PAID->value,
        OrderStatus::ACTIVE->value,
    ];

    public function countUsedSlots(int $groupId): int
    {
        return Order::where('group_id', $groupId)
            ->whereIn('status', self::LOCKING_STATUSES)
            ->count();
    }

    public function remainingSlots(object $group): int
    {
        return max(0, (int) $group->capacity_snapshot - $this->countUsedSlots((int) $group->id));
    }
}