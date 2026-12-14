<?php

/**
 * [BE-2] Customer Transactions: Groups, Checkout, Orders, Payment Proofs, Wallet & Vault
 * Tambahkan: /groups/*, /checkout, /orders/*, /payment-proofs, /wallet/*, /vault/*
 */

use App\Http\Controllers\Api\Customer\CheckoutController;
use App\Http\Controllers\Api\Customer\OrderController;
use App\Http\Controllers\Api\Customer\PaymentProofController;
use App\Http\Controllers\Api\Customer\VaultController;
use App\Http\Controllers\Api\Customer\WalletController;
use App\Http\Middleware\LazyDeadlineEvaluation;
use Illuminate\Support\Facades\Route;

Route::middleware([LazyDeadlineEvaluation::class])->group(function () {
    // Progres kuota grup (publik untuk non-DRAFT; DRAFT terbatas ke creator/admin via guard sanctum opsional)
    Route::get('/groups/{id}', [OrderController::class, 'showGroup'])->name('groups.show');
});

Route::middleware(['auth:sanctum', LazyDeadlineEvaluation::class])->group(function () {
    // Groups & Checkout
    Route::post('/groups/request', [CheckoutController::class, 'requestGroup'])->name('groups.request');
    Route::post('/checkout', [CheckoutController::class, 'checkout'])->name('checkout.store');

    // Orders
    Route::get('/orders', [OrderController::class, 'index'])->name('orders.index');
    Route::get('/orders/{id}', [OrderController::class, 'show'])->name('orders.show');
    Route::post('/orders/{id}/cancel', [OrderController::class, 'cancel'])->name('orders.cancel');
    Route::post('/orders/{id}/switch-to-wallet', [OrderController::class, 'switchToWallet'])->name('orders.switch-to-wallet');

    // Customer
    Route::post('/orders/{id}/proof', [PaymentProofController::class, 'store'])->name('orders.proof');
    Route::post('/payment-proofs', [PaymentProofController::class, 'store'])->name('payment-proofs.store'); // Kompatibilitas api-contract.md
    Route::get('/wallet', [WalletController::class, 'index'])->name('wallet.index');
    Route::post('/wallet/topup', [WalletController::class, 'topup'])->name('wallet.topup');

    // Credential Vault
    Route::get('/vault/orders/{orderId}', [VaultController::class, 'show'])->name('vault.orders.show');
});
