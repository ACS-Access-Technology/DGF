<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Lot P2 (CDC § 5.6 to 5.9): procurement and no-objection opinions, tax exemptions and State counterpart,
 * missions and recommendations, meetings and decisions. Every record hangs off an existing project.
 */
return new class extends Migration
{
    public function up(): void
    {
        // 6. Procurement (PPM)
        Schema::create('markets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->string('reference')->unique();
            $table->string('title');
            $table->string('procedure'); // nationale | ptf
            $table->string('method')->nullable(); // AOO, AOR, consultation…
            $table->decimal('estimated_xof', 20, 2)->default(0);
            $table->decimal('contract_xof', 20, 2)->nullable();
            $table->string('contractor')->nullable();
            $table->string('stage')->default('dao'); // dao → publication → ouverture → evaluation → attribution → approbation → notification → execution
            $table->json('planned')->nullable(); // stage => date
            $table->json('actual')->nullable(); // stage => date
            $table->unsignedSmallInteger('physical_rate')->nullable();
            $table->text('blockage')->nullable();
            $table->boolean('is_demo')->default(false);
            $table->timestamps();
        });
        Schema::create('no_objections', function (Blueprint $table) {
            $table->id();
            $table->foreignId('market_id')->constrained()->cascadeOnDelete();
            $table->string('authority'); // DGMP | PTF
            $table->string('subject');
            $table->date('requested_on');
            $table->date('answered_on')->nullable();
            $table->string('decision')->nullable(); // favorable | defavorable | reserve
            $table->unsignedSmallInteger('target_days')->default(21);
            $table->timestamps();
        });

        // 7. Exemptions and State counterpart (EXO)
        Schema::create('exemptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->foreignId('market_id')->nullable()->constrained()->nullOnDelete();
            $table->string('reference')->unique();
            $table->string('nature'); // fiscale | douaniere
            $table->string('administration'); // MEFB | DGI | DGD
            $table->decimal('amount_xof', 20, 2)->default(0);
            $table->json('checklist'); // [{label, done}]
            $table->string('status')->default('constitution'); // constitution → transmis → instruction → approuve | rejete
            $table->date('submitted_on')->nullable();
            $table->date('decided_on')->nullable();
            $table->unsignedSmallInteger('max_days')->default(30);
            $table->boolean('is_demo')->default(false);
            $table->timestamps();
        });
        Schema::create('counterpart_lines', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('year');
            $table->unsignedTinyInteger('month');
            $table->decimal('need_xof', 20, 2)->default(0); // from the PTBA
            $table->decimal('budgeted_xof', 20, 2)->default(0); // budget allocation
            $table->decimal('mobilized_xof', 20, 2)->default(0); // effectively mobilised
            $table->timestamps();
            $table->unique(['project_id', 'year', 'month']);
        });

        // 8. Missions (MIS)
        Schema::create('missions', function (Blueprint $table) {
            $table->id();
            $table->string('order_number')->nullable()->unique();
            $table->string('object');
            $table->string('kind'); // appui | supervision | revue | terrain
            $table->string('location');
            $table->date('starts_on');
            $table->date('ends_on');
            $table->decimal('budget_xof', 20, 2)->default(0);
            $table->decimal('actual_cost_xof', 20, 2)->nullable();
            $table->string('status')->default('planifiee'); // planifiee → soumise → validee → en_cours → realisee | annulee
            $table->foreignId('requested_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('validated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('report')->nullable();
            $table->boolean('is_demo')->default(false);
            $table->timestamps();
        });
        Schema::create('mission_project', function (Blueprint $table) {
            $table->foreignId('mission_id')->constrained()->cascadeOnDelete();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->primary(['mission_id', 'project_id']);
        });
        Schema::create('mission_user', function (Blueprint $table) {
            $table->foreignId('mission_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->primary(['mission_id', 'user_id']);
        });
        Schema::table('recommendations', function (Blueprint $table) {
            $table->foreignId('mission_id')->nullable()->constrained()->nullOnDelete();
            $table->string('priority')->default('normale');
            $table->text('evidence')->nullable();
        });

        // 9. Meetings and governance bodies (REU)
        Schema::create('meetings', function (Blueprint $table) {
            $table->id();
            $table->string('body'); // comite_technique | comite_pilotage | revue_portefeuille | journee_nationale | reunion
            $table->string('title');
            $table->dateTime('starts_at');
            $table->string('room')->nullable();
            $table->foreignId('project_id')->nullable()->constrained()->nullOnDelete();
            $table->text('agenda')->nullable();
            $table->text('minutes')->nullable();
            $table->string('status')->default('planifiee'); // planifiee → convoquee → tenue → cloturee
            $table->string('checkin_token', 40)->unique();
            $table->boolean('is_demo')->default(false);
            $table->timestamps();
        });
        Schema::create('meeting_decisions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('meeting_id')->constrained()->cascadeOnDelete();
            $table->string('label');
            $table->string('responsible')->nullable();
            $table->date('due_on')->nullable();
            $table->string('status')->default('a_faire'); // a_faire | en_cours | realisee
            $table->timestamps();
        });
        // 12. Attendance belongs to meetings (PRE)
        Schema::create('attendances', function (Blueprint $table) {
            $table->id();
            $table->foreignId('meeting_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name');
            $table->string('organization')->nullable();
            $table->string('method')->default('compte'); // compte | qr | manuscrite
            $table->timestamp('signed_at')->nullable();
            $table->timestamps();
            $table->unique(['meeting_id', 'name']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('attendances');
        Schema::dropIfExists('meeting_decisions');
        Schema::dropIfExists('meetings');
        Schema::table('recommendations', function (Blueprint $table) {
            $table->dropConstrainedForeignId('mission_id');
            $table->dropColumn(['priority', 'evidence']);
        });
        Schema::dropIfExists('mission_user');
        Schema::dropIfExists('mission_project');
        Schema::dropIfExists('missions');
        Schema::dropIfExists('counterpart_lines');
        Schema::dropIfExists('exemptions');
        Schema::dropIfExists('no_objections');
        Schema::dropIfExists('markets');
    }
};
