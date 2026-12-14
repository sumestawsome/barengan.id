<?php

namespace App\Services\Wallet;

use App\Contracts\AuditLogger;
use App\Enums\PaymentProofStatus;
use App\Enums\WalletDirection;
use App\Enums\WalletTransactionStatus;
use App\Enums\WalletTransactionType;
use App\Exceptions\BusinessException;
use App\Models\PaymentProof;
use App\Models\User;
use App\Models\WalletTransaction;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class WalletService
{
    public function __construct(
        protected AuditLogger $auditLogger
    ) {}

    /**
     * Ajukan top-up saldo dompet + simpan bukti transfer privat (SHA-256).
     */
    public function requestTopup(User $user, float $amount, UploadedFile $file): array
    {
        return DB::transaction(function () use ($user, $amount, $file) {
            $path = $file->store('payment-proofs', 'private');
            $hash = hash_file('sha256', Storage::disk('private')->path($path));
            $isDuplicate = PaymentProof::where('file_hash', $hash)->exists();

            $walletTx = WalletTransaction::create([
                'user_id' => $user->id,
                'order_id' => null,
                'type' => WalletTransactionType::TOPUP,
                'direction' => WalletDirection::CREDIT,
                'status' => WalletTransactionStatus::PENDING,
                'amount' => $amount,
                'balance_after' => 0.00,
                'idempotency_key' => 'topup:tx:' . Str::uuid(),
                'note' => 'Pengajuan top-up saldo via transfer bank',
            ]);

            $proof = PaymentProof::create([
                'order_id' => null,
                'wallet_transaction_id' => $walletTx->id,
                'user_id' => $user->id,
                'file_path' => $path,
                'file_hash' => $hash,
                'is_duplicate_hash' => $isDuplicate,
                'amount_declared' => $amount,
                'status' => PaymentProofStatus::PENDING,
            ]);

            return [
                'wallet_transaction' => $walletTx,
                'payment_proof' => $proof,
            ];
        });
    }

    /**
     * Kredit saldo atomik dan idempoten (REFUND, PAYMENT_CREDIT, ADJUSTMENT).
     */
    public function postLedgerCredit(
        User $user,
        float $amount,
        WalletTransactionType $type,
        string $idempotencyKey,
        ?int $orderId,
        string $note
    ): WalletTransaction {
        return DB::transaction(function () use ($user, $amount, $type, $idempotencyKey, $orderId, $note) {
            $existing = WalletTransaction::where('idempotency_key', $idempotencyKey)->first();
            if ($existing) {
                return $existing;
            }

            /** @var User $lockedUser */
            $lockedUser = User::where('id', $user->id)->lockForUpdate()->firstOrFail();

            $newBalance = round((float) $lockedUser->balance + $amount, 2);
            $lockedUser->balance = $newBalance;
            $lockedUser->save();

            return WalletTransaction::create([
                'user_id' => $lockedUser->id,
                'order_id' => $orderId,
                'type' => $type,
                'direction' => WalletDirection::CREDIT,
                'status' => WalletTransactionStatus::POSTED,
                'amount' => $amount,
                'balance_after' => $newBalance,
                'idempotency_key' => $idempotencyKey,
                'note' => $note,
            ]);
        });
    }

    /**
     * Debit saldo untuk pembayaran checkout/order secara atomik.
     */
    public function debitForCheckout(User $user, float $amount, int $orderId): WalletTransaction
    {
        return DB::transaction(function () use ($user, $amount, $orderId) {
            $idempotencyKey = "debit:order:{$orderId}";

            $existing = WalletTransaction::where('idempotency_key', $idempotencyKey)->first();
            if ($existing) {
                return $existing;
            }

            /** @var User $lockedUser */
            $lockedUser = User::where('id', $user->id)->lockForUpdate()->firstOrFail();

            if ((float) $lockedUser->balance < $amount) {
                throw new BusinessException('Saldo dompet tidak mencukupi untuk menyelesaikan pesanan.', 422, 'INSUFFICIENT_BALANCE');
            }

            $newBalance = round((float) $lockedUser->balance - $amount, 2);
            $lockedUser->balance = $newBalance;
            $lockedUser->save();

            return WalletTransaction::create([
                'user_id' => $lockedUser->id,
                'order_id' => $orderId,
                'type' => WalletTransactionType::CHECKOUT_DEBIT,
                'direction' => WalletDirection::DEBIT,
                'status' => WalletTransactionStatus::POSTED,
                'amount' => $amount,
                'balance_after' => $newBalance,
                'idempotency_key' => $idempotencyKey,
                'note' => "Pembayaran order #{$orderId} menggunakan saldo dompet",
            ]);
        });
    }

    /**
     * Verifikasi pengajuan top-up (Hanya berlaku jika status masih PENDING).
     */
    public function verifyTopup(
        WalletTransaction $tx,
        User $admin,
        bool $approve,
        ?string $reason = null,
        ?float $amountReceived = null
    ): WalletTransaction {
        try {
            return DB::transaction(function () use ($tx, $admin, $approve, $reason, $amountReceived) {
                /** @var WalletTransaction $lockedTx */
                $lockedTx = WalletTransaction::where('id', $tx->id)->lockForUpdate()->firstOrFail();

                if ($lockedTx->user_id === $admin->id) {
                    throw new BusinessException('Admin dilarang memverifikasi top-up miliknya sendiri.', 403, 'SELF_APPROVE_FORBIDDEN');
                }

                if ($lockedTx->status !== WalletTransactionStatus::PENDING) {
                    throw new BusinessException('Mutasi dompet sudah diproses (final) dan tidak dapat diubah lagi.', 422);
                }

                $proof = PaymentProof::where('wallet_transaction_id', $lockedTx->id)->lockForUpdate()->first();
                $oldValues = $lockedTx->toArray();

                if ($approve) {
                    $creditedAmount = ($amountReceived !== null && $amountReceived > 0)
                        ? $amountReceived
                        : (float) $lockedTx->amount;

                    /** @var User $lockedUser */
                    $lockedUser = User::where('id', $lockedTx->user_id)->lockForUpdate()->firstOrFail();
                    $newBalance = round((float) $lockedUser->balance + $creditedAmount, 2);

                    $lockedUser->balance = $newBalance;
                    $lockedUser->save();

                    $lockedTx->update([
                        'amount' => $creditedAmount,
                        'status' => WalletTransactionStatus::POSTED,
                        'balance_after' => $newBalance,
                        'verified_by' => $admin->id,
                        'verified_at' => now('UTC'),
                    ]);

                    if ($proof) {
                        $proof->update([
                            'status' => PaymentProofStatus::APPROVED,
                            'amount_received' => $creditedAmount,
                            'reviewed_by' => $admin->id,
                            'reviewed_at' => now('UTC'),
                        ]);
                    }

                    $this->auditLogger->log(
                        $admin->id,
                        'APPROVE_TOPUP',
                        'wallet',
                        (string) $lockedTx->id,
                        $oldValues,
                        $lockedTx->fresh()->toArray(),
                        'Top-up saldo disetujui.'
                    );
                } else {
                    $lockedTx->update([
                        'status' => WalletTransactionStatus::REJECTED,
                        'note' => $reason ? "Ditolak: {$reason}" : $lockedTx->note,
                        'verified_by' => $admin->id,
                        'verified_at' => now('UTC'),
                    ]);

                    if ($proof) {
                        $proof->update([
                            'status' => PaymentProofStatus::REJECTED,
                            'amount_received' => $amountReceived,
                            'rejection_reason' => $reason ?? 'Bukti top-up tidak valid.',
                            'reviewed_by' => $admin->id,
                            'reviewed_at' => now('UTC'),
                        ]);
                    }

                    $this->auditLogger->log(
                        $admin->id,
                        'REJECT_TOPUP',
                        'wallet',
                        (string) $lockedTx->id,
                        $oldValues,
                        $lockedTx->fresh()->toArray(),
                        $reason ?? 'Top-up ditolak oleh admin.'
                    );
                }

                return $lockedTx->fresh();
            });
        } catch (BusinessException $e) {
            if ($e->getErrorCode() === 'SELF_APPROVE_FORBIDDEN') {
                // SEC-03: Catat audit log di luar transaksi agar tetap persisten setelah rollback 403
                $this->auditLogger->log(
                    $admin->id,
                    'SELF_APPROVE_BLOCKED',
                    'wallet',
                    (string) $tx->id,
                    null,
                    null,
                    'Admin mencoba memverifikasi top-up miliknya sendiri.'
                );
            }

            throw $e;
        }
    }
}