<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     * [SHARED-LOCKED] BE-1 & BE-2 mengisi seeder di file domain masing-masing.
     */
    public function run(): void
    {
        $this->call([
            UserSeeder::class, // [LEADER]
            // CategorySeeder::class,         // [BE-1]
            // ProductPlanFaqSeeder::class,   // [BE-1]
            // GroupOrderSeeder::class,       // [BE-2]
            // WalletCredentialSeeder::class, // [BE-2]
        ]);
    }
}
