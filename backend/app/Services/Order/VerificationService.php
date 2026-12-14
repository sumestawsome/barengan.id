<?php

namespace App\Services\Order;

use App\Contracts\AuditLogger;
use App\Enums\GroupStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentProofStatus;
use App\Enums\WalletTransactionType;
use App\Exceptions\BusinessException;
use App\Models\Group;
use App\Models\Order;
use App\Models\PaymentProof;
use App\Models\User;
use App\Services\Group\GroupLifecycleService;
use App\Services\Wallet\WalletService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class VerificationService
{
    public function __construct(
        protected WalletService $walletService,
        protected GroupLifecycleService $groupLifecycleService,
        protected AuditLogger $auditLogger
    ) {}

    /**
     * Unggah bukti transfer order ke disk 'private' & hitung hash SHA-256.
     */
    public function uploadOrderProof(Order $order, User $user, UploadedFile $file, float $amountDeclared): PaymentProof
    {
        return DB::transaction(function () use ($order, $user, $file, $amountDeclared) {
            $now = now('UTC');

            /** @var Group $lockedGroup */
            $lockedGroup = Group::where('id', $order->group_id)->lockForUpdate()->firstOrFail();

            /** @var Order $lockedOrder */
            $lockedOrder = Order::with('group')->where('id', $order->id)->lockForUpdate()->firstOrFail();

            if ($lockedOrder->user_id !== $user->id) {
                throw new BusinessException('Anda tidak berhak mengunggah bukti untuk pesanan ini.', 403);
            }

            // SEC-02A: Pastikan grup masih menerima unggahan bukti pembayaran
            if (!in_array($lockedGroup->status, [GroupStatus::DRAFT, GroupStatus::OPEN], true)) {
                throw new BusinessException('Grup tidak lagi menerima unggahan bukti pembayaran.', 422);
            }

            if ($lockedGroup->status === GroupStatus::OPEN && $lockedGroup->expires_at && $lockedGroup->expires_at->lte($now)) {
                throw new BusinessException('Batas waktu pengumpulan peserta grup ini telah berakhir.', 422);
            }

            if (!in_array($lockedOrder->status, [OrderStatus::AWAITING_PAYMENT, OrderStatus::REVISION_REQUIRED], true)) {
                throw new BusinessException('Status pesanan tidak valid untuk mengunggah bukti pembayaran.', 422);
            }

            // Lazy deadline evaluation
            if ($lockedOrder->status === OrderStatus::AWAITING_PAYMENT && $lockedOrder->hold_expires_at && $now->greaterThanOrEqualTo($lockedOrder->hold_expires_at)) {
                throw new BusinessException('Batas waktu pembayaran telah habis.', 422);
            }
            if ($lockedOrder->status === OrderStatus::REVISION_REQUIRED && $lockedOrder->revision_expires_at && $now->greaterThanOrEqualTo($lockedOrder->revision_expires_at)) {
                throw new BusinessException('Batas waktu revisi pembayaran (2 jam) telah habis.', 422);
            }

            $path = $file->store('payment-proofs', 'private');
            $hash = hash_file('sha256', Storage::disk('private')->path($path));
            $isDuplicate = PaymentProof::where('file_hash', $hash)->exists();

            // Jangan tolak jika hash duplikat; tandai agar admin waspada
            $proof = PaymentProof::create([
                'order_id' => $lockedOrder->id,
                'wallet_transaction_id' => null,
                'user_id' => $user->id,
                'file_path' => $path,
                'file_hash' => $hash,
                'is_duplicate_hash' => $isDuplicate,
                'amount_declared' => $amountDeclared,
                'status' => PaymentProofStatus::PENDING,
            ]);

            $lockedOrder->update([
                'status' => OrderStatus::PENDING_VERIFICATION,
            ]);

            return $proof;
        });
    }

    /**
     * Verifikasi bukti pembayaran order oleh Admin (Approve / Reject).
     */
    public function verifyOrderProof(PaymentProof $proof, User $admin, array $payload): array
    {
        try {
            return DB::transaction(function () use ($proof, $admin, $payload) {
                /** @var PaymentProof $lockedProof */
                $lockedProof = PaymentProof::where('id', $proof->id)->lockForUpdate()->firstOrFail();

                if ($lockedProof->status !== PaymentProofStatus::PENDING) {
                    throw new BusinessException('Bukti pembayaran ini sudah diverifikasi sebelumnya.', 422);
                }

                /** @var Order $lockedOrder */
                $lockedOrder = Order::where('id', $lockedProof->order_id)->lockForUpdate()->firstOrFail();

                /** @var Group $lockedGroup */
                $lockedGroup = Group::where('id', $lockedOrder->group_id)->lockForUpdate()->firstOrFail();

                // Wajib blokir admin approve/review pesanan sendiri (403 Forbidden)
                if ($lockedOrder->user_id === $admin->id) {
                    throw new BusinessException(
                        'Admin dilarang memverifikasi order miliknya sendiri.',
                        403,
                        'SELF_APPROVE_FORBIDDEN'
                    );
                }

                // SEC-02A: Order terminal atau non-antrean tidak boleh dihidupkan/dimutasi ulang
                if ($lockedOrder->status !== OrderStatus::PENDING_VERIFICATION) {
                    throw new BusinessException('Status pesanan sudah final atau tidak berada dalam antrean verifikasi.', 422);
                }

                $action = strtolower($payload['action']); // 'approve' atau 'reject'
                $amountReceived = isset($payload['amount_received']) ? (float) $payload['amount_received'] : 0.0;
                $oldOrderState = $lockedOrder->toArray();

                if ($action === 'approve') {
                    return $this->handleApprove($lockedProof, $lockedOrder, $lockedGroup, $admin, $amountReceived, $oldOrderState);
                }

                return $this->handleReject($lockedProof, $lockedOrder, $lockedGroup, $admin, $payload, $amountReceived, $oldOrderState);
            });
        } catch (BusinessException $e) {
            if ($e->getErrorCode() === 'SELF_APPROVE_FORBIDDEN') {
                // Catat audit log di luar transaksi agar tidak ikut ter-rollback saat 403 dilempar
                $this->auditLogger->log(
                    $admin->id,
                    'SELF_APPROVE_BLOCKED',
                    'order',
                    (string) $proof->order_id,
                    null,
                    null,
                    'Admin dilarang memverifikasi order miliknya sendiri.'
                );
            }

            throw $e;
        }
    }

    protected function handleApprove(
        PaymentProof $proof,
        Order $order,
        Group $group,
        User $admin,
        float $amountReceived,
        array $oldOrderState
    ): array {
        $now = now('UTC');
        $price = (float) $order->price_snapshot;
        if ($amountReceived < $price) {
            throw new BusinessException('Nominal diterima kurang dari harga tagihan. Gunakan opsi Reject untuk kurang bayar.', 422);
        }

        // SEC-02A: Grup yang sudah penuh (WAITING_CREDENTIALS) atau ACTIVE tidak dapat menerima approve baru
        if (in_array($group->status, [GroupStatus::WAITING_CREDENTIALS, GroupStatus::ACTIVE], true)) {
            throw new BusinessException('Grup sudah penuh atau aktif dan tidak dapat menerima verifikasi pembayaran baru.', 422);
        }

        // SEC-02A: Jika scheduler terlambat saat grup OPEN melewati expires_at, evaluasi formula CLOSING vs EXPIRED di dalam lock
        if ($group->status === GroupStatus::OPEN && $group->expires_at && $group->expires_at->lte($now)) {
            $committedCount = $group->orders()
                ->whereIn('status', [OrderStatus::PAID, OrderStatus::PENDING_VERIFICATION])
                ->count();

            if ($committedCount >= $group->capacity_snapshot) {
                $graceSeconds = (int) round((float) config('barengan.closing_grace_hours', 12) * 3600);
                $graceEndsAt = $group->expires_at->copy()->addSeconds($graceSeconds);

                $group->update([
                    'status' => GroupStatus::CLOSING,
                    'grace_ends_at' => $graceEndsAt,
                ]);
                $group->refresh();
            } else {
                $group->update([
                    'status' => GroupStatus::EXPIRED,
                    'cancel_reason' => 'Kuota grup tidak terpenuhi hingga batas waktu pengumpulan.',
                ]);
                $group->refresh();
            }
        }

        // SEC-02A: Tolak approve pada CLOSING apabila grace_ends_at sudah terlewati (scheduler terlambat)
        if ($group->status === GroupStatus::CLOSING && $group->grace_ends_at && $group->grace_ends_at->lte($now)) {
            throw new BusinessException(
                'Masa tenggang verifikasi CLOSING telah berakhir.',
                422,
                'CLOSING_GRACE_EXPIRED'
            );
        }

        $proof->update([
            'status' => PaymentProofStatus::APPROVED,
            'amount_received' => $amountReceived,
            'reviewed_by' => $admin->id,
            'reviewed_at' => $now,
        ]);

        // Kasus A: Grup sudah terlanjur EXPIRED / CANCELLED / final saat bukti di-approve
        if (in_array($group->status, [GroupStatus::EXPIRED, GroupStatus::CANCELLED, GroupStatus::COMPLETED], true)) {
            $order->update([
                'status' => OrderStatus::REFUNDED,
                'paid_at' => now('UTC'),
            ]);

            $this->walletService->postLedgerCredit(
                $order->user,
                $amountReceived,
                WalletTransactionType::PAYMENT_CREDIT,
                "payment_credit:proof:{$proof->id}",
                $order->id,
                "Kredit dana transfer untuk order #{$order->order_code} karena grup sudah berakhir."
            );

            $this->auditLogger->log(
                $admin->id,
                'APPROVE_PROOF_EXPIRED_GROUP',
                'order',
                (string) $order->id,
                $oldOrderState,
                $order->fresh()->toArray(),
                'Bukti disetujui pada grup kedaluwarsa, dana dikreditkan ke saldo.'
            );

            return [
                'message' => 'Grup sudah berakhir. Dana transfer telah dikreditkan 100% ke saldo customer.',
                'order' => $order->fresh(),
                'group' => $group->fresh(),
                'overpayment_credited' => number_format($amountReceived, 2, '.', ''),
            ];
        }

        // Kasus B: Grup masih DRAFT / OPEN / CLOSING
        $order->update([
            'status' => OrderStatus::PAID,
            'paid_at' => now('UTC'),
        ]);

        // Cek kelebihan bayar (Overpayment)
        $overpayment = round($amountReceived - $price, 2);
        if ($overpayment > 0) {
            $this->walletService->postLedgerCredit(
                $order->user,
                $overpayment,
                WalletTransactionType::PAYMENT_CREDIT,
                "payment_credit:proof:{$proof->id}",
                $order->id,
                "Kelebihan pembayaran transfer untuk order #{$order->order_code}"
            );
        }

        // Evaluasi siklus hidup grup (DRAFT -> OPEN jika peserta #1, atau OPEN/CLOSING -> WAITING_CREDENTIALS jika penuh)
        $group = $this->groupLifecycleService->activateDraftToOpen($group);
        $this->groupLifecycleService->checkAndMarkFull($group);

        $this->auditLogger->log(
            $admin->id,
            'APPROVE_PROOF',
            'order',
            (string) $order->id,
            $oldOrderState,
            $order->fresh()->toArray(),
            $overpayment > 0 ? "Disetujui dengan kelebihan bayar Rp {$overpayment}" : 'Pembayaran disetujui.'
        );

        $msg = $overpayment > 0
            ? 'Pembayaran disetujui. Kelebihan Rp ' . number_format($overpayment, 0, ',', '.') . ' dikreditkan ke saldo customer.'
            : 'Pembayaran disetujui.';

        return [
            'message' => $msg,
            'order' => $order->fresh(),
            'group' => $group->fresh(),
            'overpayment_credited' => number_format($overpayment, 2, '.', ''),
        ];
    }

    protected function handleReject(
        PaymentProof $proof,
        Order $order,
        Group $group,
        User $admin,
        array $payload,
        float $amountReceived,
        array $oldOrderState
    ): array {
        $reason = $payload['rejection_reason'] ?? 'Bukti pembayaran ditolak.';
        $note = $payload['note'] ?? $reason;

        $proof->update([
            'status' => PaymentProofStatus::REJECTED,
            'amount_received' => $amountReceived > 0 ? $amountReceived : null,
            'rejection_reason' => $reason,
            'reviewed_by' => $admin->id,
            'reviewed_at' => now('UTC'),
        ]);

        // Jika ada uang kurang yang telanjur masuk ke mutasi rekening bank, simpan sebagai PAYMENT_CREDIT
        if ($amountReceived > 0) {
            $this->walletService->postLedgerCredit(
                $order->user,
                $amountReceived,
                WalletTransactionType::PAYMENT_CREDIT,
                "payment_credit:proof:{$proof->id}",
                $order->id,
                "Kredit nominal transfer masuk (kurang bayar) pada order #{$order->order_code}"
            );
        }

        $now = now('UTC');
        $newRejectionCount = $order->rejection_count + 1;

        // SEC-02A: Penolakan final jika grup bukan DRAFT/OPEN aktif (termasuk CLOSING, EXPIRED, CANCELLED, COMPLETED, WAITING_CREDENTIALS, ACTIVE),
        // atau grup OPEN sudah melewati expires_at, atau sudah 3x ditolak (rejection_count sebelumnya >= 2).
        // Grup terminal tidak pernah dihidupkan kembali ke REVISION_REQUIRED.
        $isGroupTerminalOrClosedForRevision = !in_array($group->status, [GroupStatus::DRAFT, GroupStatus::OPEN], true)
            || ($group->status === GroupStatus::OPEN && $group->expires_at && $group->expires_at->lte($now));

        if ($isGroupTerminalOrClosedForRevision || $order->rejection_count >= 2) {
            $order->update([
                'status' => OrderStatus::CANCELLED,
                'hold_expires_at' => null,
                'revision_expires_at' => null,
                'rejection_count' => $newRejectionCount,
                'cancel_reason' => "Ditolak final: {$note}",
            ]);

            if ($group->status === GroupStatus::DRAFT) {
                $group->update([
                    'status' => GroupStatus::CANCELLED,
                    'cancel_reason' => 'Pembayaran peserta pertama ditolak final.',
                ]);
            } elseif ($group->status === GroupStatus::CLOSING) {
                // Evaluasi apakah grup CLOSING menjadi mustahil penuh -> EXPIRED
                $this->groupLifecycleService->evaluateClosingGroup($group);
            }

            $this->auditLogger->log(
                $admin->id,
                'REJECT_PROOF_FINAL',
                'order',
                (string) $order->id,
                $oldOrderState,
                $order->fresh()->toArray(),
                $note
            );

            return [
                'message' => 'Bukti ditolak permanen dan slot dilepas.' . ($amountReceived > 0 ? ' Dana masuk dikreditkan ke saldo.' : ''),
                'order' => $order->fresh(),
                'group' => $group->fresh(),
                'payment_credit_posted' => number_format($amountReceived, 2, '.', ''),
            ];
        }

        // Masih OPEN atau DRAFT & penolakan ke-1 atau ke-2 -> Beri waktu revisi 2 jam
        $revisionMinutes = (int) max(1, round((float) config('barengan.revision_hours', 2) * 60));
        $revisionExpiresAt = now('UTC')->addMinutes($revisionMinutes);
        
        $order->update([
            'status' => OrderStatus::REVISION_REQUIRED,
            'rejection_count' => $newRejectionCount,
            'revision_expires_at' => $revisionExpiresAt,
        ]);

        $this->auditLogger->log(
            $admin->id,
            'REJECT_PROOF_REVISION',
            'order',
            (string) $order->id,
            $oldOrderState,
            $order->fresh()->toArray(),
            $note
        );

        $msg = $amountReceived > 0
            ? 'Bukti ditolak. Nominal masuk Rp ' . number_format($amountReceived, 0, ',', '.') . ' dikreditkan sebagai saldo PAYMENT_CREDIT.'
            : 'Bukti ditolak. Pelanggan diberikan waktu 2 jam untuk mengunggah bukti revisi.';

        return [
            'message' => $msg,
            'order' => $order->fresh(),
            'group' => $group->fresh(),
            'payment_credit_posted' => number_format($amountReceived, 2, '.', ''),
        ];
    }
}