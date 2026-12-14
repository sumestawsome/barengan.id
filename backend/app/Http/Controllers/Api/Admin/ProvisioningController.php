<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\InviteStatus;
use App\Http\Controllers\Controller;
use App\Models\Group;
use App\Models\Order;
use App\Services\Vault\CredentialService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ProvisioningController extends Controller
{
    public function __construct(private readonly CredentialService $credentialService)
    {
    }

    /**
     * POST /api/v1/admin/provisioning/{groupId}/credentials
     */
    public function storeCredentials(Request $request, int $groupId): JsonResponse
    {
        $validated = $request->validate([
            'account_email'         => ['required', 'string', 'max:255'],
            'password'              => ['required', 'string', 'min:4'],
            'notes'                 => ['nullable', 'string', 'max:1000'],
            'order_profile_labels'  => ['nullable', 'array'],
            'order_profile_labels.*'=> ['required', 'string', 'max:80'],
        ]);

        $group = Group::findOrFail($groupId);

        $credential = $this->credentialService->storeSharedCredential(
            $group,
            $request->user(),
            $validated['account_email'],
            $validated['password'],
            $validated['order_profile_labels'] ?? [],
            $validated['notes'] ?? null,
            $request->ip()
        );

        return response()->json([
            'status'      => 'success',
            'message'     => 'Kredensial terenkripsi berhasil disimpan.',
            'data'        => [
                'id'            => $credential->id,
                'group_id'      => $credential->group_id,
                'account_email' => $credential->account_email,
                'notes'         => $credential->notes,
                'version'       => $credential->version,
            ],
            'meta'        => null,
            'server_time' => now()->utc()->toIso8601ZuluString(),
        ]);
    }

    /**
     * PATCH /api/v1/admin/provisioning/orders/{orderId}/invite
     */
    public function updateInvite(Request $request, int $orderId): JsonResponse
    {
        $validated = $request->validate([
            'invite_status' => ['required', Rule::in([InviteStatus::PENDING->value, InviteStatus::SENT->value, InviteStatus::FAILED->value])],
        ]);

        $order = Order::with('group')->findOrFail($orderId);

        $updatedOrder = $this->credentialService->updateInviteStatus(
            $order,
            $request->user(),
            InviteStatus::from($validated['invite_status']),
            $request->ip()
        );

        return response()->json([
            'status'      => 'success',
            'message'     => 'Status undangan berhasil diperbarui.',
            'data'        => [
                'order_id'      => $updatedOrder->id,
                'invite_email'  => $updatedOrder->invite_email,
                'invite_status' => $updatedOrder->invite_status?->value,
            ],
            'meta'        => null,
            'server_time' => now()->utc()->toIso8601ZuluString(),
        ]);
    }

    /**
     * POST /api/v1/admin/provisioning/{groupId}/activate
     */
    public function activate(Request $request, int $groupId): JsonResponse
    {
        $group = Group::findOrFail($groupId);
        $activatedGroup = $this->credentialService->activateGroup($group, $request->user(), $request->ip());

        return response()->json([
            'status'      => 'success',
            'message'     => 'Grup berhasil diaktifkan. Layanan kini berstatus ACTIVE.',
            'data'        => $activatedGroup,
            'meta'        => null,
            'server_time' => now()->utc()->toIso8601ZuluString(),
        ]);
    }
}