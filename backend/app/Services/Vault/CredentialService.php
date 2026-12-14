<?php

namespace App\Services\Vault;

use App\Enums\AccessType;
use App\Enums\GroupStatus;
use App\Enums\InviteStatus;
use App\Enums\OrderStatus;
use App\Enums\WalletDirection;
use App\Enums\WalletTransactionStatus;
use App\Enums\WalletTransactionType;
use App\Exceptions\BusinessException;
use App\Models\AuditLog;
use App\Models\Credential;
use App\Models\CredentialAccessLog;
use App\Models\Group;
use App\Models\Order;
use App\Models\User;
use App\Models\WalletTransaction;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;

class CredentialService
{
    /**
     * Simpan atau rotasi kredensial SHARED_LOGIN & assign profile_label ke tiap order.
     */
    public function storeSharedCredential(
        Group $group,
        User $admin,
        string $email,
        string $plainPassword,
        array $orderProfileLabels = [],
        ?string $notes = null,
        ?string $ipAddress = null
    ): Credential {
        return DB::transaction(function () use ($group, $admin, $email, $plainPassword, $orderProfileLabels, $notes, $ipAddress) {
            $now = now()->utc();
            $lockedGroup = Group::whereKey($group->id)->lockForUpdate()->firstOrFail();

            if ($lockedGroup->access_type_snapshot !== AccessType::SHARED_LOGIN) {
                throw new BusinessException('Grup ini bertipe INVITE, tidak menggunakan kredensial login bersama.', 422);
            }

            if (!in_array($lockedGroup->status, [GroupStatus::WAITING_CREDENTIALS, GroupStatus::ACTIVE], true)) {
                throw new BusinessException('Kredensial hanya dapat diisi saat grup WAITING_CREDENTIALS atau ACTIVE.', 422);
            }

            if (
                $lockedGroup->status === GroupStatus::WAITING_CREDENTIALS
                && $lockedGroup->credential_due_at
                && $lockedGroup->credential_due_at->lte($now)
            ) {
                throw new BusinessException(
                    'Batas SLA penyediaan kredensial (48 jam) telah terlewati.',
                    422,
                    'CREDENTIAL_SLA_EXPIRED'
                );
            }

            $existing = Credential::where('group_id', $lockedGroup->id)->lockForUpdate()->first();

            $isRotation = $existing !== null;
            $newVersion = $isRotation ? ($existing->version + 1) : 1;

            // Enkripsi AES-256-CBC wajib di server; JANGAN pernah log $plainPassword
            $encryptedPassword = Crypt::encryptString($plainPassword);

            $credential = Credential::updateOrCreate(
                ['group_id' => $lockedGroup->id],
                [
                    'account_email'      => $email,
                    'encrypted_password' => $encryptedPassword,
                    'notes'              => $notes,
                    'version'            => $newVersion,
                    'updated_by'         => $admin->id,
                ]
            );

            // Simpan profile_label per order (misal: [order_id => 'Profil 1'])
            foreach ($orderProfileLabels as $orderId => $profileLabel) {
                Order::where('id', $orderId)
                    ->where('group_id', $lockedGroup->id)
                    ->whereIn('status', [OrderStatus::PAID, OrderStatus::ACTIVE])
                    ->update(['profile_label' => $profileLabel]);
            }

            AuditLog::create([
                'user_id'     => $admin->id,
                'action'      => $isRotation ? 'ROTATE_CREDENTIAL' : 'STORE_CREDENTIAL',
                'entity_type' => 'group',
                'entity_id'   => (string) $lockedGroup->id,
                'old_values'  => $existing ? ['version' => $existing->version, 'account_email' => $existing->account_email] : null,
                'new_values'  => ['version' => $newVersion, 'account_email' => $email], // Password tidak dicatat
                'reason'      => $isRotation ? 'Rotasi kredensial grup SHARED_LOGIN' : 'Pengisian awal Credential Vault',
                'ip_address'  => $ipAddress,
            ]);

            return $credential;
        });
    }

