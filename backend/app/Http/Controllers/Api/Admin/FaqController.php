<?php

namespace App\Http\Controllers\Api\Admin;

use App\Contracts\AuditLogger;
use App\Http\Controllers\Controller;
use App\Http\Resources\FaqResource;
use App\Models\Faq;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FaqController extends Controller
{
    public function __construct(
        private AuditLogger $auditLogger
    ) {}

    public function index(Request $request): JsonResponse
    {
        $query = Faq::query()
            ->orderBy('sort_order')
            ->orderBy('id');

        if ($request->filled('product_id')) {
            $query->where('product_id', (int) $request->query('product_id'));
        }

        $faqs = $query->get();

        return ApiResponse::success(
            FaqResource::collection($faqs),
            'Daftar FAQ berhasil diambil.'
        );
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'product_id' => ['nullable', 'integer', 'exists:products,id'],
            'question' => ['required', 'string', 'max:255'],
            'answer' => ['required', 'string'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        $faq = Faq::create([
            'product_id' => $validated['product_id'] ?? null,
            'question' => $validated['question'],
            'answer' => $validated['answer'],
            'sort_order' => $validated['sort_order'] ?? 0,
        ]);

        $this->auditLogger->log(
            $request->user()?->id,
            'FAQ_CREATED',
            'Faq',
            $faq->id,
            null,
            $faq->toArray()
        );

        return ApiResponse::success(
            new FaqResource($faq),
            'FAQ berhasil dibuat.',
            201
        );
    }

    public function show(Faq $faq): JsonResponse
    {
        return ApiResponse::success(
            new FaqResource($faq),
            'Detail FAQ berhasil diambil.'
        );
    }

    public function update(Request $request, Faq $faq): JsonResponse
    {
        $validated = $request->validate([
            'product_id' => ['sometimes', 'nullable', 'integer', 'exists:products,id'],
            'question' => ['sometimes', 'required', 'string', 'max:255'],
            'answer' => ['sometimes', 'required', 'string'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
        ]);

        $oldValues = $faq->toArray();
        $faq->update($validated);
        $freshFaq = $faq->fresh();

        $this->auditLogger->log(
            $request->user()?->id,
            'FAQ_UPDATED',
            'Faq',
            $faq->id,
            $oldValues,
            $freshFaq->toArray()
        );

        return ApiResponse::success(
            new FaqResource($freshFaq),
            'FAQ berhasil diperbarui.'
        );
    }

    public function destroy(Request $request, Faq $faq): JsonResponse
    {
        $oldValues = $faq->toArray();
        $faqId = $faq->id;
        $faq->delete();

        $this->auditLogger->log(
            $request->user()?->id,
            'FAQ_DELETED',
            'Faq',
            $faqId,
            $oldValues,
            null
        );

        return ApiResponse::success(null, 'FAQ berhasil dihapus.');
    }
}