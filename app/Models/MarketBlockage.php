<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

/** Blockage of a market in execution, reported by the UGP and handled by the DSEPPP (request of 27/11/2026). */
class MarketBlockage extends Model
{
    use SoftDeletes;

    public const KINDS = [
        'chantier_arrete' => 'Chantier arrêté',
        'materiel_non_livre' => 'Matériel non livré',
        'entreprise_difficulte' => 'Entreprise en difficulté',
        'probleme_terrain' => 'Problème de terrain',
        'autre' => 'Autre',
    ];

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['resolved_at' => 'datetime', 'is_demo' => 'boolean'];
    }

    public function market(): BelongsTo
    {
        return $this->belongsTo(Market::class);
    }

    public function reporter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reported_by');
    }

    public function document(): BelongsTo
    {
        return $this->belongsTo(Document::class);
    }
}
