<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CorrespondenceAssignment extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['due_on' => 'date', 'active' => 'boolean', 'done_at' => 'datetime', 'ended_at' => 'datetime', 'reminded_on' => 'date'];
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function assigner()
    {
        return $this->belongsTo(User::class, 'assigned_by');
    }

    public function correspondence()
    {
        return $this->belongsTo(Correspondence::class);
    }
}
