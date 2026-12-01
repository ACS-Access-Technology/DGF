<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Market follow-up (request of 27/11/2026): blockages reported by the UGP to the DSEPPP, and field visits
 * programmed on a market (a mission with the market, the « DSEPPP associée » box and the visit photos).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('market_blockages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('market_id')->constrained()->cascadeOnDelete();
            $table->string('kind');
            $table->text('description');
            $table->foreignId('document_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('reported_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('status')->default('signale'); // signale | leve
            $table->text('resolution')->nullable();
            $table->foreignId('resolved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('resolved_at')->nullable();
            $table->boolean('is_demo')->default(false);
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::table('missions', function (Blueprint $table) {
            $table->foreignId('market_id')->nullable()->constrained()->nullOnDelete();
            $table->boolean('dseppp_associated')->default(false);
            $table->json('photos')->nullable(); // document ids of the visit photos
        });
    }

    public function down(): void
    {
        Schema::table('missions', function (Blueprint $table) {
            $table->dropConstrainedForeignId('market_id');
            $table->dropColumn(['dseppp_associated', 'photos']);
        });
        Schema::dropIfExists('market_blockages');
    }
};
