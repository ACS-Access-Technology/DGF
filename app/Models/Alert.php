<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Alert extends Model
{
    protected $guarded = ["id"];

    protected function casts(): array
    {
        return ["due_on" => "date", "action_due_on" => "date", "reminded_at" => "datetime", "escalated_at" => "datetime", "escalation_answered_at" => "datetime"];
    }

    public function project()
    {
        return $this->belongsTo(Project::class);
    }

    public function escalator()
    {
        return $this->belongsTo(User::class, 'escalated_by');
    }

    public function escalationAnswerer()
    {
        return $this->belongsTo(User::class, 'escalation_answered_by');
    }

    public function assignee()
    {
        return $this->belongsTo(User::class, 'assignee_id');
    }
}
