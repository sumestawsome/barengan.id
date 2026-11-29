<?php

namespace App\Http\Controllers\Api\Customer;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Services\Order\VerificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PaymentProofController extends Controller
{
    public function __construct(
        protected VerificationService $verificationService
    ) {}

    /**
     * Endpoint untuk POST /orders/{id}/proof (dan kompatibel dengan POST /payment-proofs).
     */
    public function store(Request $request, ?int $id = null): JsonResponse
    {
        $orderId = $id ?? $request->input('order_id');

        $validated = $request->validate([
            'amount_declared' => ['required', 'numeric', 'min:1'],
            'proof_file' => ['required', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:2048'],
        ]);

        $order = Order::findOrFail($orderId);

        $proof = $this->verificationService->uploadOrderProof(
            $order,
            $request->user(),
            $request->file('proof_file'),
            (float) $validated['amount_declared']
        );

        return response()->json([
            'status' => 'success',
            'message' => 'Bukti pembayaran berhasil diunggah. Menunggu verifikasi admin.',
            'data' => [
                'proof_id' => $proof->id,
                'order_id' => $order->id,
                'order_status' => $order->fresh()->status->value,
                'proof_status' => $proof->status->value,
                'is_duplicate_hash' => (bool) $proof->is_duplicate_hash,
            ],
            'meta' => null,
            'server_time' => now('UTC')->toIso8601ZuluString(),
        ], 201);
    }
}