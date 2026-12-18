<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Owner request of 01/12/2026: an internal UGP disbursement request to the DGF is not a drawdown and not a disbursement.
 * The DGF alone transmits the official request to the funding partner and records the confirmed disbursement separately.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('disbursement_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->foreignId('financing_agreement_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('requested_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('document_id')->nullable()->constrained()->nullOnDelete();
            $table->decimal('amount_original', 20, 2);
            $table->string('currency_code', 3);
            $table->string('purpose');
            $table->string('period')->nullable();
            $table->text('comment')->nullable();
            $table->string('status')->default('brouillon');
            $table->foreignId('decided_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('decided_at')->nullable();
            $table->boolean('is_demo')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('disbursement_requests');
    }
};
