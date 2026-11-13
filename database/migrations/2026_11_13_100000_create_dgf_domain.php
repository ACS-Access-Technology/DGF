<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('status')->default('active');
            $table->boolean('is_demo')->default(false);
            $table->text('two_factor_secret')->nullable();
            $table->timestamp('two_factor_confirmed_at')->nullable();
        });

        Schema::create('password_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('password');
            $table->timestamps();
        });

        Schema::create('role_assignments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('role_code');
            $table->string('scope_type')->default('global');
            $table->unsignedBigInteger('scope_id')->nullable();
            $table->date('starts_on')->nullable();
            $table->date('ends_on')->nullable();
            $table->foreignId('delegated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('access_requests', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('email');
            $table->string('role_code');
            $table->string('scope_type')->default('global');
            $table->unsignedBigInteger('scope_id')->nullable();
            $table->text('motivation')->nullable();
            $table->string('status')->default('pending');
            $table->foreignId('decided_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('decision_reason')->nullable();
            $table->timestamps();
        });

        Schema::create('referential_items', function (Blueprint $table) {
            $table->id();
            $table->string('type');
            $table->string('code');
            $table->string('label');
            $table->date('valid_from')->nullable();
            $table->date('valid_to')->nullable();
            $table->json('meta')->nullable();
            $table->boolean('is_demo')->default(false);
            $table->timestamps();
            $table->softDeletes();
            $table->unique(['type', 'code']);
        });

        Schema::create('exchange_rates', function (Blueprint $table) {
            $table->id();
            $table->string('currency_code');
            $table->decimal('rate', 18, 6);
            $table->date('effective_on');
            $table->boolean('is_demo')->default(false);
            $table->timestamps();
        });

        Schema::create('programmes', function (Blueprint $table) {
            $table->id();
            $table->string('code')->unique();
            $table->string('name');
            $table->boolean('is_demo')->default(false);
            $table->timestamps();
        });

        Schema::create('projects', function (Blueprint $table) {
            $table->id();
            $table->string('code')->unique();
            $table->string('title');
            $table->text('description')->nullable();
            $table->text('objectives')->nullable();
            $table->foreignId('programme_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('ministry_id')->constrained('referential_items');
            $table->foreignId('ugp_id')->nullable()->constrained('referential_items')->nullOnDelete();
            $table->foreignId('sector_id')->nullable()->constrained('referential_items')->nullOnDelete();
            $table->json('zone_ids')->nullable();
            $table->decimal('total_cost_xof', 20, 2)->nullable();
            $table->date('starts_on')->nullable();
            $table->date('ends_on')->nullable();
            $table->foreignId('responsible_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('status')->default('en_maturation');
            $table->string('priority')->nullable();
            $table->timestamp('validated_at')->nullable();
            $table->foreignId('validated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('reopen_reason')->nullable();
            $table->text('lessons')->nullable();
            $table->foreignId('completion_document_id')->nullable();
            $table->boolean('is_demo')->default(false);
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('stakeholders', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('role')->nullable();
            $table->string('contact')->nullable();
            $table->string('organization')->nullable();
            $table->timestamps();
        });

        Schema::create('financing_agreements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->foreignId('donor_id')->constrained('referential_items');
            $table->string('reference');
            $table->string('financing_type')->nullable();
            $table->string('currency_code');
            $table->decimal('amount_original', 20, 2);
            $table->date('signed_on')->nullable();
            $table->date('effective_on')->nullable();
            $table->date('disbursement_deadline')->nullable();
            $table->date('closing_on')->nullable();
            $table->text('financial_conditions')->nullable();
            $table->boolean('is_counterpart')->default(false);
            $table->boolean('is_demo')->default(false);
            $table->timestamps();
        });

        Schema::create('amendments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('financing_agreement_id')->constrained()->cascadeOnDelete();
            $table->string('kind');
            $table->decimal('amount_delta', 20, 2)->default(0);
            $table->date('new_deadline')->nullable();
            $table->text('reason');
            $table->date('signed_on')->nullable();
            $table->timestamps();
        });

        Schema::create('disbursements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('financing_agreement_id')->constrained()->cascadeOnDelete();
            $table->string('kind');
            $table->string('method')->nullable();
            $table->decimal('amount_original', 20, 2);
            $table->string('currency_code');
            $table->decimal('rate', 18, 6);
            $table->date('rate_date');
            $table->decimal('amount_xof', 20, 2);
            $table->date('happened_on');
            $table->string('source')->default('manual');
            $table->boolean('source_locked')->default(false);
            $table->boolean('is_demo')->default(false);
            $table->timestamps();
        });

        Schema::create('expenditure_steps', function (Blueprint $table) {
            $table->id();
            $table->unsignedInteger('position');
            $table->string('name');
            $table->unsignedInteger('target_days')->default(0);
            $table->boolean('is_demo')->default(false);
            $table->timestamps();
        });

        Schema::create('expenditure_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->foreignId('expenditure_step_id')->constrained()->cascadeOnDelete();
            $table->timestamp('happened_at')->nullable();
            $table->text('note')->nullable();
            $table->timestamps();
        });

        Schema::create('precedent_conditions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('financing_agreement_id')->constrained()->cascadeOnDelete();
            $table->string('kind')->default('condition');
            $table->string('title');
            $table->string('responsible')->nullable();
            $table->date('due_on')->nullable();
            $table->string('status')->default('ouverte');
            $table->timestamps();
        });

        Schema::create('ptbas', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('year');
            $table->unsignedInteger('version')->default(1);
            $table->string('status')->default('brouillon');
            $table->timestamps();
        });

        Schema::create('activities', function (Blueprint $table) {
            $table->id();
            $table->foreignId('ptba_id')->constrained()->cascadeOnDelete();
            $table->foreignId('parent_id')->nullable()->constrained('activities')->nullOnDelete();
            $table->string('title');
            $table->string('responsible')->nullable();
            $table->date('due_on')->nullable();
            $table->decimal('forecast_amount', 20, 2)->default(0);
            $table->decimal('actual_amount', 20, 2)->default(0);
            $table->decimal('physical_rate', 5, 2)->nullable();
            $table->timestamps();
        });

        Schema::create('logical_indicators', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('baseline')->nullable();
            $table->decimal('target', 20, 2)->nullable();
            $table->decimal('actual', 20, 2)->nullable();
            $table->timestamps();
        });

        Schema::create('recommendations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->string('source');
            $table->string('label');
            $table->string('responsible')->nullable();
            $table->date('due_on')->nullable();
            $table->string('status')->default('non_demarree');
            $table->timestamps();
        });

        Schema::create('project_risks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->string('nature');
            $table->string('severity')->default('moyenne');
            $table->string('responsible')->nullable();
            $table->text('action')->nullable();
            $table->date('due_on')->nullable();
            $table->boolean('suspension_risk')->default(false);
            $table->timestamps();
        });

        Schema::create('closure_checks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->string('component');
            $table->timestamp('validated_at')->nullable();
            $table->foreignId('validated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->unique(['project_id', 'component']);
        });

        Schema::create('project_reports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->string('period');
            $table->text('body');
            $table->string('status')->default('depose');
            $table->foreignId('submitted_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('validated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->nullable()->constrained()->nullOnDelete();
            $table->string('category');
            $table->string('title');
            $table->string('folder');
            $table->string('confidentiality')->default('interne');
            $table->string('keywords')->nullable();
            $table->unsignedInteger('retention_years')->nullable();
            $table->string('archive_state')->default('courant');
            $table->string('scan_status')->default('controle_simule');
            $table->string('share_token')->nullable()->unique();
            $table->timestamp('share_until')->nullable();
            $table->timestamp('validated_at')->nullable();
            $table->boolean('is_demo')->default(false);
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('document_versions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('document_id')->constrained()->cascadeOnDelete();
            $table->string('version_label');
            $table->string('original_name');
            $table->string('stored_name');
            $table->string('path');
            $table->string('mime')->nullable();
            $table->unsignedBigInteger('size')->default(0);
            $table->string('hash', 64);
            $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::table('projects', function (Blueprint $table) {
            $table->foreign('completion_document_id')->references('id')->on('documents')->nullOnDelete();
        });

        Schema::create('workflow_definitions', function (Blueprint $table) {
            $table->id();
            $table->string('code')->unique();
            $table->string('name');
            $table->string('module');
            $table->timestamps();
        });

        Schema::create('workflow_steps', function (Blueprint $table) {
            $table->id();
            $table->foreignId('workflow_definition_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('position');
            $table->string('role_code');
            $table->unsignedInteger('target_days')->default(5);
            $table->timestamps();
        });

        Schema::create('workflow_instances', function (Blueprint $table) {
            $table->id();
            $table->foreignId('workflow_definition_id')->constrained();
            $table->string('subject_type');
            $table->unsignedBigInteger('subject_id');
            $table->unsignedInteger('current_position')->default(1);
            $table->string('status')->default('en_cours');
            $table->timestamps();
        });

        Schema::create('workflow_actions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('workflow_instance_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('action');
            $table->text('reason')->nullable();
            $table->foreignId('reassigned_to')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('correspondences', function (Blueprint $table) {
            $table->id();
            $table->string('direction');
            $table->string('number')->unique();
            $table->foreignId('type_id')->nullable()->constrained('referential_items')->nullOnDelete();
            $table->string('sender')->nullable();
            $table->string('subject');
            $table->foreignId('project_id')->nullable()->constrained()->nullOnDelete();
            $table->string('priority')->default('normale');
            $table->string('confidentiality')->default('standard');
            $table->json('refs')->nullable();
            $table->text('body')->nullable();
            $table->string('status')->default('enregistre');
            $table->timestamp('acknowledged_at')->nullable();
            $table->timestamp('sent_at')->nullable();
            $table->foreignId('workflow_instance_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('related_id')->nullable()->constrained('correspondences')->nullOnDelete();
            $table->boolean('is_demo')->default(false);
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('correspondence_assignments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('correspondence_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->text('instruction')->nullable();
            $table->date('due_on')->nullable();
            $table->boolean('active')->default(true);
            $table->timestamps();
        });

        Schema::create('indicators', function (Blueprint $table) {
            $table->id();
            $table->string('code')->unique();
            $table->string('label');
            $table->string('dimension');
            $table->text('definition');
            $table->text('formula');
            $table->string('unit');
            $table->string('periodicity')->default('mensuelle');
            $table->string('source');
            $table->string('improvement')->default('hausse');
            $table->decimal('alert_threshold', 8, 2)->nullable();
            $table->boolean('calculable')->default(true);
            $table->timestamps();
        });

        Schema::create('indicator_values', function (Blueprint $table) {
            $table->id();
            $table->foreignId('indicator_id')->constrained()->cascadeOnDelete();
            $table->string('period');
            $table->string('scope_type');
            $table->unsignedBigInteger('scope_id')->nullable();
            $table->decimal('value', 20, 2)->nullable();
            $table->string('note')->nullable();
            $table->timestamp('calculated_at');
            $table->timestamps();
            $table->unique(['indicator_id', 'period', 'scope_type', 'scope_id'], 'indicator_values_unique');
        });

        Schema::create('alert_rules', function (Blueprint $table) {
            $table->id();
            $table->string('code')->unique();
            $table->string('label');
            $table->unsignedInteger('lead_days')->default(0);
            $table->decimal('threshold', 8, 2)->nullable();
            $table->string('channel')->default('plateforme');
            $table->boolean('active')->default(true);
            $table->timestamps();
        });

        Schema::create('alerts', function (Blueprint $table) {
            $table->id();
            $table->string('code');
            $table->string('subject');
            $table->text('message');
            $table->string('status')->default('nouvelle');
            $table->foreignId('project_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('assignee_id')->nullable()->constrained('users')->nullOnDelete();
            $table->date('due_on')->nullable();
            $table->timestamps();
            $table->unique(['code', 'project_id']);
        });

        Schema::create('comments', function (Blueprint $table) {
            $table->id();
            $table->morphs('commentable');
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->text('body');
            $table->timestamps();
        });

        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('action');
            $table->string('auditable_type')->nullable();
            $table->unsignedBigInteger('auditable_id')->nullable();
            $table->json('before')->nullable();
            $table->json('after')->nullable();
            $table->string('ip', 45)->nullable();
            $table->timestamps();
        });

        Schema::create('announcements', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->text('body');
            $table->boolean('active')->default(false);
            $table->timestamps();
        });

        Schema::create('job_runs', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('status');
            $table->text('message')->nullable();
            $table->timestamp('ran_at');
            $table->timestamps();
        });

        Schema::create('notifications', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('type');
            $table->morphs('notifiable');
            $table->text('data');
            $table->timestamp('read_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('notifications');
        Schema::dropIfExists('job_runs');
        Schema::dropIfExists('announcements');
        Schema::dropIfExists('audit_logs');
        Schema::dropIfExists('comments');
        Schema::dropIfExists('alerts');
        Schema::dropIfExists('alert_rules');
        Schema::dropIfExists('indicator_values');
        Schema::dropIfExists('indicators');
        Schema::dropIfExists('correspondence_assignments');
        Schema::dropIfExists('correspondences');
        Schema::dropIfExists('workflow_actions');
        Schema::dropIfExists('workflow_instances');
        Schema::dropIfExists('workflow_steps');
        Schema::dropIfExists('workflow_definitions');
        Schema::table('projects', function (Blueprint $table) {
            $table->dropForeign(['completion_document_id']);
        });
        Schema::dropIfExists('document_versions');
        Schema::dropIfExists('documents');
        Schema::dropIfExists('project_reports');
        Schema::dropIfExists('closure_checks');
        Schema::dropIfExists('project_risks');
        Schema::dropIfExists('recommendations');
        Schema::dropIfExists('logical_indicators');
        Schema::dropIfExists('activities');
        Schema::dropIfExists('ptbas');
        Schema::dropIfExists('precedent_conditions');
        Schema::dropIfExists('expenditure_events');
        Schema::dropIfExists('expenditure_steps');
        Schema::dropIfExists('disbursements');
        Schema::dropIfExists('amendments');
        Schema::dropIfExists('financing_agreements');
        Schema::dropIfExists('stakeholders');
        Schema::dropIfExists('projects');
        Schema::dropIfExists('programmes');
        Schema::dropIfExists('exchange_rates');
        Schema::dropIfExists('referential_items');
        Schema::dropIfExists('access_requests');
        Schema::dropIfExists('role_assignments');
        Schema::dropIfExists('password_histories');
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['status', 'is_demo', 'two_factor_secret', 'two_factor_confirmed_at']);
        });
    }
};
