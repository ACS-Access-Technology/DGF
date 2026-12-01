<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Blocker raised by the UGP on a pending ANO or an exemption file (PROJECT_BASELINE § 7-8); lifted when its cause is answered. */
class ProjectBlocker extends Model
{
    public const KINDS = ['ano' => 'ANO en attente', 'exoneration' => 'Dossier d’exonération bloqué'];

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['resolved_at' => 'datetime', 'is_demo' => 'boolean'];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function noObjection(): BelongsTo
    {
        return $this->belongsTo(NoObjection::class);
    }

    public function exemption(): BelongsTo
    {
        return $this->belongsTo(Exemption::class);
    }

    public function reporter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reported_by');
    }
}
