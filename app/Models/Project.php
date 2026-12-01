<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Project extends Model
{
    use SoftDeletes;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'starts_on' => 'date',
            'ends_on' => 'date',
            'validated_at' => 'datetime',
            'zone_ids' => 'array',
            'maturity' => 'array',
            'is_demo' => 'boolean',
            'total_cost_xof' => 'decimal:2',
        ];
    }

    public function isLocked(): bool
    {
        return $this->validated_at !== null;
    }

    public function programme(): BelongsTo
    {
        return $this->belongsTo(Programme::class);
    }

    public function ministry(): BelongsTo
    {
        return $this->belongsTo(ReferentialItem::class, 'ministry_id');
    }

    public function ugp(): BelongsTo
    {
        return $this->belongsTo(ReferentialItem::class, 'ugp_id');
    }

    public function sector(): BelongsTo
    {
        return $this->belongsTo(ReferentialItem::class, 'sector_id');
    }

    public function responsible(): BelongsTo
    {
        return $this->belongsTo(User::class, 'responsible_user_id');
    }

    public function agreements(): HasMany
    {
        return $this->hasMany(FinancingAgreement::class);
    }

    public function stakeholders(): HasMany
    {
        return $this->hasMany(Stakeholder::class);
    }

    public function ptbas(): HasMany
    {
        return $this->hasMany(Ptba::class);
    }

    public function logicalIndicators(): HasMany
    {
        return $this->hasMany(LogicalIndicator::class);
    }

    public function recommendations(): HasMany
    {
        return $this->hasMany(Recommendation::class);
    }

    public function risks(): HasMany
    {
        return $this->hasMany(ProjectRisk::class);
    }

    public function closureChecks(): HasMany
    {
        // order of the specification: operational, financial, administrative (01 § 5.7)
        return $this->hasMany(ClosureCheck::class)->orderByRaw("case component when 'operationnel' then 1 when 'financier' then 2 else 3 end");
    }

    public function reports(): HasMany
    {
        return $this->hasMany(ProjectReport::class);
    }

    public function documents(): HasMany
    {
        return $this->hasMany(Document::class);
    }

    public function markets(): HasMany
    {
        return $this->hasMany(Market::class);
    }

    public function exemptions(): HasMany
    {
        return $this->hasMany(Exemption::class);
    }

    public function blockers(): HasMany
    {
        return $this->hasMany(ProjectBlocker::class);
    }

    public function monthlyReports(): HasMany
    {
        return $this->hasMany(MonthlyReport::class);
    }

    public function counterpartLines(): HasMany
    {
        return $this->hasMany(CounterpartLine::class);
    }

    public function missions(): \Illuminate\Database\Eloquent\Relations\BelongsToMany
    {
        return $this->belongsToMany(Mission::class);
    }

    public function meetings(): HasMany
    {
        return $this->hasMany(Meeting::class);
    }

    public function steps(): HasMany
    {
        return $this->hasMany(ProjectStep::class)->orderBy('phase')->orderBy('position');
    }

    public function comments()
    {
        return $this->morphMany(Comment::class, 'commentable');
    }
}
