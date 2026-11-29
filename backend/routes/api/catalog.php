<?php

use App\Http\Controllers\Api\Public\CatalogController;
use Illuminate\Support\Facades\Route;

Route::prefix('public')->group(function () {
    Route::get('/categories', [CatalogController::class, 'categories']);
    Route::get('/products', [CatalogController::class, 'products']);
    Route::get('/products/{slug}', [CatalogController::class, 'show']);
    Route::get('/faqs', [CatalogController::class, 'faqs']);
    Route::get('/catalog/availability', [CatalogController::class, 'availability']);
});