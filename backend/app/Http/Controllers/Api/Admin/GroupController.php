<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\GroupStatus;
use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Group;
use App\Models\Plan;
use App\Services\Order\VerificationService;
use App\Services\Vault\CredentialService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class GroupController extends Controller
{
    public function __construct(
        private readonly CredentialService $credentialService,
        private readonly VerificationService $verificationService
    ) {
    }

    /**
     * GET /api/v1/admin/groups
     */
    public function index(Request $request): JsonResponse
    {
        $query = Group::with(['plan.product', 'credential'])
            ->withCount([
                'orders as paid_count' => fn ($q) => $q->whereIn('status', ['PAID', 'ACTIVE', 'COMPLETED']),
                'orders as active_count' => fn ($q) => $q->where('status', 'ACTIVE'),
            ])
            ->latest('id');

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }

        $paginator = $query->paginate(15);

        return response()->json([
            'status'      => 'success',
            'message'     => 'Daftar grup berhasil dimuat.',
            'data'        => $paginator->items(),
            'meta'        => [
                'current_page' => $paginator->currentPage(),
                'last_page'    => $paginator->lastPage(),
                'per_page'     => $paginator->perPage(),
                'total'        => $paginator->total(),
            ],
            'server_time' => now()->utc()->toIso8601ZuluString(),
        ]);
    }

    /**
     * POST /api/v1/admin/groups (Admin membuat grup OPEN manual)
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'plan_id' => ['required', 'integer', 'exists:plans,id'],
        ]);

        $plan = Plan::with('product')->findOrFail($validated['plan_id']);
        $now = now()->utc();
        $code = 'GRP-' . strtoupper(Str::random(6));

        $group = Group::create([
            'code'                   => $code,
            'plan_id'                => $plan->id,
            'creator_user_id'        => $request->user()->id,
            'status'                 => GroupStatus::OPEN,
            'price_snapshot'         => $plan->price_per_slot,
            'capacity_snapshot'      => $plan->capacity,
            'duration_days_snapshot' => $plan->duration_days,
            'access_type_snapshot'   => $plan->access_type,
            'opened_at'              => $now,
            'expires_at'             => $now->copy()->addSeconds((int) round((float) (config('barengan.demo_mode') ? config('barengan.group_open_hours', 0.08) : ($plan->open_duration_hours ?? config('barengan.group_open_hours', 72))) * 3600)),
        ]);

        AuditLog::create([
            'user_id'     => $request->user()->id,
            'action'      => 'ADMIN_CREATE_GROUP',
            'entity_type' => 'group',
            'entity_id'   => (string) $group->id,
            'old_values'  => null,
            'new_values'  => ['code' => $group->code, 'status' => GroupStatus::OPEN->value],
            'reason'      => 'Pembuatan grup OPEN manual oleh admin',
            'ip_address'  => $request->ip(),
        ]);

        return response()->json([
            'status'      => 'success',
            'message'     => 'Grup OPEN berhasil dibuat.',
            'data'        => $group,
            'meta'        => null,
            'server_time' => now()->utc()->toIso8601ZuluString(),
        ], 201);
    }

    /**
     * GET /api/v1/admin/groups/{id}
     */
    public function show(int $id): JsonResponse
    {
        $group = Group::with([
            'plan.product',
            'orders.user:id,name,email,phone',
            'credential:id,group_id,account_email,notes,version,updated_by,updated_at',
        ])->findOrFail($id);

        return response()->json([
            'status'      => 'success',
            'message'     => 'Detail grup berhasil dimuat.',
            'data'        => $group,
            'meta'        => null,
            'server_time' => now()->utc()->toIso8601ZuluString(),
        ]);
    }

    /**
     * POST /api/v1/admin/groups/{id}/cancel
     */
    public function cancel(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'reason' => ['required', 'string', 'min:5', 'max:255'],
        ]);

        $group = Group::findOrFail($id);
        $updatedGroup = $this->credentialService->cancelGroup(
            $group,
            $request->user(),
            $validated['reason'],
            $request->ip()
        );

        return response()->json([
            'status'      => 'success',
            'message'     => 'Grup dibatalkan dan refund otomatis diproses.',
            'data'        => $updatedGroup,
            'meta'        => null,
            'server_time' => now()->utc()->toIso8601ZuluString(),
        ]);
    }

    /**
     * POST /api/v1/admin/groups/{id}/correct-approval
     */
    public function correctApproval(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'order_id' => ['required', 'integer', 'exists:orders,id'],
            'reason' => ['required', 'string', 'min:5', 'max:255'],
        ]);

        $group = Group::findOrFail($id);
        $result = $this->verificationService->correctApproval(
            $group,
            (int) $validated['order_id'],
            $request->user(),
            $validated['reason']
        );

        return response()->json([
            'status' => 'success',
            'message' => $result['message'],
            'data' => [
                'group' => $result['group'],
                'order' => $result['order'],
                'adjustment_transaction' => $result['adjustment_transaction'],
            ],
            'meta' => null,
            'server_time' => now()->utc()->toIso8601ZuluString(),
        ]);
    }
}