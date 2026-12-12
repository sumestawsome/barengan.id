<?php

namespace Tests\Feature\Auth;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AuthTest extends TestCase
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
            'database/migrations/2026_12_01_000012_create_complaints_table.php',
        ];

        foreach ($migrations as $path) {
            Artisan::call('migrate', ['--path' => $path, '--realpath' => false]);
        }
    }

    public function test_user_can_register_and_role_is_forced_to_customer(): void
    {
        $response = $this->postJson('/api/v1/auth/register', [
            'name' => 'Budi Santoso',
            'email' => 'budi@example.com',
            'phone' => '081234567890',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'role' => 'admin',
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.user.email', 'budi@example.com')
            ->assertJsonPath('data.user.role', 'customer')
            ->assertJsonStructure([
                'status',
                'message',
                'data' => [
                    'token',
                    'user' => ['id', 'name', 'email', 'role', 'balance'],
                ],
                'meta',
                'server_time',
            ]);

        $this->assertDatabaseHas('users', [
            'email' => 'budi@example.com',
            'role' => UserRole::CUSTOMER->value,
        ]);
    }

    public function test_register_validation_error_returns_422(): void
    {
        $response = $this->postJson('/api/v1/auth/register', [
            'name' => '',
            'email' => 'bukan-email',
            'password' => '123',
        ]);

        $response->assertStatus(422)
            ->assertJsonPath('status', 'error')
            ->assertJsonValidationErrors(['name', 'email', 'password']);
    }

    public function test_user_can_login_fetch_profile_and_logout(): void
    {
        $user = User::factory()->create([
            'email' => 'customer@barengan.id',
            'password' => Hash::make('password123'),
            'role' => UserRole::CUSTOMER,
        ]);

        $badLogin = $this->postJson('/api/v1/auth/login', [
            'email' => 'customer@barengan.id',
            'password' => 'salah-password',
        ]);

        $badLogin->assertStatus(401)
            ->assertJsonPath('status', 'error');

        $login = $this->postJson('/api/v1/auth/login', [
            'email' => 'customer@barengan.id',
            'password' => 'password123',
        ]);

        $login->assertStatus(200)
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.user.id', $user->id);

        $token = $login->json('data.token');

        $me = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/v1/auth/me');

        $me->assertStatus(200)
            ->assertJsonPath('data.email', 'customer@barengan.id');

        $logout = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/v1/auth/logout');

        $logout->assertStatus(200)
            ->assertJsonPath('status', 'success');

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_customer_is_forbidden_from_accessing_admin_routes_with_403(): void
    {
        $customer = User::factory()->create([
            'role' => UserRole::CUSTOMER,
        ]);

        Sanctum::actingAs($customer);

        $this->getJson('/api/v1/admin/dashboard')
            ->assertStatus(403)
            ->assertJsonPath('status', 'error')
            ->assertJsonPath('errors.code', 'ROLE_FORBIDDEN');

        $this->postJson('/api/v1/admin/categories', [
            'name' => 'Kategori Ilegal',
        ])->assertStatus(403);

        $this->getJson('/api/v1/admin/audit-logs')
            ->assertStatus(403);
    }

    public function test_guest_is_rejected_with_401_and_admin_can_access_admin_routes(): void
    {
        $this->getJson('/api/v1/admin/dashboard')
            ->assertStatus(401)
            ->assertJsonPath('status', 'error');

        $admin = User::factory()->create([
            'role' => UserRole::ADMIN,
        ]);

        Sanctum::actingAs($admin);

        $this->getJson('/api/v1/admin/categories')
            ->assertStatus(200)
            ->assertJsonPath('status', 'success');
    }
}