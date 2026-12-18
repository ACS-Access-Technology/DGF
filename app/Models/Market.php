<?php

namespace App\Models;

use App\Support\Money;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Market extends Model
{
    /** Procurement stages tracked step by step (PPM-03). */
    public const STAGES = ['dao' => 'DAO', 'publication' => 'Publication', 'ouverture' => 'Ouverture des offres', 'evaluation' => 'Évaluation', 'attribution' => 'Attribution', 'approbation' => 'Approbation', 'notification' => 'Notification', 'execution' => 'Exécution'];

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['planned' => 'array', 'actual' => 'array', 'estimated_xof' => 'decimal:2', 'contract_xof' => 'decimal:2', 'is_demo' => 'boolean', 'service_order_on' => 'date', 'reserves_lifted_on' => 'date', 'step_started_on' => 'date', 'local_sme' => 'boolean', 'advance_received' => 'boolean', 'guarantees_received' => 'boolean', 'paid_xof' => 'decimal:2', 'amendments_xof' => 'decimal:2'];
    }

    /**
     * Approval authority computed from the amount (specifications 02 § 3.3): up to 300 M FCFA the technical minister,
     * up to 500 M the DGMP, up to 1 Md the MEFB cabinet, beyond the MEFB minister. Contract amount once known, else the estimate.
     */
    public function approvalAuthority(): string
    {
        $amount = (string) ($this->contract_xof ?? $this->estimated_xof ?? '0');

        return match (true) {
            ! Money::exceeds($amount, '300000000') => 'Ministre technique',
            ! Money::exceeds($amount, '500000000') => 'DGMP',
            ! Money::exceeds($amount, '1000000000') => 'Cabinet du MEFB',
            default => 'Ministre du MEFB',
        };
    }

    /**
     * Execution figures (02 § 4, alert A08): consumed share of the contractual delay, physical and financial progress,
     * and the delay / works gap in points. Tone: rouge beyond the [P] threshold (A08), orange when the works lag the
     * delay below it (proposal, question 31), vert otherwise; null when the delay or the progress is not entered.
     */
    public function execution(?float $threshold): array
    {
        $amount = (string) ($this->contract_xof ?: $this->estimated_xof ?: '0');
        $consumed = $this->service_order_on && $this->contract_days ? round(min(100, $this->service_order_on->diffInDays(now()->startOfDay()) / $this->contract_days * 100), 1) : null;
        $physical = $this->physical_rate !== null ? (float) $this->physical_rate : null;
        $financial = $this->paid_xof !== null ? Money::percent((string) $this->paid_xof, $amount) : null;
        $gap = $consumed !== null && $physical !== null ? round($consumed - $physical, 1) : null;

        return [
            'amount' => (float) $amount, 'consumed' => $consumed, 'physical' => $physical, 'financial' => $financial === null ? null : round((float) $financial, 1), 'gap' => $gap,
            'endOn' => $consumed !== null ? $this->service_order_on->copy()->addDays($this->contract_days)->toDateString() : null,
            'tone' => match (true) {
                $gap === null => null,
                $threshold !== null && $gap > $threshold => 'rouge',
                $gap > 0 => 'orange',
                default => 'vert',
            },
        ];
    }

    public function blockages(): HasMany
    {
        return $this->hasMany(MarketBlockage::class);
    }

    public function visits(): HasMany
    {
        return $this->hasMany(Mission::class);
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function noObjections(): HasMany
    {
        return $this->hasMany(NoObjection::class);
    }
}
