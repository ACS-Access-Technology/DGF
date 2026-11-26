<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Additive fields required by the DSEPPP specifications (docs/specifications): condition categories, payment circuit,
 * market execution, exemption circuit per administration, 12-step expenditure circuit, validated status requests,
 * alert owner and severity, administrator parameters [P]. Nothing existing is dropped or rewritten.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('precedent_conditions', function (Blueprint $table) {
            $table->unsignedTinyInteger('category')->nullable(); // 1 to 6, box 2 of the report
            $table->date('satisfied_on')->nullable();
            $table->foreignId('document_id')->nullable()->constrained()->nullOnDelete();
        });
        Schema::table('financing_agreements', function (Blueprint $table) {
            $table->string('payment_circuit')->nullable(); // national, compte_special, paiement_direct
        });
        Schema::table('markets', function (Blueprint $table) {
            $table->date('service_order_on')->nullable();
            $table->unsignedInteger('contract_days')->nullable();
            $table->decimal('paid_xof', 20, 2)->nullable();
            $table->unsignedInteger('amendments_count')->default(0);
            $table->decimal('amendments_xof', 20, 2)->nullable();
            $table->string('amendment_reason')->nullable();
            $table->text('reserves')->nullable();
            $table->date('reserves_lifted_on')->nullable();
            $table->boolean('local_sme')->default(false);
            $table->boolean('advance_received')->default(false);
            $table->boolean('guarantees_received')->default(false);
            $table->string('current_step')->nullable(); // code of the procurement step in progress (02 § 3.3)
            $table->date('step_started_on')->nullable();
        });
        Schema::table('no_objections', function (Blueprint $table) {
            $table->string('kind')->nullable(); // plan, dao_ptf, dao_dgmp, analyse_ptf, contrat_dgmp, contrat_ptf
        });
        Schema::table('exemptions', function (Blueprint $table) {
            $table->decimal('taxes_xof', 20, 2)->nullable();
            $table->string('holder')->nullable(); // administration holding the file now
            $table->date('held_since')->nullable();
            $table->text('rejection_reason')->nullable();
            $table->date('act_signed_on')->nullable();
            $table->foreignId('act_document_id')->nullable()->constrained('documents')->nullOnDelete();
        });
        Schema::create('exemption_steps', function (Blueprint $table) {
            $table->id();
            $table->foreignId('exemption_id')->constrained()->cascadeOnDelete();
            $table->string('administration');
            $table->date('entered_on');
            $table->date('left_on')->nullable();
            $table->unsignedInteger('max_days')->nullable();
            $table->timestamps();
        });
        Schema::table('expenditure_steps', function (Blueprint $table) {
            $table->string('circuit')->nullable(); // national, ptf
            $table->string('code')->nullable(); // 1, 2, 3, 3a, 3b, 4 … 12
            $table->string('actor')->nullable();
            $table->string('documents')->nullable();
        });
        Schema::table('activities', function (Blueprint $table) {
            $table->decimal('weight', 8, 2)->nullable();
        });
        Schema::create('status_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->string('kind'); // suspension, prorogation, annulation
            $table->text('reason');
            $table->date('effective_on');
            $table->date('new_deadline')->nullable();
            $table->foreignId('document_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('requested_by')->constrained('users');
            $table->string('decision')->nullable(); // validee, rejetee
            $table->text('decision_note')->nullable();
            $table->foreignId('decided_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('decided_at')->nullable();
            $table->timestamps();
        });
        Schema::table('alerts', function (Blueprint $table) {
            $table->string('severity')->nullable(); // information, moyenne, haute, critique
            $table->string('responsible')->nullable();
            $table->date('action_due_on')->nullable();
            $table->string('module')->nullable();
            $table->text('closing_comment')->nullable();
            $table->foreignId('closed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reminded_at')->nullable();
        });
        Schema::create('parameters', function (Blueprint $table) {
            $table->id();
            $table->string('key')->unique();
            $table->string('label');
            $table->string('value')->nullable();
            $table->string('unit')->nullable();
            $table->string('group')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('parameters');
        Schema::dropIfExists('status_requests');
        Schema::dropIfExists('exemption_steps');
        // Added columns are left in place on rollback: SQLite column drops rebuild tables, not worth the risk for a dev rollback.
    }
};
