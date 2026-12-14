<?php

namespace App\Http\Controllers\Api\Public;

use App\Http\Controllers\Controller;
use App\Http\Resources\CategoryResource;
use App\Http\Resources\FaqResource;
use App\Http\Resources\ProductResource;
use App\Services\Catalog\CatalogService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CatalogController extends Controller
{
    public function __construct(
        private CatalogService $catalogService
    ) {}

    public function categories(): JsonResponse
    {
        $categories = $this->catalogService->getCategories();

        return ApiResponse::success(
            CategoryResource::collection($categories),
            'Daftar kategori berhasil diambil.'
        );
    }

    public function products(Request $request): JsonResponse
    {
        $products = $this->catalogService->getPublishedProducts(
            $request->only(['category', 'search', 'access_type'])
        );

        return ApiResponse::success(
            ProductResource::collection($products->items()),
            'Daftar produk berhasil diambil.',
            200,
            [
                'current_page' => $products->currentPage(),
                'last_page' => $products->lastPage(),
                'per_page' => $products->perPage(),
                'total' => $products->total(),
            ]
        );
    }

    public function show(string $slug): JsonResponse
    {
        $product = $this->catalogService->getPublishedProductBySlug($slug);

        return ApiResponse::success(
            new ProductResource($product),
            'Detail produk berhasil diambil.'
        );
    }

    public function faqs(Request $request): JsonResponse
    {
        $faqs = $this->catalogService->getFaqs($request->query('product'));

        return ApiResponse::success(
            FaqResource::collection($faqs),
            'Daftar FAQ berhasil diambil.'
        );
    }

    public function availability(): JsonResponse
    {
        $summary = $this->catalogService->getPublicSummaryWithSlots();

        return ApiResponse::success(
            $summary,
            'Data ketersediaan katalog berhasil diambil.'
        );
    }
}