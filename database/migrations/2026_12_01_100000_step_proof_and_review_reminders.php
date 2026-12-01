<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Owner request of 01/12/2026: an activity is declared done only with its supporting document, and the administrations
 * awaited on an exemption file can be reminded (count and date of the last reminder). Additive only.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('project_steps', function (Blueprint $table) {
            $table->foreignId('document_id')->nullable()->after('status')->constrained()->nullOnDelete();
        });
        Schema::table('exemption_reviews', function (Blueprint $table) {
            $table->timestamp('reminded_at')->nullable();
            $table->unsignedInteger('reminders')->default(0);
        });
    }

    public function down(): void
    {
        Schema::table('project_steps', function (Blueprint $table) {
            $table->dropConstrainedForeignId('document_id');
        });
        Schema::table('exemption_reviews', function (Blueprint $table) {
            $table->dropColumn(['reminded_at', 'reminders']);
        });
    }
};
