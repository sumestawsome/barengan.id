<?php

namespace App\Http\Controllers\Api\Admin;

use App\Contracts\AuditLogger;
use App\Enums\GroupStatus;
use App\Enums\ProductStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class ProductController extends Controller
{
    public function __construct(
        private AuditLogger $auditLogger
    ) {}

    public function index(Request $request): JsonResponse
    {
        $query = Product::query()
            ->with(['category', 'plans'])
            ->latest();

        if ($request->filled('status') && strtoupper((string) $request->query('status')) !== 'ALL') {
            $query->where('publish_status', strtoupper((string) $request->query('status')));
        }

        if ($request->filled('category_id')) {
            $query->where('category_id', (int) $request->query('category_id'));
        }

        if ($request->filled('search')) {
            $search = trim((string) $request->query('search'));
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('slug', 'like', "%{$search}%");
            });
        }

        $products = $query->paginate(15);

        return ApiResponse::success(
            ProductResource::collection($products->items()),
            'Daftar produk admin berhasil diambil.',
            200,
            [
                'current_page' => $products->currentPage(),
                'last_page' => $products->lastPage(),
                'per_page' => $products->perPage(),
                'total' => $products->total(),
            ]
        );
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'category_id' => ['required', 'integer', 'exists:categories,id'],
            'name' => ['required', 'string', 'max:150'],
            'slug' => ['nullable', 'string', 'max:170', 'unique:products,slug'],
            'thumbnail' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'short_description' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'usage_guide' => ['nullable', 'string'],
            'publish_status' => ['nullable', Rule::in([ProductStatus::DRAFT->value, ProductStatus::PUBLISHED->value])],
            'meta_title' => ['nullable', 'string', 'max:160'],
            'meta_description' => ['nullable', 'string', 'max:300'],
        ]);

        $slug = ! empty($validated['slug'])
            ? Str::slug($validated['slug'])
            : Str::slug($validated['name']);

        if (Product::withTrashed()->where('slug', $slug)->exists()) {
            $slug .= '-' . Str::lower(Str::random(4));
        }

        $thumbnailPath = null;
        if ($request->hasFile('thumbnail')) {
            $thumbnailPath = $request->file('thumbnail')->store('products', 'public');
        }

        $publishStatus = $validated['publish_status'] ?? ProductStatus::DRAFT->value;

        $product = Product::create([
            'category_id' => $validated['category_id'],
            'name' => $validated['name'],
            'slug' => $slug,
            'thumbnail_path' => $thumbnailPath,
            'short_description' => $validated['short_description'] ?? '',
            'description' => $validated['description'] ?? '',
            'usage_guide' => $validated['usage_guide'] ?? '',
            'publish_status' => $publishStatus,
            'meta_title' => $validated['meta_title'] ?? null,
            'meta_description' => $validated['meta_description'] ?? null,
            'reviewed_by' => $publishStatus === ProductStatus::PUBLISHED->value
                ? $request->user()?->id
                : null,
        ]);

        $this->auditLogger->log(
            $request->user()?->id,
            'PRODUCT_CREATED',
            'Product',
            $product->id,
            null,
            $product->toArray()
        );

        return ApiResponse::success(
            new ProductResource($product->load(['category', 'plans', 'faqs'])),
            'Produk berhasil dibuat.',
            201
        );
    }

    public function show(Product $product): JsonResponse
    {
        return ApiResponse::success(
            new ProductResource($product->load(['category', 'plans', 'faqs'])),
            'Detail produk berhasil diambil.'
        );
    }

    public function update(Request $request, Product $product): JsonResponse
    {
        $validated = $request->validate([
            'category_id' => ['sometimes', 'required', 'integer', 'exists:categories,id'],
            'name' => ['sometimes', 'required', 'string', 'max:150'],
            'slug' => [
                'nullable',
                'string',
                'max:170',
                Rule::unique('products', 'slug')->ignore($product->id),
            ],
            'thumbnail' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'short_description' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'usage_guide' => ['nullable', 'string'],
            'publish_status' => ['nullable', Rule::in([ProductStatus::DRAFT->value, ProductStatus::PUBLISHED->value])],
            'meta_title' => ['nullable', 'string', 'max:160'],
            'meta_description' => ['nullable', 'string', 'max:300'],
        ]);

        $oldValues = $product->toArray();

        $thumbnailPath = $product->thumbnail_path;
        if ($request->hasFile('thumbnail')) {
            if (! empty($thumbnailPath) && ! str_starts_with($thumbnailPath, 'http')) {
                Storage::disk('public')->delete($thumbnailPath);
            }
            $thumbnailPath = $request->file('thumbnail')->store('products', 'public');
        }

        $slug = array_key_exists('slug', $validated) && ! empty($validated['slug'])
            ? Str::slug($validated['slug'])
            : $product->slug;

        $newStatus = $validated['publish_status'] ?? ($product->publish_status?->value ?? ProductStatus::DRAFT->value);
        $reviewedBy = $product->reviewed_by;
        if ($newStatus === ProductStatus::PUBLISHED->value) {
            $reviewedBy = $request->user()?->id;
        }

        $product->update([
            'category_id' => $validated['category_id'] ?? $product->category_id,
            'name' => $validated['name'] ?? $product->name,
            'slug' => $slug,
            'thumbnail_path' => $thumbnailPath,
            'short_description' => array_key_exists('short_description', $validated)
                ? ($validated['short_description'] ?? '')
                : ($product->short_description ?? ''),
            'description' => array_key_exists('description', $validated)
                ? ($validated['description'] ?? '')
                : ($product->description ?? ''),
            'usage_guide' => array_key_exists('usage_guide', $validated)
                ? ($validated['usage_guide'] ?? '')
                : ($product->usage_guide ?? ''),
            'publish_status' => $newStatus,
            'meta_title' => array_key_exists('meta_title', $validated) ? $validated['meta_title'] : $product->meta_title,
            'meta_description' => array_key_exists('meta_description', $validated) ? $validated['meta_description'] : $product->meta_description,
            'reviewed_by' => $reviewedBy,
        ]);

        $freshProduct = $product->fresh();
        $action = ($oldValues['publish_status'] ?? null) !== ProductStatus::PUBLISHED->value
            && $newStatus === ProductStatus::PUBLISHED->value
            ? 'PRODUCT_PUBLISHED'
            : 'PRODUCT_UPDATED';

        $this->auditLogger->log(
            $request->user()?->id,
            $action,
            'Product',
            $product->id,
            $oldValues,
            $freshProduct->toArray()
        );

        return ApiResponse::success(
            new ProductResource($freshProduct->load(['category', 'plans', 'faqs'])),
            'Produk berhasil diperbarui.'
        );
    }

    public function destroy(Request $request, Product $product): JsonResponse
    {
        $hasRunningGroups = $product->plans()
            ->whereHas('groups', function ($query) {
                $query->whereIn('status', [
                    GroupStatus::OPEN->value,
                    GroupStatus::CLOSING->value,
                    GroupStatus::WAITING_CREDENTIALS->value,
                    GroupStatus::ACTIVE->value,
                ]);
            })
            ->exists();

        if ($hasRunningGroups) {
            return ApiResponse::error(
                'Produk tidak dapat dihapus karena masih memiliki grup OPEN atau ACTIVE. Nonaktifkan plan terkait saja.',
                422,
                ['code' => 'PRODUCT_HAS_ACTIVE_GROUPS']
            );
        }

        $oldValues = $product->toArray();
        $productId = $product->id;
        $product->delete();

        $this->auditLogger->log(
            $request->user()?->id,
            'PRODUCT_DELETED',
            'Product',
            $productId,
            $oldValues,
            null
        );

        return ApiResponse::success(null, 'Produk berhasil dihapus (soft delete).');
    }
}