<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PrecedentCondition extends Model
{
    protected $guarded = ["id"];

    protected function casts(): array
    {
        return ["due_on" => "date"];
    }
}
