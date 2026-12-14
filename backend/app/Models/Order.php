<?php

namespace App\Models;

use App\Enums\InviteStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Order extends Model
{
    protected $fillable = [
        'order_code',
        'group_id',
        'user_id',
        'status',
        'payment_method',
        'price_snapshot',
        'idempotency_key',
        'hold_expires_at',
        'revision_expires_at',
        'rejection_count',
        'invite_email',
        'invite_status',
        'profile_label',
        'terms_accepted_at',
        'paid_at',
        'cancel_reason',
    ];

    protected function casts(): array
    {
        return [
            'status' => OrderStatus::class,
            'payment_method' => PaymentMethod::class,
            'invite_status' => InviteStatus::class,
            'price_snapshot' => 'decimal:2',
            'rejection_count' => 'integer',
            'hold_expires_at' => 'datetime',
            'revision_expires_at' => 'datetime',
            'terms_accepted_at' => 'datetime',
            'paid_at' => 'datetime',
        ];
    }

    public function group(): BelongsTo
    {
        return $this->belongsTo(Group::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function paymentProofs(): HasMany
    {
        return $this->hasMany(PaymentProof::class);
    }

    public function walletTransactions(): HasMany
    {
        return $this->hasMany(WalletTransaction::class);
    }

    public function credentialAccessLogs(): HasMany
    {
        return $this->hasMany(CredentialAccessLog::class);
    }

    public function complaints(): HasMany
    {
        return $this->hasMany(Complaint::class);
    }
}