<?php

namespace App\Providers;

use App\Contracts\SlotCounter;
use App\Services\Group\DatabaseSlotCounter;
use Illuminate\Support\ServiceProvider;

class TransactionServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(SlotCounter::class, DatabaseSlotCounter::class);
    }

    public function boot(): void
    {
        //
    }
}