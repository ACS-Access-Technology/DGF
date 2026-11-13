<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class JobRun extends Model
{
    protected $guarded = ["id"];

    protected function casts(): array
    {
        return ["ran_at" => "datetime"];
    }
}
