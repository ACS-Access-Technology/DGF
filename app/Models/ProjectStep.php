<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

/** One activity of a life-cycle step of a project (config/dgf.php › phases), followed with its actor and deadline. */
class ProjectStep extends Model
{
    use SoftDeletes;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['due_on' => 'date', 'done_on' => 'date', 'reminded_at' => 'datetime', 'is_demo' => 'boolean'];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function isOpen(): bool
    {
        return ! in_array($this->status, ['fait', 'non_applicable'], true);
    }
}
