<?php

use App\Http\Controllers\Api\Admin\AuditLogController;
use App\Http\Controllers\Api\Admin\CategoryController;
use App\Http\Controllers\Api\Admin\DashboardController;
use App\Http\Controllers\Api\Admin\FaqController;
use App\Http\Controllers\Api\Admin\PlanController;
use App\Http\Controllers\Api\Admin\ProductController;
use App\Http\Controllers\Api\ComplaintController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', 'role:customer'])->group(function () {
    Route::get('/complaints', [ComplaintController::class, 'index']);
    Route::post('/complaints', [ComplaintController::class, 'store']);
});

Route::middleware(['auth:sanctum', 'role:admin'])
    ->prefix('admin')
    ->group(function () {
        Route::get('/dashboard', [DashboardController::class, 'summary']);

        Route::apiResource('categories', CategoryController::class);

        Route::apiResource('products', ProductController::class);
        Route::post('/products/{product}', [ProductController::class, 'update']);

        Route::apiResource('plans', PlanController::class);
        Route::apiResource('faqs', FaqController::class);

        Route::get('/complaints', [ComplaintController::class, 'adminIndex']);
        Route::match(['put', 'patch'], '/complaints/{complaint}', [ComplaintController::class, 'replyAndResolve']);

        Route::get('/audit-logs', [AuditLogController::class, 'index']);
    });