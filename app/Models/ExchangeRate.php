<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ExchangeRate extends Model
{
    protected $guarded = ["id"];

    protected function casts(): array
    {
        return ["effective_on" => "date", "rate" => "decimal:6", "is_demo" => "boolean"];
    }
}
