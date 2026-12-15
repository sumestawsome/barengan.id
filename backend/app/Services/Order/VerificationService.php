<?php

namespace App\Services\Order;

use App\Contracts\AuditLogger;
use App\Enums\GroupStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentProofStatus;
use App\Enums\WalletDirection;
use App\Enums\WalletTransactionStatus;
use App\Enums\WalletTransactionType;
use App\Exceptions\BusinessException;
use App\Models\Group;
use App\Models\Order;
use App\Models\PaymentProof;
use App\Models\User;
use App\Models\WalletTransaction;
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
        $priceDecimal = number_format((float) $order->price_snapshot, 2, '.', '');
        $receivedDecimal = number_format($amountReceived, 2, '.', '');
        if (bccomp($receivedDecimal, $priceDecimal, 2) < 0) {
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

        // Cek kelebihan bayar (Overpayment) menggunakan presisi BCMath
        $overpaymentDecimal = bcsub($receivedDecimal, $priceDecimal, 2);
        $overpayment = (float) $overpaymentDecimal;
        if (bccomp($overpaymentDecimal, '0.00', 2) > 0) {
            $this->walletService->postLedgerCredit(
                $order->user,
                $overpaymentDecimal,
                WalletTransactionType::PAYMENT_CREDIT,
                "payment_credit:proof:{$proof->id}",
                $order->id,
                "Kelebihan pembayaran transfer untuk order #{$order->order_code}"
            );
        }

        // Evaluasi siklus hidup grup (DRAFT -> OPEN jika peserta #1, atau OPEN/CLOSING -> WAITING_CREDENTIALS jika penuh)
        $group = $this->groupLifecycleService->activateDraftToOpen($group);
        $this->groupLifecycleService->checkAndMarkFull($group);

        $hasOverpayment = bccomp($overpaymentDecimal, '0.00', 2) > 0;

        $this->auditLogger->log(
            $admin->id,
            'APPROVE_PROOF',
            'order',
            (string) $order->id,
            $oldOrderState,
            $order->fresh()->toArray(),
            $hasOverpayment ? "Disetujui dengan kelebihan bayar Rp {$overpaymentDecimal}" : 'Pembayaran disetujui.'
        );

        $msg = $hasOverpayment
            ? 'Pembayaran disetujui. Kelebihan Rp ' . number_format($overpayment, 0, ',', '.') . ' dikreditkan ke saldo customer.'
            : 'Pembayaran disetujui.';

        return [
            'message' => $msg,
            'order' => $order->fresh(),
            'group' => $group->fresh(),
            'overpayment_credited' => $overpaymentDecimal,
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

    /**
     * BL-01: Koreksi salah approve bukti transfer sebelum grup ACTIVE (llmfix.md Edge Case #19).
     * Wajib dilakukan oleh admin lain (bukan penyetuju awal), mencatat alasan wajib & audit log,
     * membalik kelebihan bayar melalui compensating ADJUSTMENT, dan mengembalikan grup WAITING_CREDENTIALS -> OPEN 24 jam.
     */
    public function correctApproval(
        Group $group,
        int $orderId,
        User $admin,
        string $reason
    ): array {
        $trimmedReason = trim($reason);
        if (mb_strlen($trimmedReason) < 5) {
            throw new BusinessException('Alasan koreksi wajib diisi minimal 5 karakter.', 422, 'INVALID_REASON');
        }

        try {
            return DB::transaction(function () use ($group, $orderId, $admin, $trimmedReason) {
                $now = now('UTC');

                // Lock ordering konsisten: Group -> Order -> PaymentProof
                /** @var Group $lockedGroup */
                $lockedGroup = Group::where('id', $group->id)->lockForUpdate()->firstOrFail();

                if (! in_array($lockedGroup->status, [
                    GroupStatus::OPEN,
                    GroupStatus::CLOSING,
                    GroupStatus::WAITING_CREDENTIALS,
                ], true)) {
                    throw new BusinessException(
                        'Koreksi salah approve hanya diizinkan pada grup OPEN, CLOSING, atau WAITING_CREDENTIALS sebelum ACTIVE.',
                        422,
                        'CORRECTION_NOT_ALLOWED'
                    );
                }

                /** @var Order|null $lockedOrder */
                $lockedOrder = Order::where('id', $orderId)
                    ->where('group_id', $lockedGroup->id)
                    ->lockForUpdate()
                    ->first();

                if (! $lockedOrder) {
                    throw new BusinessException('Order tidak ditemukan pada grup ini.', 404, 'ORDER_NOT_IN_GROUP');
                }

                if ((int) $lockedOrder->user_id === (int) $admin->id) {
                    throw new BusinessException(
                        'Admin dilarang mengoreksi order miliknya sendiri.',
                        403,
                        'SELF_APPROVE_FORBIDDEN'
                    );
                }

                if ($lockedOrder->status !== OrderStatus::PAID) {
                    throw new BusinessException(
                        'Hanya order berstatus PAID yang dapat dikoreksi.',
                        422,
                        'ORDER_NOT_ELIGIBLE_FOR_CORRECTION'
                    );
                }

                /** @var PaymentProof|null $lockedProof */
                $lockedProof = PaymentProof::where('order_id', $lockedOrder->id)
                    ->where('status', PaymentProofStatus::APPROVED)
                    ->latest('id')
                    ->lockForUpdate()
                    ->first();

                if (! $lockedProof) {
                    throw new BusinessException(
                        'Tidak ditemukan bukti transfer APPROVED pada order ini untuk dikoreksi.',
                        422,
                        'APPROVED_PROOF_NOT_FOUND'
                    );
                }

                // Dual-admin rule (llmfix.md Edge Case #19): wajib admin berbeda dari penyetuju awal
                if ((int) $lockedProof->reviewed_by === (int) $admin->id) {
                    throw new BusinessException(
                        'Koreksi salah approve wajib dilakukan oleh admin lain yang berbeda dari penyetuju awal.',
                        403,
                        'SAME_ADMIN_CORRECTION_FORBIDDEN'
                    );
                }

                $oldValues = [
                    'group_status' => $lockedGroup->status->value,
                    'group_expires_at' => $lockedGroup->expires_at?->toIso8601ZuluString(),
                    'order_id' => $lockedOrder->id,
                    'order_status' => $lockedOrder->status->value,
                    'proof_id' => $lockedProof->id,
                    'proof_reviewed_by' => $lockedProof->reviewed_by,
                ];

                // Balikkan overpayment PAYMENT_CREDIT (jika sebelumnya pernah dikreditkan) via immutable ADJUSTMENT DEBIT
                $adjustmentTx = null;
                $overpaymentTx = WalletTransaction::where('idempotency_key', "payment_credit:proof:{$lockedProof->id}")
                    ->where('status', WalletTransactionStatus::POSTED)
                    ->first();

                if ($overpaymentTx) {
                    $customer = User::findOrFail($lockedOrder->user_id);
                    $adjustmentTx = $this->walletService->postAdjustment(
                        targetUser: $customer,
                        admin: $admin,
                        amount: (string) $overpaymentTx->amount,
                        direction: WalletDirection::DEBIT,
                        reason: "Pembalikan kelebihan bayar koreksi salah approve order {$lockedOrder->order_code}: {$trimmedReason}",
                        idempotencyKey: "adj:correct-approval:proof:{$lockedProof->id}",
                        orderId: $lockedOrder->id
                    );
                }

                // Tandai proof yang keliru menjadi REJECTED & batalkan order
                $lockedProof->update([
                    'status' => PaymentProofStatus::REJECTED,
                    'rejection_reason' => "Koreksi salah approve: {$trimmedReason}",
                ]);

                $lockedOrder->update([
                    'status' => OrderStatus::CANCELLED,
                    'paid_at' => null,
                    'hold_expires_at' => null,
                    'revision_expires_at' => null,
                    'cancel_reason' => "Koreksi salah approve oleh admin #{$admin->id}: {$trimmedReason}",
                ]);

                // Transisi grup sesuai llmfix.md Edge Case #19: WAITING_CREDENTIALS -> OPEN 24 jam
                if ($lockedGroup->status === GroupStatus::WAITING_CREDENTIALS) {
                    $lockedGroup->update([
                        'status' => GroupStatus::OPEN,
                        'full_at' => null,
                        'credential_due_at' => null,
                        'expires_at' => $now->copy()->addHours(24),
                    ]);
                } elseif ($lockedGroup->status === GroupStatus::CLOSING) {
                    $this->groupLifecycleService->evaluateClosingGroup($lockedGroup);
                }

                $freshGroup = $lockedGroup->fresh();
                $freshOrder = $lockedOrder->fresh();

                $this->auditLogger->log(
                    $admin->id,
                    'CORRECT_APPROVAL',
                    'group',
                    (string) $freshGroup->id,
                    $oldValues,
                    [
                        'group_status' => $freshGroup->status->value,
                        'group_expires_at' => $freshGroup->expires_at?->toIso8601ZuluString(),
                        'order_id' => $freshOrder->id,
                        'order_status' => $freshOrder->status->value,
                        'proof_id' => $lockedProof->id,
                        'adjustment_tx_id' => $adjustmentTx?->id,
                    ],
                    $trimmedReason
                );

                return [
                    'message' => $freshGroup->status === GroupStatus::OPEN && $oldValues['group_status'] === GroupStatus::WAITING_CREDENTIALS->value
                        ? 'Koreksi salah approve berhasil. Order dibatalkan dan grup dibuka kembali selama 24 jam.'
                        : 'Koreksi salah approve berhasil. Order dibatalkan dan slot dilepas.',
                    'group' => $freshGroup,
                    'order' => $freshOrder,
                    'adjustment_transaction' => $adjustmentTx,
                ];
            });
        } catch (BusinessException $e) {
            if (in_array($e->getErrorCode(), ['SAME_ADMIN_CORRECTION_FORBIDDEN', 'SELF_APPROVE_FORBIDDEN'], true)) {
                $this->auditLogger->log(
                    $admin->id,
                    $e->getErrorCode() === 'SAME_ADMIN_CORRECTION_FORBIDDEN'
                        ? 'CORRECTION_SAME_ADMIN_BLOCKED'
                        : 'SELF_APPROVE_BLOCKED',
                    'group',
                    (string) $group->id,
                    ['order_id' => $orderId],
                    null,
                    $e->getMessage()
                );
            }

            throw $e;
        }
    }

    /**
     * BL-03: Rekonsiliasi Late Transfer (llmfix.md Edge Case #9).
     * Dilarang menghidupkan order CANCELLED; kreditkan 100% nominal terverifikasi sebagai PAYMENT_CREDIT idempoten.
     */
    public function reconcileLateTransfer(
        Order $order,
        User $admin,
        float $amountReceived,
        string $bankReference,
        string $note
    ): array {
        if ($amountReceived <= 0) {
            throw new BusinessException('Nominal transfer yang direkonsiliasi harus lebih dari 0.', 422, 'INVALID_AMOUNT');
        }

        $refNormalized = preg_replace('/[^a-zA-Z0-9_-]/', '', strtolower(trim($bankReference)));
        if ($refNormalized === '') {
            throw new BusinessException('Referensi mutasi bank tidak valid.', 422, 'INVALID_BANK_REFERENCE');
        }

        try {
            return DB::transaction(function () use ($order, $admin, $amountReceived, $bankReference, $refNormalized, $note) {
                /** @var Order $lockedOrder */
                $lockedOrder = Order::with('group')->where('id', $order->id)->lockForUpdate()->firstOrFail();

                if ((int) $lockedOrder->user_id === (int) $admin->id) {
                    throw new BusinessException(
                        'Admin dilarang merekonsiliasi order miliknya sendiri.',
                        403,
                        'SELF_APPROVE_FORBIDDEN'
                    );
                }

                if ($lockedOrder->status !== OrderStatus::CANCELLED) {
                    throw new BusinessException(
                        'Rekonsiliasi transfer terlambat hanya berlaku untuk order berstatus CANCELLED.',
                        422,
                        'ORDER_NOT_ELIGIBLE_FOR_LATE_TRANSFER'
                    );
                }

                $idempotencyKey = "payment_credit:late_transfer:ref:{$refNormalized}";
                $existing = WalletTransaction::where('idempotency_key', $idempotencyKey)->first();
                if ($existing) {
                    if ((int) $existing->order_id !== (int) $lockedOrder->id) {
                        throw new BusinessException(
                            'Referensi transfer bank ini sudah pernah direkonsiliasi pada order lain.',
                            409,
                            'BANK_REFERENCE_ALREADY_RECONCILED'
                        );
                    }

                    if (bccomp((string) $existing->amount, number_format($amountReceived, 2, '.', ''), 2) !== 0) {
                        throw new BusinessException(
                            'Referensi transfer bank ini sudah digunakan dengan nominal berbeda.',
                            409,
                            'IDEMPOTENCY_PAYLOAD_MISMATCH'
                        );
                    }

                    return [
                        'message' => 'Rekonsiliasi transfer terlambat sudah pernah diproses sebelumnya (idempoten).',
                        'order' => $lockedOrder,
                        'wallet_transaction' => $existing,
                        'idempotent_replay' => true,
                    ];
                }

                $customer = User::findOrFail($lockedOrder->user_id);
                $tx = $this->walletService->postLedgerCredit(
                    user: $customer,
                    amount: $amountReceived,
                    type: WalletTransactionType::PAYMENT_CREDIT,
                    idempotencyKey: $idempotencyKey,
                    orderId: $lockedOrder->id,
                    note: "Rekonsiliasi late transfer order {$lockedOrder->order_code} (Ref: {$bankReference}): {$note}",
                    verifiedBy: $admin->id
                );

                // Pastikan order tetap CANCELLED dan TIDAK pernah dihidupkan kembali
                $this->auditLogger->log(
                    $admin->id,
                    'RECONCILE_LATE_TRANSFER',
                    'order',
                    (string) $lockedOrder->id,
                    ['order_status' => $lockedOrder->status->value],
                    [
                        'order_status' => $lockedOrder->status->value,
                        'wallet_tx_id' => $tx->id,
                        'amount_credited' => $tx->amount,
                        'bank_reference' => $bankReference,
                        'idempotency_key' => $idempotencyKey,
                    ],
                    $note
                );

                return [
                    'message' => 'Transfer terlambat berhasil direkonsiliasi sebagai saldo PAYMENT_CREDIT tanpa menghidupkan order.',
                    'order' => $lockedOrder->fresh(),
                    'wallet_transaction' => $tx,
                    'idempotent_replay' => false,
                ];
            });
        } catch (BusinessException $e) {
            if ($e->getErrorCode() === 'SELF_APPROVE_FORBIDDEN') {
                $this->auditLogger->log(
                    $admin->id,
                    'SELF_APPROVE_BLOCKED',
                    'order',
                    (string) $order->id,
                    null,
                    null,
                    $e->getMessage()
                );
            }

            throw $e;
        }
    }
}