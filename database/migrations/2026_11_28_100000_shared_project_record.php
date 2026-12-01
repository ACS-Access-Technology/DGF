<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * PROJECT_BASELINE (28/11/2026): UGP monthly reports, blockers raised on an ANO or an exemption file, the visas of the
 * administrations on one shared exemption file, and the reference of recommendations.
 */
return new class extends Migration
{
    public function up(): void
    {
        // tolerant of a partial earlier run (SQLite DDL is not transactional)
        Schema::hasTable('monthly_reports') || Schema::create('monthly_reports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->string('period', 7); // YYYY-MM
            $table->text('difficulties')->nullable();
            $table->foreignId('document_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('submitted_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('submitted_at')->nullable();
            $table->boolean('is_demo')->default(false);
            $table->timestamps();
            $table->unique(['project_id', 'period']);
        });

        // tolerant of a partial earlier run (SQLite DDL is not transactional)
        Schema::hasTable('project_blockers') || Schema::create('project_blockers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->string('kind'); // ano | exoneration
            $table->foreignId('no_objection_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('exemption_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('monthly_report_id')->nullable()->constrained()->nullOnDelete();
            $table->text('description');
            $table->foreignId('document_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('reported_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('status')->default('ouvert'); // ouvert | leve
            $table->text('resolution')->nullable();
            $table->foreignId('resolved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('resolved_at')->nullable();
            $table->boolean('is_demo')->default(false);
            $table->timestamps();
        });

        // tolerant of a partial earlier run (SQLite DDL is not transactional)
        Schema::hasTable('exemption_reviews') || Schema::create('exemption_reviews', function (Blueprint $table) {
            $table->id();
            $table->foreignId('exemption_id')->constrained()->cascadeOnDelete();
            $table->string('administration');
            $table->unsignedTinyInteger('position');
            $table->string('status')->default('en_attente'); // en_attente | vise | complement | rejete
            $table->text('comment')->nullable();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamp('acted_at')->nullable();
            $table->timestamps();
            $table->unique(['exemption_id', 'administration']);
        });

        // `priority` already exists (2026_11_13_200000); only the unique reference is added
        Schema::hasColumn('recommendations', 'reference') || Schema::table('recommendations', function (Blueprint $table) {
            $table->string('reference')->nullable()->unique();
        });
    }

    public function down(): void
    {
        Schema::table('recommendations', function (Blueprint $table) {
            $table->dropUnique(['reference']);
            $table->dropColumn('reference');
        });
        Schema::dropIfExists('exemption_reviews');
        Schema::dropIfExists('project_blockers');
        Schema::dropIfExists('monthly_reports');
    }
};