    /**
     * Perbarui status pengiriman undangan untuk produk bertipe INVITE.
     */
    public function updateInviteStatus(
        Order $order,
        User $admin,
        InviteStatus $status,
        ?string $ipAddress = null
    ): Order {
        return DB::transaction(function () use ($order, $admin, $status, $ipAddress) {
            $now = now()->utc();
            $lockedGroup = Group::whereKey($order->group_id)->lockForUpdate()->firstOrFail();
            $lockedOrder = Order::whereKey($order->id)->lockForUpdate()->firstOrFail();

            if ($lockedGroup->access_type_snapshot !== AccessType::INVITE) {
                throw new BusinessException('Order ini bukan bertipe INVITE.', 422);
            }

            if (!in_array($lockedGroup->status, [GroupStatus::WAITING_CREDENTIALS, GroupStatus::ACTIVE], true)) {
                throw new BusinessException('Status undangan hanya bisa diubah saat grup WAITING_CREDENTIALS atau ACTIVE.', 422);
            }

            if (
                $lockedGroup->status === GroupStatus::WAITING_CREDENTIALS
                && $lockedGroup->credential_due_at
                && $lockedGroup->credential_due_at->lte($now)
            ) {
                throw new BusinessException(
                    'Batas SLA penyediaan kredensial (48 jam) telah terlewati.',
                    422,
                    'CREDENTIAL_SLA_EXPIRED'
                );
            }

            if (!in_array($lockedOrder->status, [OrderStatus::PAID, OrderStatus::ACTIVE], true)) {
                throw new BusinessException('Status undangan hanya bisa diubah untuk order PAID atau ACTIVE.', 422);
            }

            $oldStatus = $lockedOrder->invite_status?->value;

            $lockedOrder->update([
                'invite_status' => $status,
            ]);

            AuditLog::create([
                'user_id'     => $admin->id,
                'action'      => 'UPDATE_INVITE_STATUS',
                'entity_type' => 'order',
                'entity_id'   => (string) $lockedOrder->id,
                'old_values'  => ['invite_status' => $oldStatus],
                'new_values'  => ['invite_status' => $status->value],
                'reason'      => 'Update status undangan email customer',
                'ip_address'  => $ipAddress,
            ]);

            return $lockedOrder;
        });
    }

