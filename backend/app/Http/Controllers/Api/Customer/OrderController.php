<?php

namespace App\Http\Controllers\Api\Customer;

use App\Contracts\SlotCounter;
use App\Enums\GroupStatus;
use App\Enums\OrderStatus;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\Group;
use App\Models\Order;
use App\Services\Order\CheckoutService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OrderController extends Controller
{
    public function __construct(
        protected CheckoutService $checkoutService,
        protected SlotCounter $slotCounter
    ) {}

    /**
     * GET /api/v1/groups/{id} — BL-04: Progres kuota grup (aman, tanpa bocoran bukti bayar/kredensial/PII).
     */
    public function showGroup(Request $request, int $id): JsonResponse
    {
        $group = Group::with(['plan.product.category'])->findOrFail($id);

        if ($group->status === GroupStatus::DRAFT) {
            $user = $request->user('sanctum');
            $isAdmin = $user && $user->role === UserRole::ADMIN;
            $isCreator = $user && (int) $group->creator_user_id === (int) $user->id;

            if (! $isAdmin && ! $isCreator) {
                return ApiResponse::error(
                    'Grup DRAFT hanya dapat diakses oleh pembuat grup atau admin.',
                    403,
                    ['code' => 'DRAFT_GROUP_FORBIDDEN']
                );
            }
        }

        $paidStatuses = [
            OrderStatus::PAID->value,
            OrderStatus::ACTIVE->value,
            OrderStatus::COMPLETED->value,
        ];
        $paidCount = Order::where('group_id', $group->id)
            ->whereIn('status', $paidStatuses)
            ->count();
        $lockedCount = $this->slotCounter->countUsedSlots($group->id);
        $remainingSlots = $this->slotCounter->remainingSlots($group);

        return ApiResponse::success([
            'id' => $group->id,
            'code' => $group->code,
            'status' => $group->status->value,
            'plan_id' => $group->plan_id,
            'price_snapshot' => $group->price_snapshot,
            'capacity' => $group->capacity_snapshot,
            'capacity_snapshot' => $group->capacity_snapshot,
            'duration_days_snapshot' => $group->duration_days_snapshot,
            'access_type_snapshot' => $group->access_type_snapshot?->value,
            'paid_count' => $paidCount,
            'locked_count' => $lockedCount,
            'remaining_slots' => $remainingSlots,
            'opened_at' => $group->opened_at?->toIso8601ZuluString(),
            'expires_at' => $group->expires_at?->toIso8601ZuluString(),
            'grace_ends_at' => $group->grace_ends_at?->toIso8601ZuluString(),
            'full_at' => $group->full_at?->toIso8601ZuluString(),
            'activated_at' => $group->activated_at?->toIso8601ZuluString(),
            'ends_at' => $group->ends_at?->toIso8601ZuluString(),
            'plan' => $group->plan ? [
                'id' => $group->plan->id,
                'name' => $group->plan->name,
                'duration_days' => $group->plan->duration_days,
                'capacity' => $group->plan->capacity,
                'price_per_slot' => $group->plan->price_per_slot,
                'access_type' => $group->plan->access_type?->value,
                'product' => $group->plan->product ? [
                    'id' => $group->plan->product->id,
                    'name' => $group->plan->product->name,
                    'slug' => $group->plan->product->slug,
                    'category' => $group->plan->product->category ? [
                        'id' => $group->plan->product->category->id,
                        'name' => $group->plan->product->category->name,
                        'slug' => $group->plan->product->category->slug,
                    ] : null,
                ] : null,
            ] : null,
        ], 'Progres grup berhasil dimuat.');
    }

    /**
     * GET /api/v1/orders
     */
    public function index(Request $request): JsonResponse
    {
        $query = Order::with(['group.plan.product'])
            ->where('user_id', $request->user()->id)
            ->latest();

        if ($request->filled('status')) {
            $query->where('status', $request->query('status'));
        }

        $orders = $query->paginate(12);
        $items = $orders->items();
        $groupIds = collect($items)->pluck('group_id')->filter()->unique()->values()->all();
        if (! empty($groupIds)) {
            $paidCountsByGroup = Order::query()
                ->selectRaw('group_id, COUNT(*) as aggregate_count')
                ->whereIn('group_id', $groupIds)
                ->whereIn('status', [
                    OrderStatus::PAID->value,
                    OrderStatus::ACTIVE->value,
                    OrderStatus::COMPLETED->value,
                ])
                ->groupBy('group_id')
                ->pluck('aggregate_count', 'group_id');

            foreach ($items as $orderItem) {
                if ($orderItem->group) {
                    $orderItem->group->setAttribute(
                        'paid_count',
                        (int) ($paidCountsByGroup[$orderItem->group_id] ?? 0)
                    );
                }
            }
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Daftar pesanan berhasil dimuat.',
            'data' => $items,
            'meta' => [
                'current_page' => $orders->currentPage(),
                'last_page' => $orders->lastPage(),
                'per_page' => $orders->perPage(),
                'total' => $orders->total(),
            ],
            'server_time' => now()->utc()->toIso8601ZuluString(),
        ]);
    }

    /**
     * GET /api/v1/orders/{id}
     */
    public function show(Request $request, int $id): JsonResponse
    {
        $order = Order::with(['group.plan.product', 'paymentProofs'])
            ->where('user_id', $request->user()->id)
            ->findOrFail($id);

        if ($order->group) {
            $this->attachGroupProgressMeta($order->group, true);
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Detail pesanan berhasil dimuat.',
            'data' => $order,
            'meta' => null,
            'server_time' => now()->utc()->toIso8601ZuluString(),
        ]);
    }

    /**
     * Lengkapi metadata progres slot grup (dan anggota anonim) tanpa mengekspos PII.
     */
    protected function attachGroupProgressMeta(Group $group, bool $includeMembers = false): void
    {
        $paidStatuses = [
            OrderStatus::PAID->value,
            OrderStatus::ACTIVE->value,
            OrderStatus::COMPLETED->value,
        ];

        $confirmedOrders = Order::with('user:id,name')
            ->where('group_id', $group->id)
            ->whereIn('status', $paidStatuses)
            ->orderBy('paid_at')
            ->orderBy('id')
            ->get(['id', 'user_id', 'status', 'paid_at']);

        $paidCount = $confirmedOrders->count();
        $lockedCount = $this->slotCounter->countUsedSlots($group->id);
        $remainingSlots = $this->slotCounter->remainingSlots($group);

        $group->setAttribute('paid_count', $paidCount);
        $group->setAttribute('locked_count', $lockedCount);
        $group->setAttribute('remaining_slots', $remainingSlots);

        if ($includeMembers) {
            $members = $confirmedOrders->values()->map(function (Order $memberOrder, int $idx) {
                $rawName = trim((string) ($memberOrder->user?->name ?? ''));
                return [
                    'id' => $memberOrder->id,
                    'masked_name' => $this->maskMemberName($rawName, $idx),
                    'status' => $memberOrder->status->value,
                ];
            })->all();

            $group->setAttribute('members', $members);
        }
    }

    /**
     * Samarkan nama peserta grup menjadi inisial bertanda bintang demi privasi.
     */
    protected function maskMemberName(string $rawName, int $index): string
    {
        if ($rawName === '') {
            return 'Anggota #' . ($index + 1);
        }

        $parts = preg_split('/\s+/', $rawName) ?: [];
        $masked = array_map(function (string $part): string {
            $len = mb_strlen($part);
            if ($len <= 1) {
                return $part . '*';
            }

            return mb_substr($part, 0, 1) . str_repeat('*', min(3, $len - 1));
        }, $parts);

        return implode(' ', $masked);
    }

    /**
     * POST /api/v1/orders/{id}/cancel
     */
    public function cancel(Request $request, int $id): JsonResponse
    {
        $order = Order::findOrFail($id);
        $updated = $this->checkoutService->cancelOrder(
            $order,
            $request->user(),
            $request->input('cancel_reason')
        );

        return response()->json([
            'status' => 'success',
            'message' => 'Pesanan berhasil dibatalkan dan slot telah dilepas.',
            'data' => $updated,
            'meta' => null,
            'server_time' => now()->utc()->toIso8601ZuluString(),
        ]);
    }

    /**
     * POST /api/v1/orders/{id}/switch-to-wallet
     */
    public function switchToWallet(Request $request, int $id): JsonResponse
    {
        $order = Order::findOrFail($id);
        $updated = $this->checkoutService->switchToWallet($order, $request->user());

        return response()->json([
            'status' => 'success',
            'message' => 'Metode pembayaran berhasil diubah ke Saldo Dompet dan pesanan lunas.',
            'data' => $updated,
            'meta' => null,
            'server_time' => now()->utc()->toIso8601ZuluString(),
        ]);
    }
}