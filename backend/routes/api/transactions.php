<?php

/**
 * [BE-2] Customer Transactions: Groups, Checkout, Orders, Payment Proofs, Wallet & Vault
 * Tambahkan: /groups/*, /checkout, /orders/*, /payment-proofs, /wallet/*, /vault/*
 */

use App\Http\Controllers\Api\Customer\CheckoutController;
use App\Http\Controllers\Api\Customer\OrderController;
use App\Http\Controllers\Api\Customer\PaymentProofController; 
use App\Http\Controllers\Api\Customer\WalletController; 
use App\Http\Controllers\Api\Customer\VaultController;      
use Illuminate\Support\Facades\Route;

Route::middleware('auth:sanctum')->group(function () {
    // Groups & Checkout
    Route::post('/groups/request', [CheckoutController::class, 'requestGroup']);
    Route::post('/checkout', [CheckoutController::class, 'checkout']);

    // Orders
    Route::get('/orders', [OrderController::class, 'index']);
    Route::get('/orders/{id}', [OrderController::class, 'show']);
    Route::post('/orders/{id}/cancel', [OrderController::class, 'cancel']);
    Route::post('/orders/{id}/switch-to-wallet', [OrderController::class, 'switchToWallet']);

    // Customer
    Route::post('/orders/{id}/proof', [PaymentProofController::class, 'store']);
    Route::post('/payment-proofs', [PaymentProofController::class, 'store']); // Kompatibilitas api-contract.md
    Route::get('/wallet', [WalletController::class, 'index']);
    Route::post('/wallet/topup', [WalletController::class, 'topup']);

    // Credential Vault
    Route::get('/vault/orders/{orderId}', [VaultController::class, 'show']);
});
