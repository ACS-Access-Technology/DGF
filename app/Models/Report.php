<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Report extends Model
{

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['payload' => 'array', 'is_demo' => 'boolean'];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }
    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'generated_by');
    }
    public function validator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'validated_by');
    }
    public function document(): BelongsTo
    {
        return $this->belongsTo(Document::class);
    }
}
