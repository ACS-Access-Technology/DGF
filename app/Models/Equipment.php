<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Equipment extends Model
{
    protected $table = 'equipment';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['is_demo' => 'boolean'];
    }

    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_user_id');
    }
    public function tickets(): HasMany
    {
        return $this->hasMany(Ticket::class);
    }
}
