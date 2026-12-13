<?php

namespace Tests\Feature;

use App\Enums\AccessType;
use App\Enums\GroupStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\UserRole;
use App\Models\Category;
use App\Models\Group;
use App\Models\Order;
use App\Models\Plan;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class LazyDeadlineEvaluationTest extends TestCase
{
    use RefreshDatabase;

    private function seedDraftGroupWithOrder(
        User $owner,
        OrderStatus $orderStatus,
        array $orderOverrides = []
    ): array {
        $category = Category::create([
            'name' => 'Desain',
            'slug' => 'desain-' . Str::random(5),
        ]);

        $product = Product::create([
            'category_id' => $category->id,
            'name' => 'Canva Pro',
            'slug' => 'canva-pro-' . Str::random(5),
            'short_description' => 'Desc',
            'description' => 'Full desc',
            'publish_status' => 'PUBLISHED',
        ]);

        $plan = Plan::create([
            'product_id' => $product->id,
            'name' => '1 Bulan',
            'duration_days' => 30,
            'capacity' => 5,
            'price_per_slot' => 25000,
            'open_duration_hours' => 72,
            'access_type' => AccessType::INVITE,
            'is_active' => true,
        ]);

        $group = Group::create([
            'code' => 'GRP-' . strtoupper(Str::random(6)),
            'plan_id' => $plan->id,
            'creator_user_id' => $owner->id,
            'status' => GroupStatus::DRAFT,
            'price_snapshot' => 25000,
            'capacity_snapshot' => 5,
            'duration_days_snapshot' => 30,
            'access_type_snapshot' => AccessType::INVITE,
        ]);

        $order = Order::create(array_merge([
            'order_code' => 'ORD-' . strtoupper(Str::random(8)),
            'group_id' => $group->id,
            'user_id' => $owner->id,
            'status' => $orderStatus,
            'payment_method' => PaymentMethod::BANK_TRANSFER,
            'price_snapshot' => 25000,
            'idempotency_key' => (string) Str::uuid(),
            'invite_email' => 'owner@example.com',
            'terms_accepted_at' => now('UTC'),
        ], $orderOverrides));

        return [$group, $order];
    }

    public function test_expired_awaiting_payment_on_draft_group_cancels_order_and_group_and_returns_deadline_expired(): void
    {
        Storage::fake('private');
        $owner = User::factory()->create(['role' => UserRole::CUSTOMER]);

        [$group, $order] = $this->seedDraftGroupWithOrder($owner, OrderStatus::AWAITING_PAYMENT, [
            'hold_expires_at' => now('UTC')->subMinutes(5),
        ]);

        Sanctum::actingAs($owner);

        $response = $this->postJson('/api/v1/payment-proofs', [
            'order_id' => $order->id,
            'amount_declared' => 25000,
            'proof_file' => UploadedFile::fake()->create('proof.pdf', 100, 'application/pdf'),
        ]);

        $response->assertStatus(422)
            ->assertJsonPath('status', 'error')
            ->assertJsonPath('errors.code', 'DEADLINE_EXPIRED');

        $this->assertDatabaseHas('orders', [
            'id' => $order->id,
            'status' => OrderStatus::CANCELLED->value,
        ]);

        $this->assertDatabaseHas('groups', [
            'id' => $group->id,
            'status' => GroupStatus::CANCELLED->value,
        ]);
    }

    public function test_expired_revision_required_on_draft_group_cancels_order_and_group_and_returns_deadline_expired(): void
    {
        Storage::fake('private');
        $owner = User::factory()->create(['role' => UserRole::CUSTOMER]);

        [$group, $order] = $this->seedDraftGroupWithOrder($owner, OrderStatus::REVISION_REQUIRED, [
            'revision_expires_at' => now('UTC')->subMinutes(5),
        ]);

        Sanctum::actingAs($owner);

        $response = $this->postJson('/api/v1/payment-proofs', [
            'order_id' => $order->id,
            'amount_declared' => 25000,
            'proof_file' => UploadedFile::fake()->create('proof.pdf', 100, 'application/pdf'),
        ]);

        $response->assertStatus(422)
            ->assertJsonPath('status', 'error')
            ->assertJsonPath('errors.code', 'DEADLINE_EXPIRED');

        $this->assertDatabaseHas('orders', [
            'id' => $order->id,
            'status' => OrderStatus::CANCELLED->value,
        ]);

        $this->assertDatabaseHas('groups', [
            'id' => $group->id,
            'status' => GroupStatus::CANCELLED->value,
        ]);
    }

    public function test_other_customer_cannot_trigger_deadline_mutation_on_another_customers_order(): void
    {
        $owner = User::factory()->create(['role' => UserRole::CUSTOMER]);
        $attacker = User::factory()->create(['role' => UserRole::CUSTOMER]);

        [$group, $order] = $this->seedDraftGroupWithOrder($owner, OrderStatus::AWAITING_PAYMENT, [
            'hold_expires_at' => now('UTC')->subMinutes(5),
        ]);

        Sanctum::actingAs($attacker);

        $response = $this->postJson("/api/v1/orders/{$order->id}/cancel");

        $response->assertStatus(403);

        $this->assertDatabaseHas('orders', [
            'id' => $order->id,
            'status' => OrderStatus::AWAITING_PAYMENT->value,
        ]);

        $this->assertDatabaseHas('groups', [
            'id' => $group->id,
            'status' => GroupStatus::DRAFT->value,
        ]);
    }
}