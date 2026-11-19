<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Correspondence extends Model
{
    use SoftDeletes;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'refs' => 'array',
            'acknowledged_at' => 'datetime',
            'sent_at' => 'datetime',
            'processed_at' => 'datetime',
            'received_on' => 'date',
            'is_demo' => 'boolean',
        ];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function type(): BelongsTo
    {
        return $this->belongsTo(ReferentialItem::class, 'type_id');
    }

    public function assignments(): HasMany
    {
        return $this->hasMany(CorrespondenceAssignment::class);
    }

    public function workflow(): BelongsTo
    {
        return $this->belongsTo(WorkflowInstance::class, 'workflow_instance_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /** COU-07: the mail this one answers or follows up, and the mails that answer it. */
    public function related(): BelongsTo
    {
        return $this->belongsTo(self::class, 'related_id');
    }

    public function replies(): HasMany
    {
        return $this->hasMany(self::class, 'related_id');
    }

    public function comments()
    {
        return $this->morphMany(Comment::class, 'commentable');
    }
}
