<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Alert extends Model
{
    protected $guarded = ["id"];

    protected function casts(): array
    {
        return ["due_on" => "date"];
    }

    public function project()
    {
        return $this->belongsTo(Project::class);
    }
}
