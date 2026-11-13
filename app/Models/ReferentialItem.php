<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

use Illuminate\Database\Eloquent\SoftDeletes;

class ReferentialItem extends Model
{
    use SoftDeletes;

    protected $guarded = ["id"];

    protected function casts(): array
    {
        return ["valid_from" => "date", "valid_to" => "date", "meta" => "array", "is_demo" => "boolean"];
    }
}
