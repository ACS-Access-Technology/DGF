<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AlertRule extends Model
{
    protected $guarded = ["id"];

    protected function casts(): array
    {
        return ["active" => "boolean", "threshold" => "decimal:2"];
    }
}
