<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** UGP monthly report (PROJECT_BASELINE § 7): one per project and month, applied to the shared project record on submission. */
class MonthlyReport extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['submitted_at' => 'datetime', 'is_demo' => 'boolean'];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function submitter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'submitted_by');
    }

    public function document(): BelongsTo
    {
        return $this->belongsTo(Document::class);
    }

    public function blockers(): HasMany
    {
        return $this->hasMany(ProjectBlocker::class);
    }

    public function recipients(): HasMany
    {
        return $this->hasMany(MonthlyReportRecipient::class);
    }
}
