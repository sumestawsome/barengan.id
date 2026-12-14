<?php

namespace App\Http\Controllers\Api\Customer;

use App\Http\Controllers\Controller;
use App\Models\WalletTransaction;
use App\Services\Wallet\WalletService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WalletController extends Controller
{
    public function __construct(
        protected WalletService $walletService
    ) {}

    /**
     * GET /wallet — Saldo terkini & riwayat mutasi ledger.
     */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        $transactions = WalletTransaction::where('user_id', $user->id)
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(15);

        return response()->json([
            'status' => 'success',
            'message' => 'Data dompet dan riwayat mutasi berhasil dimuat.',
            'data' => [
                'balance' => number_format((float) $user->balance, 2, '.', ''),
                'transactions' => $transactions->items(),
            ],
            'meta' => [
                'current_page' => $transactions->currentPage(),
                'last_page' => $transactions->lastPage(),
                'per_page' => $transactions->perPage(),
                'total' => $transactions->total(),
            ],
            'server_time' => now('UTC')->toIso8601ZuluString(),
        ]);
    }

    /**
     * POST /wallet/topup — Ajukan top-up saldo + upload bukti transfer privat.
     */
    public function topup(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'amount' => ['required', 'numeric', 'min:5000', 'max:10000000'],
            'proof_file' => ['required', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:2048'],
        ]);

        $result = $this->walletService->requestTopup(
            $request->user(),
            (float) $validated['amount'],
            $request->file('proof_file')
        );

        return response()->json([
            'status' => 'success',
            'message' => 'Pengajuan top-up berhasil dikirim. Menunggu verifikasi admin.',
            'data' => [
                'wallet_transaction_id' => $result['wallet_transaction']->id,
                'proof_id' => $result['payment_proof']->id,
                'status' => $result['wallet_transaction']->status->value,
                'amount' => number_format((float) $result['wallet_transaction']->amount, 2, '.', ''),
                'is_duplicate_hash' => (bool) $result['payment_proof']->is_duplicate_hash,
            ],
            'meta' => null,
            'server_time' => now('UTC')->toIso8601ZuluString(),
        ], 201);
    }
}