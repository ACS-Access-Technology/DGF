<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Static mock-up integration (30/11/2026, hypotheses Q35 and Q36): an alert can be escalated to the DSEPPP hierarchy,
 * which records the follow-up given; a prorogation request receives a reasoned opinion before its decision.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('alerts', function (Blueprint $table) {
            $table->timestamp('escalated_at')->nullable();
            $table->foreignId('escalated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('escalation_note')->nullable();
            $table->text('escalation_answer')->nullable();
            $table->foreignId('escalation_answered_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('escalation_answered_at')->nullable();
        });
        Schema::table('status_requests', function (Blueprint $table) {
            $table->string('opinion')->nullable(); // favorable, defavorable
            $table->text('opinion_note')->nullable();
            $table->foreignId('opinion_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('opinion_at')->nullable();
        });
    }

    public function down(): void
    {
        // Added columns are left in place on rollback, as in the other DGF migrations (SQLite column drops rebuild tables).
    }
};
