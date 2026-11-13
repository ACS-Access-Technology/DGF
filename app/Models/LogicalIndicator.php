<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class LogicalIndicator extends Model
{
    protected $guarded = ["id"];

    protected function casts(): array
    {
        return ["target" => "decimal:2", "actual" => "decimal:2"];
    }
}
