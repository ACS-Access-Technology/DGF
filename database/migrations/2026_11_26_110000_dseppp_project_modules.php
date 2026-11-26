<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Maturity checklist (01 § 5.6), circuit of each expenditure file (01 § 7), closure checklists and owners (01 § 5.7). Additive. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('projects', function (Blueprint $table) {
            $table->json('maturity')->nullable();
        });
        Schema::table('expenditure_events', function (Blueprint $table) {
            $table->string('circuit')->nullable(); // national, ptf
            $table->string('outcome')->nullable(); // franchie, differee, rejetee
        });
        Schema::table('closure_checks', function (Blueprint $table) {
            $table->json('checklist')->nullable();
            $table->string('responsible')->nullable();
        });
    }

    public function down(): void
    {
        // Additive columns kept on rollback (SQLite column drops rebuild tables).
    }
};
