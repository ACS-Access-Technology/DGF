<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Final appreciation and the UGP members actually assessed. Both are entered, never computed. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('cadre_evaluations', function (Blueprint $table) {
            $table->string('final_score')->nullable()->after('improvements');
            $table->json('members')->nullable()->after('cadre_name');
        });
    }

    public function down(): void
    {
        Schema::table('cadre_evaluations', function (Blueprint $table) {
            $table->dropColumn(['final_score', 'members']);
        });
    }
};
