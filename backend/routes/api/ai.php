<?php

/**
 * [LEADER] 2 Modul AI Routes (/api/v1/ai/* & /api/v1/admin/ai/*)
 * Tambahkan: POST /ai/chat dan POST /admin/ai/product-draft
 */

use App\Http\Controllers\Api\Ai\ChatController;
use Illuminate\Support\Facades\Route;

Route::post('/ai/chat', [ChatController::class, 'chat'])
    ->middleware('throttle:20,1');
