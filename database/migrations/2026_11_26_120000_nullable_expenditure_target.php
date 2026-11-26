<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Steps 5, 7, 9, 10 and 12 of the expenditure circuit have no delay in the report [P]: the target may stay empty (01 § 7.2). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('expenditure_steps', function (Blueprint $table) {
            $table->unsignedInteger('target_days')->nullable()->change();
        });
    }

    public function down(): void
    {
        // Kept nullable: rows without a delay would block the rollback.
    }
};
