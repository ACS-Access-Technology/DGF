<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Lot P3 (CDC § 5.11 to 5.15): reports, attendance (on top of meetings), internal HR, logistics, IT support.
 * Module 10 (cartography) needs no table: it reads projects and administrative zones.
 */
return new class extends Migration
{
    public function up(): void
    {
        // 11. Reports (RAP)
        Schema::create('reports', function (Blueprint $table) {
            $table->id();
            $table->string('template'); // projet | portefeuille | financier | trimestriel | annuel
            $table->string('title');
            $table->string('period'); // 2026-11 | 2026-T4 | 2026
            $table->foreignId('project_id')->nullable()->constrained()->nullOnDelete();
            $table->json('payload'); // snapshot of the figures at generation time
            $table->text('analysis')->nullable(); // RAP-06 analysis comments
            $table->string('status')->default('brouillon'); // brouillon → soumis → valide | rejete
            $table->text('decision_reason')->nullable();
            $table->foreignId('generated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('validated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('document_id')->nullable()->constrained()->nullOnDelete(); // RAP-09 archive in the GED
            $table->boolean('is_demo')->default(false);
            $table->timestamps();
        });

        // 12. Attendance sheets are validated as a whole (PRE-04)
        Schema::table('meetings', function (Blueprint $table) {
            $table->timestamp('attendance_validated_at')->nullable();
            $table->foreignId('attendance_validated_by')->nullable()->constrained('users')->nullOnDelete();
        });

        // 13. Internal HR (RH) — administrative follow-up only, no payroll (§ 3.3)
        Schema::create('staff', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('registration')->unique();
            $table->string('name');
            $table->string('position');
            $table->string('department');
            $table->foreignId('manager_id')->nullable()->constrained('staff')->nullOnDelete();
            $table->date('hired_on')->nullable();
            $table->unsignedSmallInteger('leave_days_per_year')->default(30);
            $table->boolean('is_demo')->default(false);
            $table->timestamps();
        });
        Schema::create('staff_assignments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('staff_id')->constrained('staff')->cascadeOnDelete();
            $table->string('position');
            $table->string('department');
            $table->date('starts_on');
            $table->date('ends_on')->nullable();
            $table->timestamps();
        });
        Schema::create('leave_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('staff_id')->constrained('staff')->cascadeOnDelete();
            $table->string('kind'); // conge | permission | absence
            $table->date('starts_on');
            $table->date('ends_on');
            $table->unsignedSmallInteger('days');
            $table->string('status')->default('soumise'); // soumise → validee | rejetee
            $table->text('reason')->nullable();
            $table->text('decision_reason')->nullable();
            $table->foreignId('decided_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
        Schema::create('trainings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('staff_id')->constrained('staff')->cascadeOnDelete();
            $table->string('title');
            $table->unsignedSmallInteger('year');
            $table->string('kind')->default('suivie'); // suivie | besoin
            $table->timestamps();
        });

        // 14. Logistics (LOG)
        Schema::create('stock_items', function (Blueprint $table) {
            $table->id();
            $table->string('code')->unique();
            $table->string('label');
            $table->string('unit')->default('unité');
            $table->unsignedInteger('quantity')->default(0);
            $table->unsignedInteger('min_quantity')->default(0);
            $table->timestamps();
        });
        Schema::create('stock_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('stock_item_id')->constrained()->cascadeOnDelete();
            $table->string('kind'); // entree | sortie | inventaire
            $table->integer('quantity');
            $table->string('note')->nullable();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();
        });
        Schema::create('material_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('requester_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('stock_item_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('quantity');
            $table->string('purpose')->nullable();
            $table->string('status')->default('soumise'); // soumise → validee → livree | rejetee
            $table->text('decision_reason')->nullable();
            $table->foreignId('decided_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
        Schema::create('vehicles', function (Blueprint $table) {
            $table->id();
            $table->string('plate')->unique();
            $table->string('model');
            $table->foreignId('assigned_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->date('insurance_until')->nullable();
            $table->date('next_service_on')->nullable();
            $table->unsignedInteger('mileage')->default(0);
            $table->boolean('is_demo')->default(false);
            $table->timestamps();
        });
        Schema::create('fuel_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('vehicle_id')->constrained()->cascadeOnDelete();
            $table->date('filled_on');
            $table->decimal('liters', 8, 2);
            $table->decimal('amount_xof', 14, 2);
            $table->timestamps();
        });

        // 15. IT support (INF)
        Schema::create('equipment', function (Blueprint $table) {
            $table->id();
            $table->string('tag')->unique();
            $table->string('kind'); // poste | portable | imprimante | reseau | ecran
            $table->string('model');
            $table->foreignId('assigned_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('status')->default('en_service'); // en_service | en_panne | stock | reforme
            $table->boolean('is_demo')->default(false);
            $table->timestamps();
        });
        Schema::create('tickets', function (Blueprint $table) {
            $table->id();
            $table->string('number')->unique();
            $table->foreignId('requester_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('equipment_id')->nullable()->constrained('equipment')->nullOnDelete();
            $table->string('category'); // incident | demande | plateforme | materiel | reseau
            $table->string('priority')->default('normale'); // basse | normale | haute | critique
            $table->string('subject');
            $table->text('description');
            $table->string('status')->default('nouveau'); // nouveau → affecte → en_cours → resolu → clos
            $table->foreignId('technician_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('resolved_at')->nullable();
            $table->unsignedTinyInteger('satisfaction')->nullable(); // INF-02, 1 to 5
            $table->timestamps();
        });
        Schema::create('ticket_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('ticket_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('action');
            $table->text('note')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['ticket_events', 'tickets', 'equipment', 'fuel_entries', 'vehicles', 'material_requests', 'stock_movements', 'stock_items', 'trainings', 'leave_requests', 'staff_assignments', 'staff'] as $table) {
            Schema::dropIfExists($table);
        }
        Schema::table('meetings', function (Blueprint $table) {
            $table->dropConstrainedForeignId('attendance_validated_by');
            $table->dropColumn('attendance_validated_at');
        });
        Schema::dropIfExists('reports');
    }
};
