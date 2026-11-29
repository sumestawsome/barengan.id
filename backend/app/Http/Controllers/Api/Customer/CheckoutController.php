<?php

namespace App\Http\Controllers\Api\Customer;

use App\Http\Controllers\Controller;
use App\Services\Order\CheckoutService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CheckoutController extends Controller
{
    public function __construct(protected CheckoutService $checkoutService) {}

    /**
     * POST /api/v1/groups/request
     */
    public function requestGroup(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'plan_id' => ['required', 'integer', 'exists:plans,id'],
            'payment_method' => ['required', 'in:BANK_TRANSFER,WALLET'],
            'invite_email' => ['nullable', 'email', 'max:150'],
            'terms_accepted' => ['required', 'accepted'],
            'idempotency_key' => ['nullable', 'string', 'max:100'],
        ]);

        $order = $this->checkoutService->requestGroupAndCheckout($request->user(), $validated);

        return response()->json([
            'status' => 'success',
            'message' => 'Grup DRAFT berhasil dibuat dan slot peserta #1 dikunci.',
            'data' => $this->formatOrderResponse($order),
            'meta' => null,
            'server_time' => now()->utc()->toIso8601ZuluString(),
        ], 201);
    }

    /**
     * POST /api/v1/checkout
     */
    public function checkout(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'group_id' => ['required', 'integer', 'exists:groups,id'],
            'payment_method' => ['required', 'in:BANK_TRANSFER,WALLET'],
            'invite_email' => ['nullable', 'email', 'max:150'],
            'terms_accepted' => ['required', 'accepted'],
            'idempotency_key' => ['nullable', 'string', 'max:100'],
        ]);

        $order = $this->checkoutService->checkout($request->user(), $validated);

        return response()->json([
            'status' => 'success',
            'message' => 'Slot berhasil dikunci. Selesaikan pembayaran sebelum batas waktu.',
            'data' => $this->formatOrderResponse($order),
            'meta' => null,
            'server_time' => now()->utc()->toIso8601ZuluString(),
        ], 201);
    }

    private function formatOrderResponse(\App\Models\Order $order): array
    {
        return [
            'id' => $order->id,
            'order_code' => $order->order_code,
            'group_id' => $order->group_id,
            'group_status' => $order->group->status,
            'status' => $order->status,
            'payment_method' => $order->payment_method,
            'price_snapshot' => $order->price_snapshot,
            'invite_email' => $order->invite_email,
            'hold_expires_at' => $order->hold_expires_at?->utc()->toIso8601ZuluString(),
            'rejection_count' => $order->rejection_count ?? 0,
        ];
    }
}