<?php

namespace App\Http\Controllers\Api\Ai;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Services\Ai\ProductDraftService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Throwable;

class ProductDraftController extends Controller
{
    public function __construct(
        private ProductDraftService $productDraftService
    ) {}

    public function generate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'prompt' => ['required', 'string', 'min:5', 'max:1000'],
            'category_name' => ['nullable', 'string', 'max:100'],
            'category_id' => ['nullable', 'integer'],
        ]);

        $categoryName = $validated['category_name'] ?? null;
        if (($categoryName === null || trim($categoryName) === '') && ! empty($validated['category_id'])) {
            $categoryName = Category::query()
                ->whereKey((int) $validated['category_id'])
                ->value('name');
        }

        try {
            $draft = $this->productDraftService->generateDraft(
                $validated['prompt'],
                $categoryName !== null ? (string) $categoryName : null
            );

            return ApiResponse::success(
                $draft,
                'Draft produk & SEO berhasil dibuat oleh AI'
            );
        } catch (Throwable $e) {
            Log::warning('AI product draft generation failed.', [
                'user_id' => $request->user()?->id,
                'error' => $e->getMessage(),
            ]);

            return ApiResponse::error(
                'Gagal membuat draft produk dengan AI: '.$e->getMessage(),
                502
            );
        }
    }
}
