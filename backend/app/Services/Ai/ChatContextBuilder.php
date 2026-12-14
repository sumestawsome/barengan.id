<?php

namespace App\Services\Ai;

use App\Contracts\SlotCounter;
use App\Enums\GroupStatus;
use App\Enums\ProductStatus;
use App\Models\Faq;
use App\Models\Group;
use App\Models\Plan;
use App\Models\Product;
use BackedEnum;

class ChatContextBuilder
{
    public function __construct(
        private SlotCounter $slotCounter
    ) {}

    /**
     * Kumpulkan konteks RAG strictly read-only dari data publik saja:
     * Product PUBLISHED, Plan aktif, Group OPEN (via SlotCounter), dan FAQ resmi.
     *
     * @return array{catalog: array<int, array<string, mixed>>, faqs: array<int, array<string, mixed>>}
     */
    public function build(): array
    {
        $products = Product::query()
            ->where('publish_status', ProductStatus::PUBLISHED)
            ->with([
                'category:id,name,slug',
                'plans' => fn ($planQuery) => $planQuery
                    ->where('is_active', true)
                    ->orderBy('price_per_slot')
                    ->with([
                        'groups' => fn ($groupQuery) => $groupQuery
                            ->where('status', GroupStatus::OPEN)
                            ->orderBy('expires_at'),
                    ]),
            ])
            ->orderBy('name')
            ->get();

        $catalog = [];

        foreach ($products as $product) {
            foreach ($product->plans as $plan) {
                $catalog[] = $this->formatPlanEntry($product, $plan);
            }
        }

        $faqs = Faq::query()
            ->where(function ($query) {
                $query->whereNull('product_id')
                    ->orWhereHas('product', fn ($productQuery) => $productQuery->where('publish_status', ProductStatus::PUBLISHED));
            })
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get(['id', 'product_id', 'question', 'answer'])
            ->map(fn (Faq $faq) => [
                'id' => (int) $faq->id,
                'product_id' => $faq->product_id !== null ? (int) $faq->product_id : null,
                'question' => $faq->question,
                'answer' => $faq->answer,
            ])
            ->values()
            ->all();

        return [
            'catalog' => $catalog,
            'faqs' => $faqs,
        ];
    }

    /**
     * Saring dan verifikasi daftar plan_id agar hanya mengembalikan paket valid
     * milik produk PUBLISHED dari database (maksimal 3 rekomendasi).
     *
     * @param  array<int, mixed>  $planIds
     * @param  array<int, array<string, mixed>>|null  $preloadedCatalog
     * @return array<int, array<string, mixed>>
     */
    public function resolveVerifiedPlansByIds(array $planIds, ?array $preloadedCatalog = null): array
    {
        $catalog = $preloadedCatalog ?? $this->build()['catalog'];

        $byId = [];
        foreach ($catalog as $entry) {
            $byId[(int) $entry['id']] = $entry;
        }

        $resolved = [];
        $seen = [];

        foreach ($planIds as $rawId) {
            if (! is_numeric($rawId)) {
                continue;
            }
            $id = (int) $rawId;
            if ($id <= 0 || isset($seen[$id]) || ! isset($byId[$id])) {
                continue;
            }
            $seen[$id] = true;
            $resolved[] = $byId[$id];

            if (count($resolved) >= 3) {
                break;
            }
        }

        return $resolved;
    }

    /**
     * @return array<string, mixed>
     */
    private function formatPlanEntry(Product $product, Plan $plan): array
    {
        $openGroups = $plan->groups;
        $totalRemaining = 0;

        foreach ($openGroups as $group) {
            /** @var Group $group */
            $totalRemaining += $this->slotCounter->remainingSlots($group);
        }

        return [
            'id' => (int) $plan->id,
            'product_id' => (int) $product->id,
            'product_name' => $product->name,
            'product_slug' => $product->slug,
            'category_name' => $product->category?->name,
            'plan_name' => $plan->name,
            'price' => (string) $plan->price_per_slot,
            'capacity' => (int) $plan->capacity,
            'duration_days' => (int) $plan->duration_days,
            'access_type' => $plan->access_type instanceof BackedEnum
                ? $plan->access_type->value
                : (string) $plan->access_type,
            'open_groups_count' => $openGroups->count(),
            'remaining_slots' => $totalRemaining,
        ];
    }
}
