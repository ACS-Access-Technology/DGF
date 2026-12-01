<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Mission extends Model
{
    public const STATUSES = ['planifiee' => 'Planifiée', 'soumise' => 'Ordre soumis', 'validee' => 'Validée', 'en_cours' => 'En cours', 'realisee' => 'Réalisée', 'annulee' => 'Annulée'];

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['starts_on' => 'date', 'ends_on' => 'date', 'budget_xof' => 'decimal:2', 'actual_cost_xof' => 'decimal:2', 'is_demo' => 'boolean', 'dseppp_associated' => 'boolean', 'photos' => 'array'];
    }

    public function market(): BelongsTo
    {
        return $this->belongsTo(Market::class);
    }

    public function projects(): BelongsToMany
    {
        return $this->belongsToMany(Project::class);
    }

    public function participants(): BelongsToMany
    {
        return $this->belongsToMany(User::class);
    }

    public function recommendations(): HasMany
    {
        return $this->hasMany(Recommendation::class);
    }

    public function requester(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requested_by');
    }
}
