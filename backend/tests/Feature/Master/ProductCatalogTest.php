<?php

namespace Tests\Feature\Master;

use App\Contracts\SlotCounter;
use App\Enums\AccessType;
use App\Enums\GroupStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\Category;
use App\Models\Faq;
use App\Models\Group;
use App\Models\Order;
use App\Models\Plan;
use App\Models\Product;
use App\Models\User;
use App\Services\Catalog\CatalogService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProductCatalogTest extends TestCase
{
    use RefreshDatabase;

    public function test_draft_product_is_not_exposed_on_public_catalog_endpoints(): void
    {
        $category = Category::create([
            'name' => 'Desain & Kreatif',
            'slug' => 'desain-kreatif',
        ]);

        $draftProduct = Product::create([
            'category_id' => $category->id,
            'name' => 'Produk Rahasia Draft',
            'slug' => 'produk-rahasia-draft',
            'short_description' => 'Belum siap rilis',
            'description' => 'Deskripsi internal draft',
            'usage_guide' => 'Panduan internal',
            'publish_status' => ProductStatus::DRAFT,
        ]);

        $publishedProduct = Product::create([
            'category_id' => $category->id,
            'name' => 'Canva Pro Team',
            'slug' => 'canva-pro-team',
            'short_description' => 'Patungan Canva Pro resmi',
            'description' => 'Akses Canva Pro tim aman dan bergaransi.',
            'usage_guide' => 'Masukkan email akun Canva pribadi Anda.',
            'publish_status' => ProductStatus::PUBLISHED,
        ]);

        Plan::create([
            'product_id' => $publishedProduct->id,
            'name' => '1 Bulan',
            'duration_days' => 30,
            'capacity' => 5,
            'price_per_slot' => 25000,
            'open_duration_hours' => 72,
            'access_type' => AccessType::INVITE,
            'is_active' => true,
        ]);

        Faq::create([
            'product_id' => $publishedProduct->id,
            'question' => 'Apakah desain aman?',
            'answer' => 'Ya, folder pribadi tetap terpisah.',
            'sort_order' => 1,
        ]);

        $listResponse = $this->getJson('/api/v1/public/products');
        $listResponse->assertStatus(200)
            ->assertJsonPath('status', 'success')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.slug', 'canva-pro-team')
            ->assertJsonMissing(['slug' => $draftProduct->slug]);

        $this->getJson('/api/v1/public/products/' . $draftProduct->slug)
            ->assertStatus(404)
            ->assertJsonPath('status', 'error');

        $this->getJson('/api/v1/public/products/' . $publishedProduct->slug)
            ->assertStatus(200)
            ->assertJsonPath('data.slug', 'canva-pro-team')
            ->assertJsonCount(1, 'data.plans')
            ->assertJsonCount(1, 'data.faqs');
    }

    public function test_public_catalog_availability_returns_published_slot_summary_for_ai_chatbot(): void
    {
        $category = Category::create([
            'name' => 'Produktivitas',
            'slug' => 'produktivitas',
        ]);

        Product::create([
            'category_id' => $category->id,
            'name' => 'Produk Draft Tersembunyi',
            'slug' => 'produk-draft-tersembunyi',
            'short_description' => 'Draft',
            'description' => 'Draft',
            'usage_guide' => 'Draft',
            'publish_status' => ProductStatus::DRAFT,
        ]);

        $product = Product::create([
            'category_id' => $category->id,
            'name' => 'Notion Plus',
            'slug' => 'notion-plus',
            'short_description' => 'Workspace kolaborasi tim',
            'description' => 'Patungan Notion Plus bulanan.',
            'usage_guide' => 'Terima undangan via email.',
            'publish_status' => ProductStatus::PUBLISHED,
        ]);

        $plan = Plan::create([
            'product_id' => $product->id,
            'name' => '1 Bulan',
            'duration_days' => 30,
            'capacity' => 5,
            'price_per_slot' => 20000,
            'open_duration_hours' => 72,
            'access_type' => AccessType::INVITE,
            'is_active' => true,
        ]);

        $creator = User::factory()->create([
            'role' => UserRole::ADMIN,
        ]);

        Group::create([
            'code' => 'GRP-NOT-001',
            'plan_id' => $plan->id,
            'creator_user_id' => $creator->id,
            'status' => GroupStatus::OPEN,
            'price_snapshot' => 20000,
            'capacity_snapshot' => 5,
            'duration_days_snapshot' => 30,
            'access_type_snapshot' => AccessType::INVITE->value,
            'opened_at' => now()->utc(),
            'expires_at' => now()->utc()->addHours(72),
        ]);

        $response = $this->getJson('/api/v1/public/catalog/availability');

        $response->assertStatus(200)
            ->assertJsonPath('status', 'success')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.slug', 'notion-plus')
            ->assertJsonPath('data.0.plans.0.open_groups_count', 1)
            ->assertJsonPath('data.0.plans.0.total_remaining_slots', 5)
            ->assertJsonStructure([
                'status',
                'message',
                'data' => [
                    [
                        'id',
                        'name',
                        'slug',
                        'category',
                        'plans' => [
                            [
                                'id',
                                'name',
                                'price_per_slot',
                                'open_groups_count',
                                'total_remaining_slots',
                                'open_groups',
                            ],
                        ],
                    ],
                ],
                'meta',
                'server_time',
            ]);
    }

    public function test_admin_can_create_product_with_thumbnail_publish_and_record_audit_log(): void
    {
        Storage::fake('public');

        $admin = User::factory()->create([
            'role' => UserRole::ADMIN,
        ]);

        $category = Category::create([
            'name' => 'Streaming',
            'slug' => 'streaming',
        ]);

        Sanctum::actingAs($admin);

        $thumbnail = UploadedFile::fake()->image('netflix-thumb.png', 400, 400);

        $createResponse = $this->post('/api/v1/admin/products', [
            'category_id' => $category->id,
            'name' => 'Netflix UHD 4K',
            'short_description' => 'Nonton 4K Ultra HD patungan 4 profil',
            'description' => 'Akun resmi Netflix Ultra HD dengan profil terpisah.',
            'usage_guide' => 'Gunakan profil sesuai nomor yang tertera di Vault.',
            'publish_status' => ProductStatus::DRAFT->value,
            'thumbnail' => $thumbnail,
        ], ['Accept' => 'application/json']);

        $createResponse->assertStatus(201)
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.publish_status', 'DRAFT');

        $productId = $createResponse->json('data.id');
        $product = Product::findOrFail($productId);

        $this->assertNotNull($product->thumbnail_path);
        Storage::disk('public')->assertExists($product->thumbnail_path);

        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $admin->id,
            'action' => 'PRODUCT_CREATED',
            'entity_type' => 'Product',
            'entity_id' => (string) $productId,
        ]);

        // Publish produk via POST + _method=PUT
        $publishResponse = $this->post('/api/v1/admin/products/' . $productId, [
            '_method' => 'PUT',
            'publish_status' => ProductStatus::PUBLISHED->value,
        ], ['Accept' => 'application/json']);

        $publishResponse->assertStatus(200)
            ->assertJsonPath('data.publish_status', 'PUBLISHED');

        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $admin->id,
            'action' => 'PRODUCT_PUBLISHED',
            'entity_type' => 'Product',
            'entity_id' => (string) $productId,
        ]);

        // Pastikan setelah dipublish produk muncul di endpoint publik
        $this->getJson('/api/v1/public/products')
            ->assertStatus(200)
            ->assertJsonPath('data.0.slug', 'netflix-uhd-4k');

        // Buat plan dan cek relasi product + fallback open_duration_hours
        $planResponse = $this->postJson('/api/v1/admin/plans', [
            'product_id' => $productId,
            'name' => '1 Bulan',
            'duration_days' => 30,
            'capacity' => 4,
            'price_per_slot' => 35000,
            'access_type' => AccessType::SHARED_LOGIN->value,
        ]);

        $planResponse->assertStatus(201)
            ->assertJsonPath('data.product.name', 'Netflix UHD 4K')
            ->assertJsonPath('data.open_duration_hours', 72);

        $this->assertGreaterThanOrEqual(3, AuditLog::count());
    }

    public function test_public_catalog_availability_and_batch_slot_counts_match_slot_counter_across_order_and_group_states(): void
    {
        $admin = User::factory()->create(['role' => UserRole::ADMIN]);
        $users = User::factory()->count(10)->create(['role' => UserRole::CUSTOMER, 'balance' => 100000]);

        $category = Category::create(['name' => 'Hiburan', 'slug' => 'hiburan']);
        $product = Product::create([
            'category_id' => $category->id,
            'name' => 'Spotify Family',
            'slug' => 'spotify-family',
            'short_description' => 'Patungan Spotify resmi',
            'description' => 'Akses Spotify Family bulanan.',
            'usage_guide' => 'Terima link invite.',
            'publish_status' => ProductStatus::PUBLISHED,
        ]);

        $plan = Plan::create([
            'product_id' => $product->id,
            'name' => '1 Bulan',
            'duration_days' => 30,
            'capacity' => 5,
            'price_per_slot' => 15000,
            'open_duration_hours' => 72,
            'access_type' => AccessType::SHARED_LOGIN,
            'is_active' => true,
        ]);

        // 1. Grup OPEN kosong (0 used, 5 remaining)
        $emptyGroup = Group::create([
            'code' => 'GRP-AV-EMPTY',
            'plan_id' => $plan->id,
            'creator_user_id' => $admin->id,
            'status' => GroupStatus::OPEN,
            'price_snapshot' => 15000,
            'capacity_snapshot' => 5,
            'duration_days_snapshot' => 30,
            'access_type_snapshot' => AccessType::SHARED_LOGIN->value,
            'opened_at' => now()->utc(),
            'expires_at' => now()->utc()->addHours(10),
        ]);

        // 2. Grup OPEN terisi sebagian (4/5 -> slot terakhir: PAID + PENDING_VERIFICATION + REVISION_REQUIRED + AWAITING_PAYMENT;
        //    plus order CANCELLED & REFUNDED yang TIDAK boleh menahan slot)
        $lastSlotGroup = Group::create([
            'code' => 'GRP-AV-LAST',
            'plan_id' => $plan->id,
            'creator_user_id' => $admin->id,
            'status' => GroupStatus::OPEN,
            'price_snapshot' => 15000,
            'capacity_snapshot' => 5,
            'duration_days_snapshot' => 30,
            'access_type_snapshot' => AccessType::SHARED_LOGIN->value,
            'opened_at' => now()->utc(),
            'expires_at' => now()->utc()->addHours(20),
        ]);

        $lockingStatuses = [
            OrderStatus::PAID,
            OrderStatus::PENDING_VERIFICATION,
            OrderStatus::REVISION_REQUIRED,
            OrderStatus::AWAITING_PAYMENT,
        ];
        foreach ($lockingStatuses as $idx => $status) {
            Order::create([
                'order_code' => 'ORD-LCK-' . $idx . '-' . strtoupper(Str::random(4)),
                'group_id' => $lastSlotGroup->id,
                'user_id' => $users[$idx]->id,
                'status' => $status,
                'payment_method' => PaymentMethod::BANK_TRANSFER,
                'price_snapshot' => 15000,
                'idempotency_key' => (string) Str::uuid(),
                'hold_expires_at' => $status === OrderStatus::AWAITING_PAYMENT ? now()->utc()->subMinutes(5) : null,
                'terms_accepted_at' => now()->utc(),
            ]);
        }

        // Order CANCELLED & REFUNDED tidak menahan slot
        foreach ([OrderStatus::CANCELLED, OrderStatus::REFUNDED] as $idx => $nonLockStatus) {
            Order::create([
                'order_code' => 'ORD-NLK-' . $idx . '-' . strtoupper(Str::random(4)),
                'group_id' => $lastSlotGroup->id,
                'user_id' => $users[5 + $idx]->id,
                'status' => $nonLockStatus,
                'payment_method' => PaymentMethod::BANK_TRANSFER,
                'price_snapshot' => 15000,
                'idempotency_key' => (string) Str::uuid(),
                'terms_accepted_at' => now()->utc(),
            ]);
        }

        // 3. Grup OPEN penuh (capacity 1, 1 ACTIVE order -> remaining 0)
        $fullGroup = Group::create([
            'code' => 'GRP-AV-FULL',
            'plan_id' => $plan->id,
            'creator_user_id' => $admin->id,
            'status' => GroupStatus::OPEN,
            'price_snapshot' => 15000,
            'capacity_snapshot' => 1,
            'duration_days_snapshot' => 30,
            'access_type_snapshot' => AccessType::SHARED_LOGIN->value,
            'opened_at' => now()->utc(),
            'expires_at' => now()->utc()->addHours(30),
        ]);
        Order::create([
            'order_code' => 'ORD-FULL-' . strtoupper(Str::random(5)),
            'group_id' => $fullGroup->id,
            'user_id' => $users[7]->id,
            'status' => OrderStatus::ACTIVE,
            'payment_method' => PaymentMethod::WALLET,
            'price_snapshot' => 15000,
            'idempotency_key' => (string) Str::uuid(),
            'terms_accepted_at' => now()->utc(),
            'paid_at' => now()->utc(),
        ]);

        // 4. Grup non-OPEN (DRAFT, CLOSING, EXPIRED) tidak boleh tampil pada open_groups
        foreach ([GroupStatus::DRAFT, GroupStatus::CLOSING, GroupStatus::EXPIRED] as $idx => $nonOpenStatus) {
            Group::create([
                'code' => 'GRP-NONOPEN-' . $idx,
                'plan_id' => $plan->id,
                'creator_user_id' => $users[$idx]->id,
                'status' => $nonOpenStatus,
                'price_snapshot' => 15000,
                'capacity_snapshot' => 5,
                'duration_days_snapshot' => 30,
                'access_type_snapshot' => AccessType::SHARED_LOGIN->value,
                'opened_at' => now()->utc(),
                'expires_at' => now()->utc()->addHours(24),
            ]);
        }

        // Verifikasi hasil availability & kesesuaian penuh dengan SlotCounter
        $slotCounter = app(SlotCounter::class);
        $availBefore = $this->getJson('/api/v1/public/catalog/availability')->assertStatus(200);
        $openGroups = collect($availBefore->json('data.0.plans.0.open_groups'))->keyBy('code');

        $this->assertCount(3, $openGroups);
        $this->assertSame(0, $openGroups['GRP-AV-EMPTY']['used_slots']);
        $this->assertSame(5, $openGroups['GRP-AV-EMPTY']['remaining_slots']);
        $this->assertSame(4, $openGroups['GRP-AV-LAST']['used_slots']);
        $this->assertSame(1, $openGroups['GRP-AV-LAST']['remaining_slots']);
        $this->assertSame(1, $openGroups['GRP-AV-FULL']['used_slots']);
        $this->assertSame(0, $openGroups['GRP-AV-FULL']['remaining_slots']);
        $this->assertSame(6, $availBefore->json('data.0.plans.0.total_remaining_slots'));

        foreach ([$emptyGroup, $lastSlotGroup, $fullGroup] as $g) {
            $this->assertSame($slotCounter->countUsedSlots($g->id), $openGroups[$g->code]['used_slots']);
            $this->assertSame($slotCounter->remainingSlots($g), $openGroups[$g->code]['remaining_slots']);
        }

        // Jalankan expire-payment-holds -> 1 order hold kedaluwarsa di GRP-AV-LAST dilepas (4 -> 3 used, 1 -> 2 remaining)
        $this->artisan('barengan:expire-payment-holds')->assertExitCode(0);

        $availAfterExpire = $this->getJson('/api/v1/public/catalog/availability')->assertStatus(200);
        $groupsAfterExpire = collect($availAfterExpire->json('data.0.plans.0.open_groups'))->keyBy('code');
        $this->assertSame(3, $groupsAfterExpire['GRP-AV-LAST']['used_slots']);
        $this->assertSame(2, $groupsAfterExpire['GRP-AV-LAST']['remaining_slots']);

        // Checkout nyata -> slot berkurang 1, lalu cancel mandiri -> slot kembali tersedia
        Sanctum::actingAs($users[8]);
        $checkoutRes = $this->postJson('/api/v1/checkout', [
            'group_id' => $emptyGroup->id,
            'payment_method' => PaymentMethod::BANK_TRANSFER->value,
            'terms_accepted' => true,
            'idempotency_key' => (string) Str::uuid(),
        ])->assertStatus(201);
        $orderId = $checkoutRes->json('data.id');

        $afterCheckout = collect($this->getJson('/api/v1/public/catalog/availability')->json('data.0.plans.0.open_groups'))->keyBy('code');
        $this->assertSame(1, $afterCheckout['GRP-AV-EMPTY']['used_slots']);
        $this->assertSame(4, $afterCheckout['GRP-AV-EMPTY']['remaining_slots']);

        $this->postJson("/api/v1/orders/{$orderId}/cancel", [
            'cancel_reason' => 'Batal uji pelepasan slot',
        ])->assertStatus(200);

        $afterCancel = collect($this->getJson('/api/v1/public/catalog/availability')->json('data.0.plans.0.open_groups'))->keyBy('code');
        $this->assertSame(0, $afterCancel['GRP-AV-EMPTY']['used_slots']);
        $this->assertSame(5, $afterCancel['GRP-AV-EMPTY']['remaining_slots']);
    }

    public function test_public_catalog_and_availability_queries_do_not_scale_linearly_with_group_count(): void
    {
        $admin = User::factory()->create(['role' => UserRole::ADMIN]);
        $customer = User::factory()->create(['role' => UserRole::CUSTOMER]);
        $category = Category::create(['name' => 'Produktivitas', 'slug' => 'produktivitas-perf']);

        $firstSlug = null;
        for ($p = 1; $p <= 12; $p++) {
            $product = Product::create([
                'category_id' => $category->id,
                'name' => "Perf Product {$p}",
                'slug' => "perf-product-{$p}",
                'short_description' => 'Ringkas',
                'description' => 'Deskripsi',
                'usage_guide' => 'Panduan',
                'publish_status' => ProductStatus::PUBLISHED,
            ]);
            $firstSlug ??= $product->slug;

            for ($pl = 1; $pl <= 2; $pl++) {
                $plan = Plan::create([
                    'product_id' => $product->id,
                    'name' => "Plan {$pl}",
                    'duration_days' => 30,
                    'capacity' => 5,
                    'price_per_slot' => 20000 * $pl,
                    'open_duration_hours' => 72,
                    'access_type' => AccessType::SHARED_LOGIN,
                    'is_active' => true,
                ]);

                for ($g = 1; $g <= 2; $g++) {
                    $group = Group::create([
                        'code' => "GRP-PERF-{$p}-{$pl}-{$g}",
                        'plan_id' => $plan->id,
                        'creator_user_id' => $admin->id,
                        'status' => GroupStatus::OPEN,
                        'price_snapshot' => 20000 * $pl,
                        'capacity_snapshot' => 5,
                        'duration_days_snapshot' => 30,
                        'access_type_snapshot' => AccessType::SHARED_LOGIN->value,
                        'opened_at' => now()->utc(),
                        'expires_at' => now()->utc()->addHours(24),
                    ]);

                    Order::create([
                        'order_code' => 'ORD-PERF-' . strtoupper(Str::random(8)),
                        'group_id' => $group->id,
                        'user_id' => $customer->id,
                        'status' => OrderStatus::PAID,
                        'payment_method' => PaymentMethod::WALLET,
                        'price_snapshot' => 20000 * $pl,
                        'idempotency_key' => (string) Str::uuid(),
                        'terms_accepted_at' => now()->utc(),
                        'paid_at' => now()->utc(),
                    ]);
                }
            }
        }

        $catalogService = app(CatalogService::class);

        DB::flushQueryLog();
        DB::enableQueryLog();
        $catalogService->getPublishedProducts([], 20);
        $listQueries = count(DB::getQueryLog());

        DB::flushQueryLog();
        $catalogService->getPublishedProductBySlug($firstSlug);
        $showQueries = count(DB::getQueryLog());

        DB::flushQueryLog();
        $catalogService->getPublicSummaryWithSlots();
        $availabilityQueries = count(DB::getQueryLog());
        DB::disableQueryLog();

        // 12 produk x 2 plan x 2 grup = 48 grup; dengan eager-loaded withCount jumlah query harus konstan O(1) <= 8
        $this->assertLessThanOrEqual(8, $listQueries, "N+1 terdeteksi pada getPublishedProducts: {$listQueries} query.");
        $this->assertLessThanOrEqual(8, $showQueries, "N+1 terdeteksi pada getPublishedProductBySlug: {$showQueries} query.");
        $this->assertLessThanOrEqual(8, $availabilityQueries, "N+1 terdeteksi pada getPublicSummaryWithSlots: {$availabilityQueries} query.");
    }

    public function test_public_faqs_includes_general_faqs_and_published_product_faqs_but_hides_draft_product_faqs(): void
    {
        $category = Category::create([
            'name' => 'Utilitas',
            'slug' => 'utilitas-faq',
        ]);

        $publishedProduct = Product::create([
            'category_id' => $category->id,
            'name' => 'Spotify Family FAQ',
            'slug' => 'spotify-family-faq',
            'short_description' => 'Musik bersama',
            'description' => 'Spotify Family resmi',
            'usage_guide' => 'Terima invite email',
            'publish_status' => ProductStatus::PUBLISHED,
        ]);

        $draftProduct = Product::create([
            'category_id' => $category->id,
            'name' => 'Draft Hidden Product',
            'slug' => 'draft-hidden-faq',
            'short_description' => 'Draft',
            'description' => 'Draft',
            'usage_guide' => 'Draft',
            'publish_status' => ProductStatus::DRAFT,
        ]);

        Faq::create([
            'product_id' => null,
            'question' => 'Bagaimana cara bergabung grup umum?',
            'answer' => 'Pilih layanan lalu klik Gabung Grup Ini.',
            'sort_order' => 1,
        ]);

        Faq::create([
            'product_id' => $publishedProduct->id,
            'question' => 'Apakah Spotify memakai alamat yang sama?',
            'answer' => 'Panduan alamat dikirim via Credential Vault.',
            'sort_order' => 2,
        ]);

        Faq::create([
            'product_id' => $draftProduct->id,
            'question' => 'FAQ Draft Tersembunyi',
            'answer' => 'Tidak boleh tampil publik.',
            'sort_order' => 3,
        ]);

        $allFaqsRes = $this->getJson('/api/v1/public/faqs');
        $allFaqsRes->assertStatus(200)
            ->assertJsonPath('status', 'success')
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.product_id', null)
            ->assertJsonPath('data.0.question', 'Bagaimana cara bergabung grup umum?')
            ->assertJsonPath('data.1.product_id', $publishedProduct->id)
            ->assertJsonMissing(['question' => 'FAQ Draft Tersembunyi']);

        $filteredRes = $this->getJson('/api/v1/public/faqs?product=' . $publishedProduct->slug);
        $filteredRes->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.question', 'Apakah Spotify memakai alamat yang sama?');
    }
}