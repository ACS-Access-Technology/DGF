<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class WorkflowDefinition extends Model
{
    protected $guarded = ["id"];

    public function steps()
    {
        return $this->hasMany(WorkflowStep::class)->orderBy("position");
    }
}
