<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('orders', function (Blueprint $table) {
            $table->id();
            $table->string('order_code', 35)->unique();
            $table->foreignId('group_id')->constrained('groups');
            $table->foreignId('user_id')->constrained('users');
            $table->enum('status', [
                'AWAITING_PAYMENT',
                'PENDING_VERIFICATION',
                'REVISION_REQUIRED',
                'PAID',
                'ACTIVE',
                'COMPLETED',
                'CANCELLED',
                'REFUNDED',
            ])->default('AWAITING_PAYMENT');

            $table->string('active_slot_key', 100)
                ->nullable()
                ->storedAs("IF(status IN ('AWAITING_PAYMENT','PENDING_VERIFICATION','REVISION_REQUIRED','PAID','ACTIVE'), CONCAT(group_id, ':', user_id), NULL)")
                ->unique();

            $table->enum('payment_method', ['BANK_TRANSFER', 'WALLET']);
            $table->decimal('price_snapshot', 12, 2)->unsigned();
            $table->string('idempotency_key', 100)->unique();

            $table->timestamp('hold_expires_at')->nullable()->index();
            $table->timestamp('revision_expires_at')->nullable()->index();
            $table->unsignedTinyInteger('rejection_count')->default(0);

            $table->string('invite_email', 150)->nullable();
            $table->enum('invite_status', ['PENDING', 'SENT', 'FAILED'])->nullable();
            $table->string('profile_label', 80)->nullable();

            $table->timestamp('terms_accepted_at');
            $table->timestamp('paid_at')->nullable();
            $table->string('cancel_reason', 255)->nullable();
            $table->timestamps();

            $table->index(['group_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('orders');
    }
};