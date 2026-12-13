<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $draftKeyExpr = DB::getDriverName() === 'sqlite'
            ? "CASE WHEN status = 'DRAFT' THEN (creator_user_id || ':' || plan_id) ELSE NULL END"
            : "IF(status = 'DRAFT', CONCAT(creator_user_id, ':', plan_id), NULL)";

        Schema::create('groups', function (Blueprint $table) use ($draftKeyExpr) {
            $table->id();
            $table->string('code', 30)->unique();
            $table->foreignId('plan_id')->constrained('plans');
            $table->foreignId('creator_user_id')->constrained('users');
            $table->enum('status', [
                'DRAFT',
                'OPEN',
                'CLOSING',
                'WAITING_CREDENTIALS',
                'ACTIVE',
                'COMPLETED',
                'EXPIRED',
                'CANCELLED',
            ])->default('DRAFT');

            $table->string('draft_key', 100)
                ->nullable()
                ->storedAs($draftKeyExpr)
                ->unique();

            $table->decimal('price_snapshot', 12, 2)->unsigned();
            $table->unsignedInteger('capacity_snapshot');
            $table->unsignedInteger('duration_days_snapshot');
            $table->enum('access_type_snapshot', ['INVITE', 'SHARED_LOGIN']);

            $table->timestamp('opened_at')->nullable();
            $table->timestamp('expires_at')->nullable()->index();
            $table->timestamp('grace_ends_at')->nullable();
            $table->timestamp('full_at')->nullable();
            $table->timestamp('credential_due_at')->nullable()->index();
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable()->index();
            $table->string('cancel_reason', 255)->nullable();
            $table->timestamps();

            $table->index(['status', 'expires_at']);
            $table->index(['status', 'grace_ends_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('groups');
    }
};
