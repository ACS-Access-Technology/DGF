<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Disbursement extends Model
{
    protected $guarded = ["id"];

    protected function casts(): array
    {
        return [
            "amount_original" => "decimal:2",
            "rate" => "decimal:6",
            "amount_xof" => "decimal:2",
            "rate_date" => "date",
            "happened_on" => "date",
            "source_locked" => "boolean",
            "is_demo" => "boolean",
        ];
    }
}
