<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class NoObjection extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['requested_on' => 'date', 'answered_on' => 'date'];
    }

    public function market(): BelongsTo
    {
        return $this->belongsTo(Market::class);
    }

    /** Days elapsed (until answer, or until today while pending). */
    public function elapsedDays(): int
    {
        return (int) $this->requested_on->diffInDays($this->answered_on ?? now()->startOfDay());
    }

    /** PPM-04: pending beyond the target delay (21 days by default). */
    public function isLate(): bool
    {
        return $this->answered_on === null && $this->elapsedDays() > $this->target_days;
    }
}
