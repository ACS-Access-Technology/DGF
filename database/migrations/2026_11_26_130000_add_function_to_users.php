<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Function of a person (e.g. « Responsable passation des marchés – UGP Santé de proximité »): named owners of
 * recommendations, PTBA activities and conditions are people with an account, who receive the reminders.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('function')->nullable()->after('name');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('function');
        });
    }
};
