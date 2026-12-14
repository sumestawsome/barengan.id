<?php

namespace App\Http\Middleware;

use App\Enums\GroupStatus;
use App\Enums\OrderStatus;
use App\Enums\UserRole;
use App\Models\Group;
use App\Models\Order;
use App\Models\PaymentProof;
use App\Models\User;
use Carbon\CarbonInterface;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

class LazyDeadlineEvaluation
{
    public function handle(Request $request, Closure $next): Response
    {
        $now = now('UTC');
        /** @var User|null $actor */
        $actor = $request->user();

        // 1. Evaluasi grup jika request menargetkan grup tertentu
        $groupId = $request->input('group_id') ?? $request->route('groupId') ?? null;
        if (! $groupId && ($request->routeIs('groups.show') || $request->is('api/v1/admin/groups/*'))) {
            $groupId = $request->route('id');
        }

        if ($groupId && is_numeric($groupId)) {
            $this->evaluateGroup((int) $groupId, $now);
        }

        // 2. Evaluasi order jika request menargetkan order atau proof tertentu
        $orderId = $request->input('order_id') ?? $request->route('orderId') ?? null;
        if (! $orderId && ($request->routeIs('orders.*') || $request->routeIs('vault.orders.show') || $request->is('api/v1/orders/*'))) {
            $orderId = $request->route('id');
        }
        if (! $orderId && $request->route('proofId') && is_numeric($request->route('proofId'))) {
            $orderId = PaymentProof::query()
                ->whereKey((int) $request->route('proofId'))
                ->value('order_id');
        }

        if ($orderId && is_numeric($orderId)) {
            $expiredMessage = $this->evaluateOrder((int) $orderId, $now, $actor);
            if ($expiredMessage !== null && $request->isMethod('post')) {
                return response()->json([
                    'status' => 'error',
                    'message' => $expiredMessage,
                    'errors' => [
                        'code' => 'DEADLINE_EXPIRED',
                    ],
                    'server_time' => $now->toIso8601ZuluString(),
                ], 422);
            }
        }

        return $next($request);
    }

    private function evaluateGroup(int $groupId, CarbonInterface $now): void
    {
        DB::transaction(function () use ($groupId, $now): void {
            /** @var Group|null $group */
            $group = Group::query()->whereKey($groupId)->lockForUpdate()->first();
            if (! $group) {
                return;
            }

            $expiredHoldCount = Order::query()
                ->where('group_id', $group->id)
                ->where('status', OrderStatus::AWAITING_PAYMENT)
                ->whereNotNull('hold_expires_at')
                ->where('hold_expires_at', '<=', $now)
                ->update([
                    'status' => OrderStatus::CANCELLED,
                    'cancel_reason' => 'Batas waktu pembayaran (hold) telah habis.',
                ]);

            $expiredRevisionCount = Order::query()
                ->where('group_id', $group->id)
                ->where('status', OrderStatus::REVISION_REQUIRED)
                ->whereNotNull('revision_expires_at')
                ->where('revision_expires_at', '<=', $now)
                ->update([
                    'status' => OrderStatus::CANCELLED,
                    'cancel_reason' => 'Batas waktu revisi bukti pembayaran telah habis.',
                ]);

            if ($group->status === GroupStatus::DRAFT && ($expiredHoldCount > 0 || $expiredRevisionCount > 0)) {
                $group->update([
                    'status' => GroupStatus::CANCELLED,
                    'cancel_reason' => 'Order peserta #1 kedaluwarsa sebelum pembayaran diverifikasi.',
                ]);

                return;
            }

            if ($group->status === GroupStatus::OPEN && $group->expires_at && $group->expires_at->lte($now)) {
                $committedCount = Order::query()
                    ->where('group_id', $group->id)
                    ->whereIn('status', [OrderStatus::PAID, OrderStatus::PENDING_VERIFICATION])
                    ->count();

                if ($committedCount >= $group->capacity_snapshot) {
                    $graceSeconds = (int) round((float) config('barengan.closing_grace_hours', 12) * 3600);
                    $group->update([
                        'status' => GroupStatus::CLOSING,
                        'grace_ends_at' => $now->copy()->addSeconds($graceSeconds),
                    ]);
                } else {
                    $group->update([
                        'status' => GroupStatus::EXPIRED,
                        'cancel_reason' => 'Kuota grup tidak terpenuhi hingga batas waktu pengumpulan.',
                    ]);
                }
            } elseif ($group->status === GroupStatus::CLOSING && $group->grace_ends_at && $group->grace_ends_at->lte($now)) {
                $paidCount = Order::query()
                    ->where('group_id', $group->id)
                    ->where('status', OrderStatus::PAID)
                    ->count();

                if ($paidCount >= $group->capacity_snapshot) {
                    $slaSeconds = (int) round((float) config('barengan.credential_sla_hard_hours', 48) * 3600);
                    $group->update([
                        'status' => GroupStatus::WAITING_CREDENTIALS,
                        'full_at' => $group->full_at ?? $now,
                        'credential_due_at' => $now->copy()->addSeconds($slaSeconds),
                    ]);
                } else {
                    $group->update([
                        'status' => GroupStatus::EXPIRED,
                        'cancel_reason' => 'Masa tenggang verifikasi CLOSING habis dan kuota lunas belum terpenuhi.',
                    ]);
                }
            } elseif ($group->status === GroupStatus::WAITING_CREDENTIALS && $group->credential_due_at && $group->credential_due_at->lte($now)) {
                $group->update([
                    'status' => GroupStatus::CANCELLED,
                    'cancel_reason' => 'Batas SLA penyediaan kredensial (48 jam) terlewati.',
                ]);
            } elseif ($group->status === GroupStatus::ACTIVE && $group->ends_at && $group->ends_at->lte($now)) {
                $group->update(['status' => GroupStatus::COMPLETED]);
                Order::query()
                    ->where('group_id', $group->id)
                    ->where('status', OrderStatus::ACTIVE)
                    ->update(['status' => OrderStatus::COMPLETED]);
            }
        });
    }

