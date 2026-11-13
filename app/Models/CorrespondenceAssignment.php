<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CorrespondenceAssignment extends Model
{
    protected $guarded = ["id"];

    protected function casts(): array
    {
        return ["due_on" => "date", "active" => "boolean"];
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
