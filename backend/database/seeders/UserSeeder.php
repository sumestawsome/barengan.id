<?php

namespace Database\Seeders;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class UserSeeder extends Seeder
{
    /**
     * Seed initial demo users for Barengan.id.
     */
    public function run(): void
    {
        User::updateOrCreate(
            ['email' => 'admin@barengan.id'],
            [
                'name' => 'Admin Barengan',
                'phone' => '081100000001',
                'password' => Hash::make('password123'),
                'role' => UserRole::ADMIN,
                'balance' => 0.00,
            ]
        );

        User::updateOrCreate(
            ['email' => 'budi@barengan.id'],
            [
                'name' => 'Budi Santoso',
                'phone' => '081234567890',
                'password' => Hash::make('password123'),
                'role' => UserRole::CUSTOMER,
                'balance' => 500000.00,
            ]
        );

        User::updateOrCreate(
            ['email' => 'siti@barengan.id'],
            [
                'name' => 'Siti Aminah',
                'phone' => '081298765432',
                'password' => Hash::make('password123'),
                'role' => UserRole::CUSTOMER,
                'balance' => 0.00,
            ]
        );
    }
}
