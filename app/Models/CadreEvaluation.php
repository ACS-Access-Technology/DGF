<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CadreEvaluation extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['members' => 'array', 'finalized_at' => 'datetime', 'is_demo' => 'boolean'];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function evaluator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'evaluator_id');
    }

    public function lines(): HasMany
    {
        return $this->hasMany(CadreEvaluationLine::class);
    }

    public function recommendations(): HasMany
    {
        return $this->hasMany(Recommendation::class);
    }
}
