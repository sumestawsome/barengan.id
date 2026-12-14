<?php

namespace Tests\Feature\Ai;

use App\Contracts\AiClient;
use App\Enums\UserRole;
use App\Models\Product;
use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProductDraftTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        $migrations = [
            'database/migrations/0001_01_01_000000_create_users_table.php',
            'database/migrations/0001_01_01_000001_create_cache_table.php',
            'database/migrations/2026_11_27_123123_create_personal_access_tokens_table.php',
            'database/migrations/2026_12_01_000002_create_categories_table.php',
            'database/migrations/2026_12_01_000003_create_products_table.php',
        ];

        foreach ($migrations as $path) {
            Artisan::call('migrate', ['--path' => $path, '--realpath' => false]);
        }
    }

    public function test_guest_is_rejected_with_401(): void
    {
        $response = $this->postJson('/api/v1/admin/ai/product-draft', [
            'prompt' => 'Buatkan draft produk Canva Pro Team',
        ]);

        $response->assertStatus(401)
            ->assertJsonPath('status', 'error');
    }

    public function test_customer_is_rejected_with_403(): void
    {
        $customer = User::factory()->create([
            'role' => UserRole::CUSTOMER,
        ]);

        Sanctum::actingAs($customer);

        $response = $this->postJson('/api/v1/admin/ai/product-draft', [
            'prompt' => 'Buatkan draft produk Canva Pro Team',
        ]);

        $response->assertStatus(403)
            ->assertJsonPath('status', 'error');
    }

    public function test_admin_with_fake_driver_gets_valid_draft_without_forbidden_keys_or_db_write(): void
    {
        config()->set('ai.driver', 'fake');

        $admin = User::factory()->create([
            'role' => UserRole::ADMIN,
        ]);

        Sanctum::actingAs($admin);

        $response = $this->postJson('/api/v1/admin/ai/product-draft', [
            'prompt' => 'Canva Pro Team',
            'category_name' => 'Desain & Kreatif',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('status', 'success')
            ->assertJsonStructure([
                'status',
                'message',
                'data' => [
                    'name',
                    'slug',
                    'short_description',
                    'description',
                    'usage_guide',
                    'faqs' => [
                        ['question', 'answer'],
                    ],
                    'meta_title',
                    'meta_description',
                ],
                'meta',
                'server_time',
            ]);

        $data = $response->json('data');

        $this->assertCount(3, $data['faqs']);
        $this->assertLessThanOrEqual(180, mb_strlen($data['short_description']));
        $this->assertLessThanOrEqual(60, mb_strlen($data['meta_title']));
        $this->assertLessThanOrEqual(160, mb_strlen($data['meta_description']));
        $this->assertSame('canva-pro-team', $data['slug']);

        foreach (['price', 'price_per_slot', 'capacity', 'duration_days', 'open_duration_hours', 'access_type', 'publish_status', 'status'] as $forbidden) {
            $this->assertArrayNotHasKey($forbidden, $data);
        }

        $this->assertSame(0, Product::query()->count());
    }

    public function test_guardrail_strips_forbidden_keys_and_fences_from_llm_output(): void
    {
        $admin = User::factory()->create([
            'role' => UserRole::ADMIN,
        ]);

        Sanctum::actingAs($admin);

        $this->app->instance(AiClient::class, new class implements AiClient
        {
            public function complete(string $systemPrompt, string $userPrompt, array $options = []): string
            {
                return <<<'JSON'
```json
{
  "name": "CapCut Pro Kreator",
  "slug": "CapCut Pro Kreator!!",
  "short_description": "Editing video profesional tanpa watermark untuk kreator konten media sosial setiap hari.",
  "description": "Nikmati fitur editing AI CapCut Pro lewat patungan resmi Barengan.id.",
  "usage_guide": "1. Bayar order.\n2. Buka Credential Vault.",
  "faqs": [
    {"question": "Q1?", "answer": "A1"},
    {"question": "Q2?", "answer": "A2"},
    {"question": "Q3?", "answer": "A3"},
    {"question": "Q4?", "answer": "A4"}
  ],
  "meta_title": "Patungan CapCut Pro Kreator Murah dan Resmi di Barengan.id 2026",
  "meta_description": "Gabung patungan CapCut Pro aman dan terjamin.",
  "price": 25000,
  "price_per_slot": 25000,
  "capacity": 5,
  "duration_days": 30,
  "open_duration_hours": 72,
  "access_type": "SHARED_LOGIN",
  "publish_status": "PUBLISHED",
  "status": "PUBLISHED"
}
```
JSON;
            }
        });

        $response = $this->postJson('/api/v1/admin/ai/product-draft', [
            'prompt' => 'Buatkan draft produk CapCut Pro untuk kreator video TikTok',
        ]);

        $response->assertStatus(200);
        $data = $response->json('data');

        $this->assertSame('capcut-pro-kreator', $data['slug']);
        $this->assertCount(3, $data['faqs']);
        $this->assertLessThanOrEqual(60, mb_strlen($data['meta_title']));

        foreach (['price', 'price_per_slot', 'capacity', 'duration_days', 'open_duration_hours', 'access_type', 'publish_status', 'status'] as $forbidden) {
            $this->assertArrayNotHasKey($forbidden, $data);
        }

        $this->assertSame(0, Product::query()->count());
    }

    public function test_invalid_prompt_returns_422_and_malformed_ai_json_returns_502(): void
    {
        $admin = User::factory()->create([
            'role' => UserRole::ADMIN,
        ]);

        Sanctum::actingAs($admin);

        $invalidPrompt = $this->postJson('/api/v1/admin/ai/product-draft', [
            'prompt' => 'abc',
        ]);
        $invalidPrompt->assertStatus(422)
            ->assertJsonPath('status', 'error');

        $this->app->instance(AiClient::class, new class implements AiClient
        {
            public function complete(string $systemPrompt, string $userPrompt, array $options = []): string
            {
                return 'ini bukan json';
            }
        });

        $badJson = $this->postJson('/api/v1/admin/ai/product-draft', [
            'prompt' => 'Buatkan draft Spotify Family resmi',
        ]);

        $badJson->assertStatus(502)
            ->assertJsonPath('status', 'error');
    }
}
