<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * PRJ-21: the expenditure circuit is followed per expenditure file (one payment request), step by step.
 * Additive only: existing events keep a null reference.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('expenditure_events', function (Blueprint $table) {
            $table->string('reference')->nullable()->after('project_id');
            $table->string('object')->nullable()->after('reference');
            $table->decimal('amount_xof', 20, 2)->nullable()->after('object');
            $table->foreignId('user_id')->nullable()->after('note')->constrained()->nullOnDelete();
            $table->index(['project_id', 'reference']);
        });
    }

    public function down(): void
    {
        Schema::table('expenditure_events', function (Blueprint $table) {
            $table->dropIndex(['project_id', 'reference']);
            $table->dropConstrainedForeignId('user_id');
            $table->dropColumn(['reference', 'object', 'amount_xof']);
        });
    }
};
