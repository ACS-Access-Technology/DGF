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

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function noObjections(): HasMany
    {
        return $this->hasMany(NoObjection::class);
    }
}
