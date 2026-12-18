<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Owner request of 01/12/2026: report recipients, declarations and UGP evaluations.
 * Recommendations stay in the existing register; an evaluation only points at the ones it created.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('monthly_report_recipients', function (Blueprint $table) {
            $table->id();
            $table->foreignId('monthly_report_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('kind'); // principal | copie
            $table->string('organization');
            $table->timestamps();
            $table->unique(['monthly_report_id', 'user_id']);
        });

        Schema::create('declarations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->string('type');
            $table->string('title');
            $table->string('period', 7)->nullable();
            $table->text('body')->nullable();
            $table->string('status')->default('brouillon');
            $table->text('comment')->nullable();
            $table->foreignId('document_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('declared_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('submitted_at')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->boolean('is_demo')->default(false);
            $table->timestamps();
        });

        Schema::create('cadre_evaluations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->string('period', 7);
            $table->string('cadre_name')->nullable();
            $table->string('ugp_label')->nullable();
            $table->text('observations')->nullable();
            $table->text('improvements')->nullable();
            $table->text('ugp_response')->nullable();
            $table->string('status')->default('brouillon');
            $table->foreignId('document_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('evaluator_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('finalized_at')->nullable();
            $table->boolean('is_demo')->default(false);
            $table->timestamps();
        });

        Schema::create('cadre_evaluation_lines', function (Blueprint $table) {
            $table->id();
            $table->foreignId('cadre_evaluation_id')->constrained()->cascadeOnDelete();
            $table->string('criterion');
            $table->string('score')->nullable();
            $table->text('comment')->nullable();
            $table->timestamps();
        });

        Schema::table('recommendations', function (Blueprint $table) {
            $table->foreignId('cadre_evaluation_id')->nullable()->after('project_id')->constrained()->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('recommendations', function (Blueprint $table) {
            $table->dropConstrainedForeignId('cadre_evaluation_id');
        });
        Schema::dropIfExists('cadre_evaluation_lines');
        Schema::dropIfExists('cadre_evaluations');
        Schema::dropIfExists('declarations');
        Schema::dropIfExists('monthly_report_recipients');
    }
};
