<?php

use App\Support\ApiResponse;
use Illuminate\Support\Facades\Route;

/**
 * [SHARED-LOCKED] File integrator rute API v1 Barengan.id.
 * BE-1, BE-2, dan LEADER hanya mengedit file route domain di routes/api/*.php.
 */
Route::prefix('v1')->group(function () {
    Route::get('/health', fn () => ApiResponse::success(['app' => 'Barengan.id API'], 'OK'));

    require __DIR__.'/api/auth.php';         // [BE-1]
    require __DIR__.'/api/catalog.php';      // [BE-1]
    require __DIR__.'/api/admin-master.php'; // [BE-1]

    require __DIR__.'/api/transactions.php'; // [BE-2]
    require __DIR__.'/api/admin-ops.php';    // [BE-2]

    require __DIR__.'/api/ai.php';           // [LEADER]
});
