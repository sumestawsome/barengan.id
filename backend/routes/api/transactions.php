<?php

/**
 * [BE-2] Customer Transactions: Groups, Checkout, Orders, Payment Proofs, Wallet & Vault
 * Tambahkan: /groups/*, /checkout, /orders/*, /payment-proofs, /wallet/*, /vault/*
 */

use App\Http\Controllers\Api\Customer\CheckoutController;
use App\Http\Controllers\Api\Customer\OrderController;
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
});
