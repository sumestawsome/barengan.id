<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\PaymentProofStatus;
use App\Enums\WalletDirection;
use App\Enums\WalletTransactionStatus;
use App\Enums\WalletTransactionType;
use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\PaymentProof;
use App\Models\User;
use App\Models\WalletTransaction;
use App\Services\Order\VerificationService;
use App\Services\Wallet\WalletService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class VerificationController extends Controller
{
    public function __construct(
        protected VerificationService $verificationService,
        protected WalletService $walletService
    ) {}

    /**
     * GET /admin/verifications (urut FIFO tenggat terdekat).
     */
    public function ordersQueue(): JsonResponse
    {
        $proofs = PaymentProof::with(['user:id,name,email', 'order.group'])
            ->whereNotNull('payment_proofs.order_id')
            ->where('payment_proofs.status', PaymentProofStatus::PENDING)
            ->join('orders', 'payment_proofs.order_id', '=', 'orders.id')
            ->join('groups', 'orders.group_id', '=', 'groups.id')
            ->orderByRaw('COALESCE(groups.grace_ends_at, groups.expires_at, payment_proofs.created_at) ASC')
            ->orderBy('payment_proofs.created_at', 'ASC')
            ->select('payment_proofs.*')
            ->paginate(20);

        return response()->json([
            'status' => 'success',
            'message' => 'Antrean verifikasi bukti pembayaran order berhasil dimuat.',
            'data' => $proofs->items(),
            'meta' => [
                'current_page' => $proofs->currentPage(),
                'last_page' => $proofs->lastPage(),
                'per_page' => $proofs->perPage(),
                'total' => $proofs->total(),
            ],
            'server_time' => now('UTC')->toIso8601ZuluString(),
        ]);
    }

    /**
     * GET /admin/topups (urut FIFO pengajuan terlama).
     */
    public function topupsQueue(): JsonResponse
    {
        $topups = WalletTransaction::with(['user:id,name,email', 'paymentProofs'])
            ->where('type', WalletTransactionType::TOPUP)
            ->where('status', WalletTransactionStatus::PENDING)
            ->orderBy('created_at', 'ASC')
            ->paginate(20);

        return response()->json([
            'status' => 'success',
            'message' => 'Antrean verifikasi top-up saldo berhasil dimuat.',
            'data' => $topups->items(),
            'meta' => [
                'current_page' => $topups->currentPage(),
                'last_page' => $topups->lastPage(),
                'per_page' => $topups->perPage(),
                'total' => $topups->total(),
            ],
            'server_time' => now('UTC')->toIso8601ZuluString(),
        ]);
    }

    /**
     * GET /admin/proofs/{id}/image — Stream gambar/PDF privat khusus Admin terautentikasi.
     */
    public function streamImage(int $id): BinaryFileResponse
    {
        $proof = PaymentProof::findOrFail($id);

        if (!Storage::disk('private')->exists($proof->file_path)) {
            abort(404, 'Berkas bukti transfer tidak ditemukan di penyimpanan privat.');
        }

        return response()->file(Storage::disk('private')->path($proof->file_path));
    }

    /**
     * POST /admin/verifications/{proofId}/approve
     */
    public function approveOrder(Request $request, int $proofId): JsonResponse
    {
        $validated = $request->validate([
            'amount_received' => ['required', 'numeric', 'min:0'],
        ]);

        $proof = PaymentProof::findOrFail($proofId);

        $result = $this->verificationService->verifyOrderProof(
            $proof,
            $request->user(),
            [
                'action' => 'approve',
                'amount_received' => $validated['amount_received'],
            ]
        );

        return $this->formatOrderVerificationResponse($result);
    }

    /**
     * POST /admin/verifications/{proofId}/reject
     */
    public function rejectOrder(Request $request, int $proofId): JsonResponse
    {
        $validated = $request->validate([
            'rejection_reason' => ['required', 'string', 'max:255'],
            'amount_received' => ['nullable', 'numeric', 'min:0'],
            'note' => ['nullable', 'string', 'max:500'],
        ]);

        $proof = PaymentProof::findOrFail($proofId);

        $result = $this->verificationService->verifyOrderProof(
            $proof,
            $request->user(),
            [
                'action' => 'reject',
                'rejection_reason' => $validated['rejection_reason'],
                'amount_received' => $validated['amount_received'] ?? 0,
                'note' => $validated['note'] ?? null,
            ]
        );

        return $this->formatOrderVerificationResponse($result);
    }

    /**
     * POST /admin/verifications/orders/{proofId} (Backward compatibility)
     */
    public function verifyOrder(Request $request, int $proofId): JsonResponse
    {
        $request->merge(['action' => strtolower((string) $request->input('action'))]);

        $validated = $request->validate([
            'action' => ['required', 'in:approve,reject'],
            'amount_received' => ['nullable', 'numeric', 'min:0'],
            'rejection_reason' => ['required_if:action,reject', 'nullable', 'string', 'max:255'],
            'note' => ['nullable', 'string', 'max:500'],
        ]);

        $proof = PaymentProof::findOrFail($proofId);

        $result = $this->verificationService->verifyOrderProof(
            $proof,
            $request->user(),
            $validated
        );

        return $this->formatOrderVerificationResponse($result);
    }

    /**
     * POST /admin/topups/{walletTxId}/verify — Approve atau Reject top-up saldo.
     */
    public function verifyTopup(Request $request, int $walletTxId): JsonResponse
    {
        $request->merge(['action' => strtolower((string) $request->input('action'))]);

        $validated = $request->validate([
            'action' => ['required', 'in:approve,reject'],
            'amount_received' => ['nullable', 'numeric', 'min:0'],
            'rejection_reason' => ['required_if:action,reject', 'nullable', 'string', 'max:255'],
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        $tx = WalletTransaction::findOrFail($walletTxId);
        $approve = $validated['action'] === 'approve';
        $reason = $validated['rejection_reason'] ?? $validated['reason'] ?? null;
        $amountReceived = isset($validated['amount_received']) ? (float) $validated['amount_received'] : null;

        $updatedTx = $this->walletService->verifyTopup(
            $tx,
            $request->user(),
            $approve,
            $reason,
            $amountReceived
        );

        return response()->json([
            'status' => 'success',
            'message' => $approve ? 'Top-up saldo berhasil disetujui.' : 'Pengajuan top-up ditolak.',
            'data' => $updatedTx,
            'meta' => null,
            'server_time' => now('UTC')->toIso8601ZuluString(),
        ]);
    }

    /**
     * POST /admin/orders/{orderId}/reconcile-late-transfer — BL-03: Kredit saldo untuk transfer terlambat (order CANCELLED).
     */
    public function reconcileLateTransfer(Request $request, int $orderId): JsonResponse
    {
        $validated = $request->validate([
            'amount_received' => ['required', 'numeric', 'gt:0'],
            'bank_reference' => ['required', 'string', 'min:3', 'max:100'],
            'note' => ['required', 'string', 'min:5', 'max:255'],
        ]);

        $order = Order::findOrFail($orderId);
        $result = $this->verificationService->reconcileLateTransfer(
            $order,
            $request->user(),
            (float) $validated['amount_received'],
            $validated['bank_reference'],
            $validated['note']
        );

        return response()->json([
            'status' => 'success',
            'message' => $result['message'],
            'data' => [
                'order_id' => $result['order']->id,
                'order_status' => $result['order']->status->value,
                'wallet_transaction' => $result['wallet_transaction'],
                'credited_amount' => $result['wallet_transaction']->amount,
                'idempotent_replay' => $result['idempotent_replay'],
            ],
            'meta' => null,
            'server_time' => now('UTC')->toIso8601ZuluString(),
        ]);
    }

    /**
     * POST /admin/wallets/{userId}/adjustments — BL-02: Posting mutasi ADJUSTMENT immutable oleh admin.
     */
    public function postWalletAdjustment(Request $request, int $userId): JsonResponse
    {
        $request->merge(['direction' => strtoupper((string) $request->input('direction'))]);

        $validated = $request->validate([
            'direction' => ['required', 'in:CREDIT,DEBIT'],
            'amount' => ['required', 'numeric', 'gt:0'],
            'reason' => ['required', 'string', 'min:5', 'max:255'],
            'idempotency_key' => ['required', 'string', 'min:3', 'max:120'],
            'order_id' => ['nullable', 'integer', 'exists:orders,id'],
        ]);

        $targetUser = User::findOrFail($userId);
        $tx = $this->walletService->postAdjustment(
            targetUser: $targetUser,
            admin: $request->user(),
            amount: (float) $validated['amount'],
            direction: WalletDirection::from($validated['direction']),
            reason: $validated['reason'],
            idempotencyKey: $validated['idempotency_key'],
            orderId: isset($validated['order_id']) ? (int) $validated['order_id'] : null
        );

        return response()->json([
            'status' => 'success',
            'message' => 'Mutasi penyesuaian saldo (ADJUSTMENT) berhasil dicatat.',
            'data' => $tx,
            'meta' => null,
            'server_time' => now('UTC')->toIso8601ZuluString(),
        ], 201);
    }

    protected function formatOrderVerificationResponse(array $result): JsonResponse
    {
        $order = $result['order'];
        $group = $result['group'];

        $data = [
            'order_id' => $order->id,
            'order_status' => $order->status->value,
            'group_status' => $group->status->value,
        ];

        if (isset($result['overpayment_credited'])) {
            $data['overpayment_credited'] = $result['overpayment_credited'];
        }
        if (isset($result['payment_credit_posted'])) {
            $data['payment_credit_posted'] = $result['payment_credit_posted'];
        }
        if ($order->revision_expires_at) {
            $data['revision_expires_at'] = $order->revision_expires_at->toIso8601ZuluString();
            $data['rejection_count'] = $order->rejection_count;
        }

        return response()->json([
            'status' => 'success',
            'message' => $result['message'],
            'data' => $data,
            'meta' => null,
            'server_time' => now('UTC')->toIso8601ZuluString(),
        ]);
    }
}