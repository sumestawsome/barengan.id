<?php

namespace Database\Seeders;

use App\Models\Category;
use Illuminate\Database\Seeder;

class CategorySeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $categories = [
            [
                'name' => 'Desain',
                'slug' => 'desain',
                'icon' => 'Palette',
            ],
            [
                'name' => 'Streaming',
                'slug' => 'streaming',
                'icon' => 'Tv',
            ],
            [
                'name' => 'Musik',
                'slug' => 'musik',
                'icon' => 'Music',
            ],
            [
                'name' => 'AI Productivity',
                'slug' => 'ai-productivity',
                'icon' => 'Sparkles',
            ],
        ];

        foreach ($categories as $category) {
            Category::updateOrCreate(
                ['slug' => $category['slug']],
                $category
            );
        }
    }
}