<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\ComplaintStatus;
use App\Enums\GroupStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentProofStatus;
use App\Enums\ProductStatus;
use App\Enums\WalletTransactionStatus;
use App\Enums\WalletTransactionType;
use App\Http\Controllers\Controller;
use App\Models\Complaint;
use App\Models\Group;
use App\Models\Order;
use App\Models\PaymentProof;
use App\Models\Product;
use App\Models\WalletTransaction;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class DashboardController extends Controller
{
    public function summary(): JsonResponse
    {
        $pendingProofsCount = PaymentProof::query()
            ->where('status', PaymentProofStatus::PENDING->value)
            ->whereNotNull('order_id')
            ->count();

        $pendingTopupsCount = WalletTransaction::query()
            ->where('type', WalletTransactionType::TOPUP->value)
            ->where('status', WalletTransactionStatus::PENDING->value)
            ->count();

        $closingGroupsCount = Group::query()
            ->where('status', GroupStatus::CLOSING->value)
            ->count();

        $waitingCredentialsCount = Group::query()
            ->where('status', GroupStatus::WAITING_CREDENTIALS->value)
            ->count();

        $slaWarningGroupsCount = Group::query()
            ->where('status', GroupStatus::WAITING_CREDENTIALS->value)
            ->where('credential_due_at', '<=', now()->addHours(24))
            ->count();

        $openComplaintsCount = Complaint::query()
            ->whereIn('status', [
                ComplaintStatus::OPEN->value,
                ComplaintStatus::IN_PROGRESS->value,
            ])
            ->count();

        $activeGroupsCount = Group::query()
            ->where('status', GroupStatus::ACTIVE->value)
            ->count();

        $activeProductsCount = Product::query()
            ->where('publish_status', ProductStatus::PUBLISHED->value)
            ->count();

        $totalRevenuePosted = (float) Order::query()
            ->whereIn('status', [
                OrderStatus::PAID->value,
                OrderStatus::ACTIVE->value,
                OrderStatus::COMPLETED->value,
            ])
            ->sum('price_snapshot');

        return ApiResponse::success([
            'pending_proofs_count' => $pendingProofsCount,
            'pending_order_proofs_count' => $pendingProofsCount,
            'pending_topups_count' => $pendingTopupsCount,
            'pending_topup_proofs_count' => $pendingTopupsCount,
            'closing_groups_count' => $closingGroupsCount,
            'waiting_credentials_count' => $waitingCredentialsCount,
            'sla_warning_groups_count' => $slaWarningGroupsCount,
            'open_complaints_count' => $openComplaintsCount,
            'active_groups_count' => $activeGroupsCount,
            'active_products_count' => $activeProductsCount,
            'total_revenue_posted' => number_format($totalRevenuePosted, 2, '.', ''),
        ], 'Statistik dashboard admin dimuat.');
    }
}