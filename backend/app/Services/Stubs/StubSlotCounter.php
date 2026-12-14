<?php

namespace App\Services\Stubs;

use App\Contracts\SlotCounter;

class StubSlotCounter implements SlotCounter
{
    public function countUsedSlots(int $groupId): int
    {
        return 0;
    }

    public function remainingSlots(object $group): int
    {
        $capacity = (int) ($group->capacity_snapshot ?? $group->capacity ?? 0);

        return max(0, $capacity);
    }
}
