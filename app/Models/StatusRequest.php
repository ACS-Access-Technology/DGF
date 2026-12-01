<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Declared suspension, prorogation or cancellation, applied only once validated (01 § 4.3). */
class StatusRequest extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['effective_on' => 'date', 'new_deadline' => 'date', 'decided_at' => 'datetime', 'opinion_at' => 'datetime'];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function requester(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requested_by');
    }

    public function opinionGiver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'opinion_by');
    }

    public function decider(): BelongsTo
    {
        return $this->belongsTo(User::class, 'decided_by');
    }
}
