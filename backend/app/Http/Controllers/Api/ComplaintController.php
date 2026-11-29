<?php

namespace App\Http\Controllers\Api;

use App\Contracts\AuditLogger;
use App\Enums\ComplaintStatus;
use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Models\Complaint;
use App\Models\Order;
use App\Support\ApiResponse;
use BackedEnum;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ComplaintController extends Controller
{
    public function __construct(
        private AuditLogger $auditLogger
    ) {}

    public function index(Request $request): JsonResponse
    {
        $complaints = Complaint::query()
            ->where('user_id', $request->user()->id)
            ->with(['order', 'group'])
            ->latest()
            ->get();

        return ApiResponse::success(
            $complaints,
            'Daftar komplain Anda berhasil diambil.'
        );
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'order_id' => ['required', 'integer', 'exists:orders,id'],
            'subject' => ['required', 'string', 'max:150'],
            'description' => ['required', 'string'],
        ]);

        $order = Order::findOrFail($validated['order_id']);

        if ((int) $order->user_id !== (int) $request->user()->id) {
            return ApiResponse::error(
                'Anda tidak memiliki akses untuk mengajukan komplain pada order ini.',
                403,
                ['code' => 'ORDER_FORBIDDEN']
            );
        }

        $orderStatus = $order->status instanceof BackedEnum
            ? $order->status->value
            : (string) $order->status;

        if (! in_array($orderStatus, [OrderStatus::ACTIVE->value, OrderStatus::COMPLETED->value], true)) {
            return ApiResponse::error(
                'Komplain hanya dapat dibuat untuk order berstatus ACTIVE atau COMPLETED.',
                422,
                ['code' => 'INVALID_ORDER_STATUS']
            );
        }

        $complaint = Complaint::create([
            'user_id' => $request->user()->id,
            'group_id' => $order->group_id,
            'order_id' => $order->id,
            'subject' => $validated['subject'],
            'description' => $validated['description'],
            'status' => ComplaintStatus::OPEN->value,
        ]);

        return ApiResponse::success(
            $complaint->load(['order', 'group']),
            'Tiket komplain berhasil dikirim.',
            201
        );
    }

    public function adminIndex(Request $request): JsonResponse
    {
        $query = Complaint::query()
            ->with(['user:id,name,email', 'order:id,order_code,status', 'group:id,code,status', 'resolver:id,name'])
            ->latest();

        if ($request->filled('status') && strtoupper((string) $request->query('status')) !== 'ALL') {
            $query->where('status', strtoupper((string) $request->query('status')));
        }

        $complaints = $query->paginate(15);

        return ApiResponse::success(
            $complaints->items(),
            'Daftar seluruh komplain berhasil diambil.',
            200,
            [
                'current_page' => $complaints->currentPage(),
                'last_page' => $complaints->lastPage(),
                'per_page' => $complaints->perPage(),
                'total' => $complaints->total(),
            ]
        );
    }

    public function replyAndResolve(Request $request, Complaint $complaint): JsonResponse
    {
        $validated = $request->validate([
            'admin_reply' => ['required', 'string'],
            'status' => [
                'required',
                Rule::in([
                    ComplaintStatus::IN_PROGRESS->value,
                    ComplaintStatus::RESOLVED->value,
                    ComplaintStatus::CLOSED->value,
                ]),
            ],
        ]);

        $oldValues = $complaint->toArray();
        $isResolved = in_array(
            $validated['status'],
            [ComplaintStatus::RESOLVED->value, ComplaintStatus::CLOSED->value],
            true
        );

        $complaint->update([
            'admin_reply' => $validated['admin_reply'],
            'status' => $validated['status'],
            'resolved_by' => $isResolved ? $request->user()?->id : $complaint->resolved_by,
            'resolved_at' => $isResolved ? now() : $complaint->resolved_at,
        ]);

        $freshComplaint = $complaint->fresh();

        $this->auditLogger->log(
            $request->user()?->id,
            'COMPLAINT_REPLIED',
            'Complaint',
            $complaint->id,
            $oldValues,
            $freshComplaint->toArray()
        );

        return ApiResponse::success(
            $freshComplaint->load(['user:id,name,email', 'order:id,order_code,status', 'group:id,code,status', 'resolver:id,name']),
            'Tanggapan komplain berhasil disimpan.'
        );
    }
}