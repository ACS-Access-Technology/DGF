<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Visa of one administration on the shared exemption file (PROJECT_BASELINE § 5 C). */
class ExemptionReview extends Model
{
    public const STATUSES = ['en_attente' => 'En attente', 'vise' => 'Visé', 'complement' => 'Complément demandé', 'rejete' => 'Rejeté'];

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['acted_at' => 'datetime'];
    }

    public function exemption(): BelongsTo
    {
        return $this->belongsTo(Exemption::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
