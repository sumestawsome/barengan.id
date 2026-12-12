<?php

namespace App\Http\Controllers\Api\Admin;

use App\Contracts\AuditLogger;
use App\Enums\AccessType;
use App\Enums\GroupStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\PlanResource;
use App\Models\Plan;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class PlanController extends Controller
{
    public function __construct(
        private AuditLogger $auditLogger
    ) {}

    public function index(Request $request): JsonResponse
    {
        $query = Plan::query()
            ->with('product')
            ->orderBy('product_id')
            ->orderBy('price_per_slot');

        if ($request->filled('product_id')) {
            $query->where('product_id', (int) $request->query('product_id'));
        }

        $plans = $query->get();

        return ApiResponse::success(
            PlanResource::collection($plans),
            'Daftar plan berhasil diambil.'
        );
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'product_id' => ['required', 'integer', 'exists:products,id'],
            'name' => ['required', 'string', 'max:100'],
            'duration_days' => ['required', 'integer', 'min:1'],
            'capacity' => ['required', 'integer', 'min:1'],
            'price_per_slot' => ['required', 'numeric', 'min:0'],
            'open_duration_hours' => ['nullable', 'integer', 'min:1'],
            'access_type' => ['required', Rule::in([AccessType::INVITE->value, AccessType::SHARED_LOGIN->value])],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $defaultOpenHours = max(1, (int) round((float) config('barengan.group_open_hours', 72)));

        $plan = Plan::create([
            'product_id' => $validated['product_id'],
            'name' => $validated['name'],
            'duration_days' => $validated['duration_days'],
            'capacity' => $validated['capacity'],
            'price_per_slot' => $validated['price_per_slot'],
            'open_duration_hours' => $validated['open_duration_hours'] ?? $defaultOpenHours,
            'access_type' => $validated['access_type'],
            'is_active' => $validated['is_active'] ?? true,
        ]);

        $this->auditLogger->log(
            $request->user()?->id,
            'PLAN_CREATED',
            'Plan',
            $plan->id,
            null,
            $plan->toArray()
        );

        return ApiResponse::success(
            new PlanResource($plan->load('product')),
            'Plan berhasil dibuat.',
            201
        );
    }

    public function show(Plan $plan): JsonResponse
    {
        return ApiResponse::success(
            new PlanResource($plan->load('product')),
            'Detail plan berhasil diambil.'
        );
    }

    public function update(Request $request, Plan $plan): JsonResponse
    {
        $validated = $request->validate([
            'product_id' => ['sometimes', 'required', 'integer', 'exists:products,id'],
            'name' => ['sometimes', 'required', 'string', 'max:100'],
            'duration_days' => ['sometimes', 'required', 'integer', 'min:1'],
            'capacity' => ['sometimes', 'required', 'integer', 'min:1'],
            'price_per_slot' => ['sometimes', 'required', 'numeric', 'min:0'],
            'open_duration_hours' => ['sometimes', 'nullable', 'integer', 'min:1'],
            'access_type' => ['sometimes', 'required', Rule::in([AccessType::INVITE->value, AccessType::SHARED_LOGIN->value])],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        if (array_key_exists('open_duration_hours', $validated) && $validated['open_duration_hours'] === null) {
            $validated['open_duration_hours'] = max(1, (int) round((float) config('barengan.group_open_hours', 72)));
        }

        $oldValues = $plan->toArray();
        $plan->update($validated);
        $freshPlan = $plan->fresh()->load('product');

        $this->auditLogger->log(
            $request->user()?->id,
            'PLAN_UPDATED',
            'Plan',
            $plan->id,
            $oldValues,
            $freshPlan->toArray()
        );

        return ApiResponse::success(
            new PlanResource($freshPlan),
            'Plan berhasil diperbarui.'
        );
    }

    public function destroy(Request $request, Plan $plan): JsonResponse
    {
        $hasRunningGroups = $plan->groups()
            ->whereIn('status', [
                GroupStatus::OPEN->value,
                GroupStatus::CLOSING->value,
                GroupStatus::WAITING_CREDENTIALS->value,
                GroupStatus::ACTIVE->value,
            ])
            ->exists();

        if ($hasRunningGroups) {
            return ApiResponse::error(
                'Plan tidak dapat dihapus karena masih memiliki grup berjalan. Nonaktifkan is_active saja.',
                422,
                ['code' => 'PLAN_HAS_ACTIVE_GROUPS']
            );
        }

        $oldValues = $plan->toArray();
        $planId = $plan->id;
        $plan->delete();

        $this->auditLogger->log(
            $request->user()?->id,
            'PLAN_DELETED',
            'Plan',
            $planId,
            $oldValues,
            null
        );

        return ApiResponse::success(null, 'Plan berhasil dihapus.');
    }
}