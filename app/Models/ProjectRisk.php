<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ProjectRisk extends Model
{
    protected $guarded = ["id"];

    protected function casts(): array
    {
        return ["due_on" => "date", "suspension_risk" => "boolean"];
    }
}
