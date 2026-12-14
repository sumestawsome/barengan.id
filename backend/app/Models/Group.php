<?php

namespace App\Models;

use App\Enums\AccessType;
use App\Enums\GroupStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Group extends Model
{
    protected $fillable = [
        'code',
        'plan_id',
        'creator_user_id',
        'status',
        'price_snapshot',
        'capacity_snapshot',
        'duration_days_snapshot',
        'access_type_snapshot',
        'opened_at',
        'expires_at',
        'grace_ends_at',
        'full_at',
        'credential_due_at',
        'starts_at',
        'ends_at',
        'cancel_reason',
    ];

    protected function casts(): array
    {
        return [
            'status' => GroupStatus::class,
            'access_type_snapshot' => AccessType::class,
            'price_snapshot' => 'decimal:2',
            'capacity_snapshot' => 'integer',
            'duration_days_snapshot' => 'integer',
            'opened_at' => 'datetime',
            'expires_at' => 'datetime',
            'grace_ends_at' => 'datetime',
            'full_at' => 'datetime',
            'credential_due_at' => 'datetime',
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
        ];
    }

    public function plan(): BelongsTo
    {
        return $this->belongsTo(Plan::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'creator_user_id');
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    public function credential(): HasOne
    {
        return $this->hasOne(Credential::class);
    }

    public function complaints(): HasMany
    {
        return $this->hasMany(Complaint::class);
    }
}