    /**
     * Aktivasi grup WAITING_CREDENTIALS -> ACTIVE dengan validasi keras kelengkapan akses.
     */
    public function activateGroup(Group $group, User $admin, ?string $ipAddress = null): Group
    {
        return DB::transaction(function () use ($group, $admin, $ipAddress) {
            $now = now()->utc();
            $lockedGroup = Group::whereKey($group->id)->lockForUpdate()->firstOrFail();

            if ($lockedGroup->status !== GroupStatus::WAITING_CREDENTIALS) {
                throw new BusinessException('Hanya grup berstatus WAITING_CREDENTIALS yang dapat diaktivasi.', 422);
            }

            // SEC-02C: Cegah aktivasi setelah credential_due_at terlewati meski scheduler terlambat
            if ($lockedGroup->credential_due_at && $lockedGroup->credential_due_at->lte($now)) {
                throw new BusinessException(
                    'Batas SLA penyediaan kredensial (48 jam) telah terlewati. Grup tidak dapat diaktivasi.',
                    422,
                    'CREDENTIAL_SLA_EXPIRED'
                );
            }

            // Kunci seluruh order PAID pada grup ini agar tidak berbenturan dengan proses refund/pembatalan
            $paidOrdersCount = Order::where('group_id', $lockedGroup->id)
                ->where('status', OrderStatus::PAID)
                ->lockForUpdate()
                ->count();

            if ($paidOrdersCount < $lockedGroup->capacity_snapshot) {
                throw new BusinessException('Jumlah pesanan lunas (PAID) tidak memenuhi kapasitas grup untuk aktivasi.', 422);
            }

            if ($lockedGroup->access_type_snapshot === AccessType::SHARED_LOGIN) {
                $hasCredential = Credential::where('group_id', $lockedGroup->id)->exists();
                if (!$hasCredential) {
                    throw new BusinessException('Kredensial akun SHARED_LOGIN belum diisi!', 422);
                }

                $missingProfiles = $lockedGroup->orders()
                    ->where('status', OrderStatus::PAID)
                    ->where(function ($q) {
                        $q->whereNull('profile_label')->orWhere('profile_label', '');
                    })
                    ->count();

                if ($missingProfiles > 0) {
                    throw new BusinessException('Masih ada order PAID yang belum memiliki profile_label!', 422);
                }
            }

            if ($lockedGroup->access_type_snapshot === AccessType::INVITE) {
                $pendingInvites = $lockedGroup->orders()
                    ->where('status', OrderStatus::PAID)
                    ->where(function ($q) {
                        $q->whereNull('invite_status')
                          ->orWhere('invite_status', '!=', InviteStatus::SENT->value);
                    })
                    ->count();

                if ($pendingInvites > 0) {
                    throw new BusinessException('Masih ada undangan email yang belum dikirim (SENT)!', 422);
                }
            }

            $endsAt = $now->copy()->addDays($lockedGroup->duration_days_snapshot);

            $lockedGroup->update([
                'status'    => GroupStatus::ACTIVE,
                'starts_at' => $now,
                'ends_at'   => $endsAt,
            ]);

            $lockedGroup->orders()
                ->where('status', OrderStatus::PAID)
                ->update(['status' => OrderStatus::ACTIVE]);

            AuditLog::create([
                'user_id'     => $admin->id,
                'action'      => 'ACTIVATE_GROUP',
                'entity_type' => 'group',
                'entity_id'   => (string) $lockedGroup->id,
                'old_values'  => ['status' => GroupStatus::WAITING_CREDENTIALS->value],
                'new_values'  => [
                    'status'    => GroupStatus::ACTIVE->value,
                    'starts_at' => $now->toIso8601ZuluString(),
                    'ends_at'   => $endsAt->toIso8601ZuluString(),
                ],
                'reason'      => 'Aktivasi grup setelah provisioning lengkap',
                'ip_address'  => $ipAddress,
            ]);

            return $lockedGroup->fresh();
        });
    }

    /**
     * Dekripsi kredensial di server khusus untuk pemilik order dengan status ACTIVE.
     */
    public function revealForCustomer(Order $order, User $user, Request $request): array
    {
        if ($order->user_id !== $user->id) {
            throw new BusinessException('Anda tidak memiliki akses ke order ini.', 403);
        }

        $group = $order->group()->with('plan.product')->firstOrFail();

        if ($order->status !== OrderStatus::ACTIVE || $group->status !== GroupStatus::ACTIVE) {
            throw new BusinessException('Akses Vault hanya tersedia jika order dan grup berstatus ACTIVE.', 403);
        }

        $credentialsPayload = null;
        $invitePayload = null;

        if ($group->access_type_snapshot === AccessType::SHARED_LOGIN) {
            $credential = Credential::where('group_id', $group->id)->first();
            if (!$credential) {
                throw new BusinessException('Data kredensial grup belum tersedia.', 422);
            }

            $plainPassword = Crypt::decryptString($credential->encrypted_password);

            CredentialAccessLog::create([
                'credential_id' => $credential->id,
                'user_id'       => $user->id,
                'order_id'      => $order->id,
                'ip_address'    => $request->ip(),
                'user_agent'    => substr((string) $request->userAgent(), 0, 255),
                'accessed_at'   => now()->utc(),
            ]);

            $credentialsPayload = [
                'account_email' => $credential->account_email,
                'password'      => $plainPassword,
                'profile_label' => $order->profile_label,
                'notes'         => $credential->notes,
            ];
        } else {
            $invitePayload = [
                'invite_email'  => $order->invite_email,
                'invite_status' => $order->invite_status?->value,
                'usage_guide'   => $group->plan?->product?->usage_guide,
            ];
        }

        return [
            'order_id'     => $order->id,
            'access_type'  => $group->access_type_snapshot->value,
            'group_status' => $group->status->value,
            'starts_at'    => $group->starts_at?->utc()->toIso8601ZuluString(),
            'ends_at'      => $group->ends_at?->utc()->toIso8601ZuluString(),
            'credentials'  => $credentialsPayload,
            'invite_info'  => $invitePayload,
        ];
    }

