<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Exemption extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['checklist' => 'array', 'submitted_on' => 'date', 'decided_on' => 'date', 'held_since' => 'date', 'act_signed_on' => 'date', 'amount_xof' => 'decimal:2', 'taxes_xof' => 'decimal:2', 'is_demo' => 'boolean'];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function market(): BelongsTo
    {
        return $this->belongsTo(Market::class);
    }

    /** The administrations' visas on this single shared file, in circuit order. */
    public function reviews(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(ExemptionReview::class)->orderBy('position');
    }

    public function blockers(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(ProjectBlocker::class);
    }

    /** EXO-03: every required document must be present before transmission. */
    public function isComplete(): bool
    {
        return collect($this->checklist)->every(fn ($item) => ! empty($item['done']));
    }

    /** EXO-02: under instruction beyond the maximum processing delay. */
    public function isLate(): bool
    {
        return $this->submitted_on !== null && $this->decided_on === null && $this->submitted_on->diffInDays(now()) > $this->max_days;
    }
}
