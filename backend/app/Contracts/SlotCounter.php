<?php

namespace App\Contracts;

interface SlotCounter
{
    public function countUsedSlots(int $groupId): int;

    public function remainingSlots(object $group): int;
}
