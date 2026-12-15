<?php

namespace App\Services\Catalog;

use App\Contracts\SlotCounter;
use App\Enums\GroupStatus;
use App\Enums\OrderStatus;
use App\Enums\ProductStatus;
use App\Models\Category;
use App\Models\Faq;
use App\Models\Group;
use App\Models\Product;
use App\Services\Group\DatabaseSlotCounter;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection;

class CatalogService
{
    public function __construct(
        private SlotCounter $slotCounter
    ) {}

    public function getCategories(): Collection
    {
        return Category::query()
            ->withCount([
                'products' => fn ($query) => $query->where('publish_status', ProductStatus::PUBLISHED),
            ])
            ->orderBy('name')
            ->get();
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    public function getPublishedProducts(array $filters = [], int $perPage = 12): LengthAwarePaginator
    {
        $query = Product::query()
            ->where('publish_status', ProductStatus::PUBLISHED)
            ->with([
                'category',
                'plans' => fn ($planQuery) => $planQuery
                    ->where('is_active', true)
                    ->orderBy('price_per_slot')
                    ->with([
                        'groups' => fn ($groupQuery) => $groupQuery
                            ->where('status', GroupStatus::OPEN)
                            ->withCount([
                                'orders as used_slots_count' => fn ($orderQuery) => $orderQuery->whereIn('status', DatabaseSlotCounter::LOCKING_STATUSES),
                                'orders as paid_orders_count' => fn ($orderQuery) => $orderQuery->whereIn('status', [
                                    OrderStatus::PAID->value,
                                    OrderStatus::ACTIVE->value,
                                ]),
                            ])
                            ->orderBy('expires_at'),
                    ]),
            ]);

        if (! empty($filters['category'])) {
            $category = (string) $filters['category'];
            $query->whereHas('category', function ($categoryQuery) use ($category) {
                if (ctype_digit($category)) {
                    $categoryQuery->where('id', (int) $category);
                } else {
                    $categoryQuery->where('slug', $category);
                }
            });
        }

        if (! empty($filters['search'])) {
            $search = trim((string) $filters['search']);
            $query->where(function ($searchQuery) use ($search) {
                $searchQuery->where('name', 'like', "%{$search}%")
                    ->orWhere('short_description', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            });
        }

        if (! empty($filters['access_type'])) {
            $accessType = strtoupper((string) $filters['access_type']);
            $query->whereHas('plans', function ($planQuery) use ($accessType) {
                $planQuery->where('is_active', true)
                    ->where('access_type', $accessType);
            });
        }

        $paginator = $query->latest()->paginate($perPage);

        $paginator->getCollection()->each(function (Product $product) {
            $this->hydrateProductGroups($product);
        });

        return $paginator;
    }

    public function getPublishedProductBySlug(string $slug): Product
    {
        $product = Product::query()
            ->where('publish_status', ProductStatus::PUBLISHED)
            ->where('slug', $slug)
            ->with([
                'category',
                'plans' => fn ($planQuery) => $planQuery
                    ->where('is_active', true)
                    ->orderBy('price_per_slot')
                    ->with([
                        'groups' => fn ($groupQuery) => $groupQuery
                            ->where('status', GroupStatus::OPEN)
                            ->withCount([
                                'orders as used_slots_count' => fn ($orderQuery) => $orderQuery->whereIn('status', DatabaseSlotCounter::LOCKING_STATUSES),
                                'orders as paid_orders_count' => fn ($orderQuery) => $orderQuery->whereIn('status', [
                                    OrderStatus::PAID->value,
                                    OrderStatus::ACTIVE->value,
                                ]),
                            ])
                            ->orderBy('expires_at'),
                    ]),
                'faqs' => fn ($faqQuery) => $faqQuery
                    ->orderBy('sort_order')
                    ->orderBy('id'),
            ])
            ->firstOrFail();

        $this->hydrateProductGroups($product);

        return $product;
    }

    public function getFaqs(?string $productSlug = null): Collection
    {
        $query = Faq::query();

        if (! empty($productSlug)) {
            $query->whereHas('product', fn ($productQuery) => $productQuery
                ->where('publish_status', ProductStatus::PUBLISHED)
                ->where('slug', $productSlug));
        } else {
            $query->where(function ($scope) {
                $scope->whereNull('product_id')
                    ->orWhereHas('product', fn ($productQuery) => $productQuery->where('publish_status', ProductStatus::PUBLISHED));
            })->orderByRaw('CASE WHEN product_id IS NULL THEN 0 ELSE 1 END ASC');
        }

        return $query
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();
    }

    /**
     * Ringkasan katalog publik beserta real-time slot untuk AI Chatbot & polling ketersediaan.
     *
     * @return array<int, array<string, mixed>>
     */
    public function getPublicSummaryWithSlots(): array
    {
        $products = Product::query()
            ->where('publish_status', ProductStatus::PUBLISHED)
            ->with([
                'category',
                'plans' => fn ($planQuery) => $planQuery
                    ->where('is_active', true)
                    ->orderBy('price_per_slot')
                    ->with([
                        'groups' => fn ($groupQuery) => $groupQuery
                            ->where('status', GroupStatus::OPEN)
                            ->withCount([
                                'orders as used_slots_count' => fn ($orderQuery) => $orderQuery->whereIn('status', DatabaseSlotCounter::LOCKING_STATUSES),
                            ])
                            ->orderBy('expires_at'),
                    ]),
            ])
            ->orderBy('name')
            ->get();

        return $products->map(function (Product $product) {
            return [
                'id' => $product->id,
                'name' => $product->name,
                'slug' => $product->slug,
                'category' => $product->category?->name,
                'short_description' => $product->short_description,
                'plans' => $product->plans->map(function ($plan) {
                    $openGroups = $plan->groups->map(function (Group $group) {
                        $usedSlots = isset($group->used_slots_count)
                            ? (int) $group->used_slots_count
                            : $this->slotCounter->countUsedSlots((int) $group->id);
                        $remainingSlots = max(0, (int) $group->capacity_snapshot - $usedSlots);

                        return [
                            'id' => $group->id,
                            'code' => $group->code,
                            'capacity' => (int) $group->capacity_snapshot,
                            'used_slots' => $usedSlots,
                            'remaining_slots' => $remainingSlots,
                            'expires_at' => $group->expires_at?->toIso8601String(),
                        ];
                    })->values();

                    return [
                        'id' => $plan->id,
                        'name' => $plan->name,
                        'duration_days' => (int) $plan->duration_days,
                        'capacity' => (int) $plan->capacity,
                        'price_per_slot' => (string) $plan->price_per_slot,
                        'access_type' => $plan->access_type?->value ?? $plan->access_type,
                        'open_groups_count' => $openGroups->count(),
                        'total_remaining_slots' => $openGroups->sum('remaining_slots'),
                        'open_groups' => $openGroups,
                    ];
                })->values(),
            ];
        })->values()->all();
    }

    private function hydrateProductGroups(Product $product): void
    {
        if (! $product->relationLoaded('plans')) {
            return;
        }

        $product->plans->each(function ($plan) {
            if (! $plan->relationLoaded('groups')) {
                return;
            }

            $plan->groups->each(function (Group $group) {
                $usedSlots = isset($group->used_slots_count)
                    ? (int) $group->used_slots_count
                    : $this->slotCounter->countUsedSlots((int) $group->id);
                $remainingSlots = max(0, (int) $group->capacity_snapshot - $usedSlots);
                $paidCount = isset($group->paid_orders_count)
                    ? (int) $group->paid_orders_count
                    : $group->orders()
                        ->whereIn('status', [
                            OrderStatus::PAID->value,
                            OrderStatus::ACTIVE->value,
                        ])
                        ->count();
                $lockedCount = max(0, $usedSlots - $paidCount);

                $group->setAttribute('used_slots', $usedSlots);
                $group->setAttribute('remaining_slots', $remainingSlots);
                $group->setAttribute('paid_count', $paidCount);
                $group->setAttribute('locked_count', $lockedCount);
            });
        });
    }
}