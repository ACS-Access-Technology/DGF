<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Ptba extends Model
{
    protected $guarded = ["id"];

    public function activities()
    {
        return $this->hasMany(Activity::class);
    }
}
