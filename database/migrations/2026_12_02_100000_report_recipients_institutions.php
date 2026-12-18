<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Owner request of 02/12/2026: the UGP addresses its report to seven institutions; four of them (Ministère du Plan,
 * Comité de pilotage, Task Force Primature, Agences) have no account and are recorded on the report by their name.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('monthly_report_recipients', function (Blueprint $table) {
            $table->foreignId('user_id')->nullable()->change();
            $table->string('institution')->nullable();
        });
    }

    public function down(): void
    {
        // Left in place on rollback, as in the other DGF migrations (SQLite column changes rebuild tables).
    }
};
