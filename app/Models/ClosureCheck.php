<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ClosureCheck extends Model
{
    protected $guarded = ["id"];

    protected function casts(): array
    {
        return ["validated_at" => "datetime", "checklist" => "array"];
    }
}
