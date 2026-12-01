<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Step follow-up (owner request of 30/11/2026): every activity of the seven life-cycle steps of a project, with the actor
 * in charge, the deadline, the status and the reminders sent.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::hasTable('project_steps') || Schema::create('project_steps', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('phase'); // index in config('dgf.phases')
            $table->unsignedSmallInteger('position')->default(0);
            $table->string('label');
            $table->string('actor')->nullable(); // key of config('dgf.step_actors')
            $table->string('responsible')->nullable();
            $table->date('due_on')->nullable();
            $table->date('done_on')->nullable();
            $table->string('status')->default('a_faire');
            $table->timestamp('reminded_at')->nullable();
            $table->unsignedSmallInteger('reminders')->default(0);
            $table->boolean('is_demo')->default(false);
            $table->timestamps();
            $table->softDeletes();
            $table->index(['project_id', 'phase']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('project_steps');
    }
};
