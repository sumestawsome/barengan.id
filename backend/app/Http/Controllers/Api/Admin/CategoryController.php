<?php

namespace App\Http\Controllers\Api\Admin;

use App\Contracts\AuditLogger;
use App\Http\Controllers\Controller;
use App\Http\Resources\CategoryResource;
use App\Models\Category;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class CategoryController extends Controller
{
    public function __construct(
        private AuditLogger $auditLogger
    ) {}

    public function index(): JsonResponse
    {
        $categories = Category::query()
            ->withCount('products')
            ->orderBy('name')
            ->get();

        return ApiResponse::success(
            CategoryResource::collection($categories),
            'Daftar kategori berhasil diambil.'
        );
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'slug' => ['nullable', 'string', 'max:120', 'unique:categories,slug'],
            'icon' => ['nullable', 'string', 'max:100'],
        ]);

        $slug = ! empty($validated['slug'])
            ? Str::slug($validated['slug'])
            : Str::slug($validated['name']);

        if (Category::where('slug', $slug)->exists()) {
            $slug .= '-' . Str::lower(Str::random(4));
        }

        $category = Category::create([
            'name' => $validated['name'],
            'slug' => $slug,
            'icon' => $validated['icon'] ?? null,
        ]);

        $this->auditLogger->log(
            $request->user()?->id,
            'CATEGORY_CREATED',
            'Category',
            $category->id,
            null,
            $category->toArray()
        );

        return ApiResponse::success(
            new CategoryResource($category->loadCount('products')),
            'Kategori berhasil dibuat.',
            201
        );
    }

    public function show(Category $category): JsonResponse
    {
        return ApiResponse::success(
            new CategoryResource($category->loadCount('products')),
            'Detail kategori berhasil diambil.'
        );
    }

    public function update(Request $request, Category $category): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:100'],
            'slug' => [
                'nullable',
                'string',
                'max:120',
                Rule::unique('categories', 'slug')->ignore($category->id),
            ],
            'icon' => ['nullable', 'string', 'max:100'],
        ]);

        $oldValues = $category->toArray();

        $name = $validated['name'] ?? $category->name;
        $slug = array_key_exists('slug', $validated) && ! empty($validated['slug'])
            ? Str::slug($validated['slug'])
            : (isset($validated['name']) ? Str::slug($validated['name']) : $category->slug);

        $category->update([
            'name' => $name,
            'slug' => $slug,
            'icon' => array_key_exists('icon', $validated) ? $validated['icon'] : $category->icon,
        ]);

        $this->auditLogger->log(
            $request->user()?->id,
            'CATEGORY_UPDATED',
            'Category',
            $category->id,
            $oldValues,
            $category->fresh()->toArray()
        );

        return ApiResponse::success(
            new CategoryResource($category->fresh()->loadCount('products')),
            'Kategori berhasil diperbarui.'
        );
    }

    public function destroy(Request $request, Category $category): JsonResponse
    {
        if ($category->products()->exists()) {
            return ApiResponse::error(
                'Kategori tidak dapat dihapus karena masih memiliki produk terkait.',
                422,
                ['code' => 'CATEGORY_HAS_PRODUCTS']
            );
        }

        $oldValues = $category->toArray();
        $categoryId = $category->id;
        $category->delete();

        $this->auditLogger->log(
            $request->user()?->id,
            'CATEGORY_DELETED',
            'Category',
            $categoryId,
            $oldValues,
            null
        );

        return ApiResponse::success(null, 'Kategori berhasil dihapus.');
    }
}