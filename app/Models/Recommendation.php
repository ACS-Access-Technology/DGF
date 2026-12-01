<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Recommendation extends Model
{
    protected $guarded = ["id"];

    protected function casts(): array
    {
        return ["due_on" => "date"];
    }

    /** PROJECT_BASELINE § 6: every recommendation carries a unique reference, given at creation. */
    protected static function booted(): void
    {
        static::created(function (self $r) {
            if (! $r->reference) {
                $r->forceFill(['reference' => self::referenceFor($r)])->saveQuietly();
            }
        });
    }

    public static function referenceFor(self $r): string
    {
        return sprintf('REC-%s-%04d', $r->created_at?->format('Y') ?? now()->format('Y'), $r->id);
    }

    public function mission(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(Mission::class);
    }

    public function project(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(Project::class);
    }
}
