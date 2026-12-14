<?php

/**
 * [BE-2] Admin Operations: Verifications, Top-Ups, Group Management & Provisioning
 * Tambahkan: /admin/verifications/*, /admin/topups/*, /admin/proofs/{id}/image, /admin/groups/*, /admin/provisioning/*
 */

use App\Http\Controllers\Api\Admin\GroupController;
use App\Http\Controllers\Api\Admin\ProvisioningController;
use App\Http\Controllers\Api\Admin\VerificationController;
use App\Http\Middleware\LazyDeadlineEvaluation;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', 'role:admin', LazyDeadlineEvaluation::class])->group(function () {
    // Verifications & Top-Ups (Sesuai docs/api-contract.md)
    Route::get('/admin/verifications', [VerificationController::class, 'ordersQueue']);
    Route::post('/admin/verifications/{proofId}/approve', [VerificationController::class, 'approveOrder']);
    Route::post('/admin/verifications/{proofId}/reject', [VerificationController::class, 'rejectOrder']);

    Route::get('/admin/topups', [VerificationController::class, 'topupsQueue']);
    Route::post('/admin/topups/{walletTxId}/verify', [VerificationController::class, 'verifyTopup']);
    Route::post('/admin/orders/{orderId}/reconcile-late-transfer', [VerificationController::class, 'reconcileLateTransfer']);
    Route::post('/admin/wallets/{userId}/adjustments', [VerificationController::class, 'postWalletAdjustment']);

    // Group Management
    Route::get('/admin/groups', [GroupController::class, 'index']);
    Route::post('/admin/groups', [GroupController::class, 'store']);
    Route::get('/admin/groups/{id}', [GroupController::class, 'show']);
    Route::post('/admin/groups/{id}/cancel', [GroupController::class, 'cancel']);
    Route::post('/admin/groups/{id}/correct-approval', [GroupController::class, 'correctApproval']);

    // Provisioning & Activation (Sesuai docs/api-contract.md)
    Route::post('/admin/provisioning/{groupId}/credentials', [ProvisioningController::class, 'storeCredentials']);
    Route::patch('/admin/provisioning/orders/{orderId}/invite', [ProvisioningController::class, 'updateInvite']);
    Route::post('/admin/provisioning/{groupId}/activate', [ProvisioningController::class, 'activate']);

    // Alias kompatibilitas task sheet BE2-04
    Route::post('/admin/groups/{groupId}/credentials', [ProvisioningController::class, 'storeCredentials']);
    Route::post('/admin/groups/{groupId}/activate', [ProvisioningController::class, 'activate']);

    Route::get('/admin/proofs/{id}/image', [VerificationController::class, 'streamImage']);
});
