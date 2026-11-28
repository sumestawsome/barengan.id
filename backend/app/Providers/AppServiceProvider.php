<?php

namespace App\Providers;

use App\Contracts\AiClient;
use App\Contracts\AuditLogger;
use App\Contracts\SlotCounter;
use App\Services\Audit\DatabaseAuditLogger;
use App\Services\Stubs\StubAiClient;
use App\Services\Stubs\StubSlotCounter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // Stub bindings Fase 0 (akan dioverride / diganti oleh BE-1, BE-2, dan LEADER)
        $this->app->bind(AuditLogger::class, DatabaseAuditLogger::class);
        $this->app->bind(SlotCounter::class, StubSlotCounter::class);
        $this->app->bind(AiClient::class, StubAiClient::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        //
    }
}