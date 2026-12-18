<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Owner request of 01/12/2026: a DRF carries its three pieces, and the DGF release records the disbursement. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('disbursement_requests', function (Blueprint $table) {
            $table->json('attachments')->nullable()->after('document_id');
            $table->foreignId('disbursement_id')->nullable()->after('attachments')->constrained('disbursements')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('disbursement_requests', function (Blueprint $table) {
            $table->dropConstrainedForeignId('disbursement_id');
            $table->dropColumn('attachments');
        });
    }
};
