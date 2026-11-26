<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Alert extends Model
{
    protected $guarded = ["id"];

    protected function casts(): array
    {
        return ["due_on" => "date", "action_due_on" => "date", "reminded_at" => "datetime"];
    }

    public function project()
    {
        return $this->belongsTo(Project::class);
    }

    public function assignee()
    {
        return $this->belongsTo(User::class, 'assignee_id');
    }
}
