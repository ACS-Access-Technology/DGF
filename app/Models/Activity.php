<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Activity extends Model
{
    protected $guarded = ["id"];

    protected function casts(): array
    {
        return [
            "due_on" => "date",
            "forecast_amount" => "decimal:2",
            "actual_amount" => "decimal:2",
            "physical_rate" => "decimal:2",
        ];
    }
}
