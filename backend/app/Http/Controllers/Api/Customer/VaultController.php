<?php

namespace App\Http\Controllers\Api\Customer;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Services\Vault\CredentialService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class VaultController extends Controller
{
    public function __construct(private readonly CredentialService $credentialService)
    {
    }

    /**
     * GET /api/v1/vault/orders/{orderId}
     */
    public function show(Request $request, int $orderId): JsonResponse
    {
        $order = Order::findOrFail($orderId);
        $data = $this->credentialService->revealForCustomer($order, $request->user(), $request);

        return response()->json([
            'status'      => 'success',
            'message'     => 'Akses kredensial berhasil dimuat.',
            'data'        => $data,
            'meta'        => null,
            'server_time' => now()->utc()->toIso8601ZuluString(),
        ]);
    }
}