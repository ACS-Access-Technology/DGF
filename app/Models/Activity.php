<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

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

    public function ptba(): BelongsTo
    {
        return $this->belongsTo(Ptba::class);
    }
}
