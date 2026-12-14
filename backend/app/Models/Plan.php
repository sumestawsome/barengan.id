<?php

namespace App\Models;

use App\Enums\AccessType;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Plan extends Model
{
    protected $fillable = [
        'product_id',
        'name',
        'duration_days',
        'capacity',
        'price_per_slot',
        'open_duration_hours',
        'access_type',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'duration_days' => 'integer',
            'capacity' => 'integer',
            'price_per_slot' => 'decimal:2',
            'open_duration_hours' => 'integer',
            'access_type' => AccessType::class,
            'is_active' => 'boolean',
        ];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function groups(): HasMany
    {
        return $this->hasMany(Group::class);
    }
}