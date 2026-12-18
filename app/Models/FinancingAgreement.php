<?php

namespace App\Models;

use App\Support\Money;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class FinancingAgreement extends Model
{
    protected $guarded = ['id'];

    /** Signature creates the six precedent conditions (01 § 5.4, acceptance criterion 6). */
    protected static function booted(): void
    {
        static::saved(fn (FinancingAgreement $agreement) => $agreement->signed_on && \App\Services\ProjectRules::ensureConditions($agreement));
    }

    protected function casts(): array
    {
        return [
            'amount_original' => 'decimal:2',
            'signed_on' => 'date',
            'effective_on' => 'date',
            'disbursement_deadline' => 'date',
            'closing_on' => 'date',
            'is_counterpart' => 'boolean',
            'is_demo' => 'boolean',
        ];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function donor(): BelongsTo
    {
        return $this->belongsTo(ReferentialItem::class, 'donor_id');
    }

    public function amendments(): HasMany
    {
        return $this->hasMany(Amendment::class);
    }

    public function disbursements(): HasMany
    {
        return $this->hasMany(Disbursement::class);
    }

    public function conditions(): HasMany
    {
        return $this->hasMany(PrecedentCondition::class);
    }

    public function ceiling(): string
    {
        $delta = $this->amendments()->where('kind', 'avenant')->sum('amount_delta');

        return Money::add((string) $this->amount_original, (string) $delta);
    }

    public function disbursedOriginal(): string
    {
        $sum = $this->disbursements()->where('kind', 'disbursement')->sum('amount_original');

        return (string) $sum;
    }
}
