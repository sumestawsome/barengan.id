<?php

namespace App\Http\Controllers\Api\Customer;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Services\Order\CheckoutService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OrderController extends Controller
{
    public function __construct(protected CheckoutService $checkoutService) {}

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

        return response()->json([
            'status' => 'success',
            'message' => 'Daftar pesanan berhasil dimuat.',
            'data' => $orders->items(),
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

        return response()->json([
            'status' => 'success',
            'message' => 'Detail pesanan berhasil dimuat.',
            'data' => $order,
            'meta' => null,
            'server_time' => now()->utc()->toIso8601ZuluString(),
        ]);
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