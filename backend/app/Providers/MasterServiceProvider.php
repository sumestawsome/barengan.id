<?php

namespace App\Providers;

use App\Contracts\AuditLogger;
use App\Services\Audit\DatabaseAuditLogger;
use Illuminate\Support\ServiceProvider;

class MasterServiceProvider extends ServiceProvider
{
    /**
     * Register BE-1 master & audit services.
     */
    public function register(): void
    {
        $this->app->bind(AuditLogger::class, DatabaseAuditLogger::class);
    }

    /**
     * Bootstrap services.
     */
    public function boot(): void
    {
        //
    }
}
