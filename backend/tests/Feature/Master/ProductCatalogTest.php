<?php

namespace Tests\Feature\Master;

use App\Enums\AccessType;
use App\Enums\GroupStatus;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\Category;
use App\Models\Faq;
use App\Models\Group;
use App\Models\Plan;
use App\Models\Product;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProductCatalogTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        $migrations = [
            'database/migrations/0001_01_01_000000_create_users_table.php',
            'database/migrations/0001_01_01_000001_create_cache_table.php',
            'database/migrations/2026_11_27_123123_create_personal_access_tokens_table.php',
            'database/migrations/2026_12_01_000001_create_audit_logs_table.php',
            'database/migrations/2026_12_01_000002_create_categories_table.php',
            'database/migrations/2026_12_01_000003_create_products_table.php',
            'database/migrations/2026_12_01_000004_create_plans_table.php',
            'database/migrations/2026_12_01_000005_create_faqs_table.php',
        ];

        foreach ($migrations as $path) {
            Artisan::call('migrate', ['--path' => $path, '--realpath' => false]);
        }

        if (! Schema::hasTable('groups')) {
            Schema::create('groups', function (Blueprint $table) {
                $table->id();
                $table->string('code')->unique();
                $table->foreignId('plan_id')->constrained()->cascadeOnDelete();
                $table->foreignId('creator_user_id')->nullable();
                $table->string('status')->default('OPEN');
                $table->decimal('price_snapshot', 12, 2)->default(0);
                $table->unsignedInteger('capacity_snapshot')->default(1);
                $table->unsignedInteger('duration_days_snapshot')->default(30);
                $table->string('access_type_snapshot')->default('INVITE');
                $table->timestamp('opened_at')->nullable();
                $table->timestamp('expires_at')->nullable();
                $table->timestamp('full_at')->nullable();
                $table->timestamp('credential_due_at')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('orders')) {
            Schema::create('orders', function (Blueprint $table) {
                $table->id();
                $table->string('order_code')->nullable();
                $table->foreignId('group_id')->constrained()->cascadeOnDelete();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->string('status')->default('AWAITING_PAYMENT');
                $table->timestamp('hold_expires_at')->nullable();
                $table->timestamps();
            });
        }
    }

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

        Group::create([
            'code' => 'GRP-NOT-001',
            'plan_id' => $plan->id,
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
}