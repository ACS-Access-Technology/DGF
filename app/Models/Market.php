<?php

namespace App\Models;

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

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function noObjections(): HasMany
    {
        return $this->hasMany(NoObjection::class);
    }
}