    private function evaluateOrder(int $orderId, CarbonInterface $now, ?User $actor): ?string
    {
        return DB::transaction(function () use ($orderId, $now, $actor): ?string {
            /** @var Order|null $order */
            $order = Order::query()->whereKey($orderId)->lockForUpdate()->first();
            if (! $order) {
                return null;
            }

            // Ownership check: customer tidak boleh memicu mutasi deadline order milik customer lain
            if ($actor && $actor->role !== UserRole::ADMIN && $order->user_id !== $actor->id) {
                return null;
            }

            // Cek tenggat order terlebih dahulu sebelum evaluateGroup()
            if ($order->status === OrderStatus::AWAITING_PAYMENT && $order->hold_expires_at && $order->hold_expires_at->lte($now)) {
                $order->update([
                    'status' => OrderStatus::CANCELLED,
                    'cancel_reason' => 'Batas waktu pembayaran (hold) telah habis.',
                ]);

                /** @var Group|null $group */
                $group = Group::query()->whereKey($order->group_id)->lockForUpdate()->first();
                if ($group && $group->status === GroupStatus::DRAFT) {
                    $group->update([
                        'status' => GroupStatus::CANCELLED,
                        'cancel_reason' => 'Order peserta #1 kedaluwarsa sebelum pembayaran diverifikasi.',
                    ]);
                }

                return 'Batas waktu pembayaran order telah habis dan order otomatis dibatalkan.';
            }

            if ($order->status === OrderStatus::REVISION_REQUIRED && $order->revision_expires_at && $order->revision_expires_at->lte($now)) {
                $order->update([
                    'status' => OrderStatus::CANCELLED,
                    'cancel_reason' => 'Batas waktu revisi bukti pembayaran telah habis.',
                ]);

                /** @var Group|null $group */
                $group = Group::query()->whereKey($order->group_id)->lockForUpdate()->first();
                if ($group && $group->status === GroupStatus::DRAFT) {
                    $group->update([
                        'status' => GroupStatus::CANCELLED,
                        'cancel_reason' => 'Revisi pembayaran peserta #1 kedaluwarsa.',
                    ]);
                }

                return 'Batas waktu revisi bukti pembayaran telah habis dan order otomatis dibatalkan.';
            }

            if ($order->group_id) {
                $this->evaluateGroup($order->group_id, $now);
            }

            return null;
        });
    }
}