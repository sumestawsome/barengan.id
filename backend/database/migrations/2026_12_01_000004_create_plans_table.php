<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('plans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')
                ->constrained('products')
                ->cascadeOnDelete();
            $table->string('name', 100);
            $table->unsignedInteger('duration_days');
            $table->unsignedInteger('capacity');
            $table->decimal('price_per_slot', 12, 2)->unsigned();
            $table->unsignedInteger('open_duration_hours')->default(72);
            $table->enum('access_type', ['INVITE', 'SHARED_LOGIN']);
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('plans');
    }
};