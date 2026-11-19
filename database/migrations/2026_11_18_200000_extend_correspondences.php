<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Courriers (CDC § 5.3, COU-01 à COU-14): reception, dispatch tracking, assignment history. Additive only. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('correspondences', function (Blueprint $table) {
            $table->date('received_on')->nullable()->after('sender');
            $table->string('recipient')->nullable()->after('received_on');
            $table->string('folder')->nullable()->after('refs');
            $table->string('template')->nullable()->after('body');
            $table->string('dispatch_mode')->nullable()->after('sent_at');
            $table->string('dispatch_reference')->nullable()->after('dispatch_mode');
            $table->timestamp('processed_at')->nullable()->after('dispatch_reference');
            $table->foreignId('created_by')->nullable()->after('related_id')->constrained('users')->nullOnDelete();
        });

        Schema::table('correspondence_assignments', function (Blueprint $table) {
            $table->string('structure')->nullable()->after('user_id');
            $table->foreignId('assigned_by')->nullable()->after('structure')->constrained('users')->nullOnDelete();
            $table->timestamp('done_at')->nullable()->after('active');
            $table->text('done_note')->nullable()->after('done_at');
            $table->timestamp('ended_at')->nullable()->after('done_note');
            $table->text('ended_reason')->nullable()->after('ended_at');
            $table->foreignId('replaced_by_id')->nullable()->after('ended_reason')->constrained('correspondence_assignments')->nullOnDelete();
            $table->date('reminded_on')->nullable()->after('replaced_by_id');
        });
    }

    public function down(): void
    {
        Schema::table('correspondence_assignments', function (Blueprint $table) {
            $table->dropForeign(['assigned_by']);
            $table->dropForeign(['replaced_by_id']);
            $table->dropColumn(['structure', 'assigned_by', 'done_at', 'done_note', 'ended_at', 'ended_reason', 'replaced_by_id', 'reminded_on']);
        });
        Schema::table('correspondences', function (Blueprint $table) {
            $table->dropForeign(['created_by']);
            $table->dropColumn(['received_on', 'recipient', 'folder', 'template', 'dispatch_mode', 'dispatch_reference', 'processed_at', 'created_by']);
        });
    }
};
