<?php

namespace App\Http\Resources;

use BackedEnum;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PlanResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'product_id' => $this->product_id,
            'product' => $this->whenLoaded('product', function () {
                return [
                    'id' => $this->product->id,
                    'name' => $this->product->name,
                    'slug' => $this->product->slug,
                    'publish_status' => $this->product->publish_status instanceof BackedEnum
                        ? $this->product->publish_status->value
                        : $this->product->publish_status,
                ];
            }),
            'name' => $this->name,
            'duration_days' => (int) $this->duration_days,
            'capacity' => (int) $this->capacity,
            'price_per_slot' => (string) $this->price_per_slot,
            'open_duration_hours' => (int) $this->open_duration_hours,
            'access_type' => $this->access_type instanceof BackedEnum
                ? $this->access_type->value
                : $this->access_type,
            'is_active' => (bool) $this->is_active,
            'groups' => $this->whenLoaded('groups', function () {
                return $this->groups->map(fn ($group) => [
                    'id' => $group->id,
                    'code' => $group->code,
                    'status' => $group->status instanceof BackedEnum
                        ? $group->status->value
                        : $group->status,
                    'capacity' => (int) $group->capacity_snapshot,
                    'paid_count' => (int) ($group->paid_count ?? 0),
                    'locked_count' => (int) ($group->locked_count ?? 0),
                    'used_slots' => (int) ($group->used_slots ?? 0),
                    'remaining_slots' => (int) ($group->remaining_slots ?? 0),
                    'expires_at' => $group->expires_at?->toIso8601String(),
                ])->values();
            }),
        ];
    }
}