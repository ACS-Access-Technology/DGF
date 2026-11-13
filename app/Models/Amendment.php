<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Amendment extends Model
{
    protected $guarded = ["id"];

    protected function casts(): array
    {
        return ["amount_delta" => "decimal:2", "signed_on" => "date", "new_deadline" => "date"];
    }
}
