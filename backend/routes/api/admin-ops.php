<?php

/**
 * [BE-2] Admin Operations: Verifications, Top-Ups, Group Management & Provisioning
 * Tambahkan: /admin/verifications/*, /admin/topups/*, /admin/proofs/{id}/image, /admin/groups/*, /admin/provisioning/*
 */

use App\Http\Controllers\Api\Admin\VerificationController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', 'role:admin'])->group(function () {
    // Verifications & Top-Ups (BE2-03)
    Route::get('/admin/verifications/orders', [VerificationController::class, 'ordersQueue']);
    Route::get('/admin/verifications/topups', [VerificationController::class, 'topupsQueue']);
    Route::get('/admin/proofs/{id}/image', [VerificationController::class, 'streamImage']);
    Route::post('/admin/verifications/orders/{proofId}', [VerificationController::class, 'verifyOrder']);
    Route::post('/admin/verifications/topups/{txId}', [VerificationController::class, 'verifyTopup']);
});
