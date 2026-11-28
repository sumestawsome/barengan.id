<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('wallet_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users');
            $table->foreignId('order_id')->nullable()->constrained('orders');
            $table->enum('type', [
                'TOPUP',
                'CHECKOUT_DEBIT',
                'REFUND',
                'PAYMENT_CREDIT',
                'ADJUSTMENT',
            ])->index();
            $table->enum('direction', ['CREDIT', 'DEBIT']);
            $table->enum('status', ['PENDING', 'POSTED', 'REJECTED'])->default('POSTED')->index();
            $table->decimal('amount', 12, 2)->unsigned();
            $table->decimal('balance_after', 12, 2)->unsigned();
            $table->string('idempotency_key', 120)->unique();
            $table->string('note', 255)->nullable();
            $table->foreignId('verified_by')->nullable()->constrained('users');
            $table->timestamp('verified_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('wallet_transactions');
    }
};