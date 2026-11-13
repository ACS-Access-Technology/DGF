<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ExpenditureEvent extends Model
{
    protected $guarded = ["id"];

    protected function casts(): array
    {
        return ["happened_at" => "datetime"];
    }
}
