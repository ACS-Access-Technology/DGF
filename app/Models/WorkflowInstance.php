<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class WorkflowInstance extends Model
{
    protected $guarded = ["id"];

    public function definition()
    {
        return $this->belongsTo(WorkflowDefinition::class, "workflow_definition_id");
    }

    public function actions()
    {
        return $this->hasMany(WorkflowAction::class);
    }
}
