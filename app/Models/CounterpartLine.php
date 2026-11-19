<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CounterpartLine extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['need_xof' => 'decimal:2', 'budgeted_xof' => 'decimal:2', 'mobilized_xof' => 'decimal:2'];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }
}