    /**
     * Pembatalan grup darurat oleh admin + Auto-Refund idempoten 100% ke saldo wallet.
     */
    public function cancelGroup(Group $group, User $admin, string $reason, ?string $ipAddress = null): Group
    {
        return DB::transaction(function () use ($group, $admin, $reason, $ipAddress) {
            $lockedGroup = Group::whereKey($group->id)->lockForUpdate()->firstOrFail();

            if (in_array($lockedGroup->status, [GroupStatus::COMPLETED, GroupStatus::EXPIRED, GroupStatus::CANCELLED], true)) {
                throw new BusinessException('Grup sudah berada pada status final.', 422);
            }

            $oldStatus = $lockedGroup->status->value;

            $lockedGroup->update([
                'status'        => GroupStatus::CANCELLED,
                'cancel_reason' => $reason,
            ]);

            $refundableOrders = Order::where('group_id', $lockedGroup->id)
                ->whereIn('status', [OrderStatus::PAID, OrderStatus::ACTIVE])
                ->lockForUpdate()
                ->get();

            foreach ($refundableOrders as $order) {
                $idempotencyKey = "refund:order:{$order->id}";

                if (!WalletTransaction::where('idempotency_key', $idempotencyKey)->exists()) {
                    $owner = User::whereKey($order->user_id)->lockForUpdate()->firstOrFail();
                    $newBalance = bcadd((string) $owner->balance, (string) $order->price_snapshot, 2);

                    $owner->update(['balance' => $newBalance]);

                    WalletTransaction::create([
                        'user_id'         => $owner->id,
                        'order_id'        => $order->id,
                        'type'            => WalletTransactionType::REFUND,
                        'direction'       => WalletDirection::CREDIT,
                        'status'          => WalletTransactionStatus::POSTED,
                        'amount'          => $order->price_snapshot,
                        'balance_after'   => $newBalance,
                        'idempotency_key' => $idempotencyKey,
                        'note'            => "Auto-refund pembatalan grup {$lockedGroup->code}: {$reason}",
                        'verified_by'     => $admin->id,
                        'verified_at'     => now()->utc(),
                    ]);
                }

                $order->update([
                    'status'        => OrderStatus::REFUNDED,
                    'cancel_reason' => $reason,
                ]);
            }

            // Batalkan order yang belum lunas agar active_slot_key terlepas
            Order::where('group_id', $lockedGroup->id)
                ->whereIn('status', [
                    OrderStatus::AWAITING_PAYMENT,
                    OrderStatus::PENDING_VERIFICATION,
                    OrderStatus::REVISION_REQUIRED,
                ])
                ->update([
                    'status'        => OrderStatus::CANCELLED,
                    'cancel_reason' => $reason,
                ]);

            AuditLog::create([
                'user_id'     => $admin->id,
                'action'      => 'CANCEL_GROUP',
                'entity_type' => 'group',
                'entity_id'   => (string) $lockedGroup->id,
                'old_values'  => ['status' => $oldStatus],
                'new_values'  => ['status' => GroupStatus::CANCELLED->value],
                'reason'      => $reason,
                'ip_address'  => $ipAddress,
            ]);

            return $lockedGroup->fresh();
        });
    }
}