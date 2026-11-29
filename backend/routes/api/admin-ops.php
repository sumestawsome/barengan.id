<?php

/**
 * [BE-2] Admin Operations: Verifications, Top-Ups, Group Management & Provisioning
 * Tambahkan: /admin/verifications/*, /admin/topups/*, /admin/proofs/{id}/image, /admin/groups/*, /admin/provisioning/*
 */

use App\Http\Controllers\Api\Admin\VerificationController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', 'role:admin'])->group(function () {
    // Verifications & Top-Ups (Sesuai docs/api-contract.md)
    Route::get('/admin/verifications', [VerificationController::class, 'ordersQueue']);
    Route::post('/admin/verifications/{proofId}/approve', [VerificationController::class, 'approveOrder']);
    Route::post('/admin/verifications/{proofId}/reject', [VerificationController::class, 'rejectOrder']);

    Route::get('/admin/topups', [VerificationController::class, 'topupsQueue']);
    Route::post('/admin/topups/{walletTxId}/verify', [VerificationController::class, 'verifyTopup']);

    Route::get('/admin/proofs/{id}/image', [VerificationController::class, 'streamImage']);
});