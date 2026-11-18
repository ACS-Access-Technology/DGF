<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Vehicle extends Model
{

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['insurance_until' => 'date', 'next_service_on' => 'date', 'is_demo' => 'boolean'];
    }

    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_user_id');
    }
    public function fuel(): HasMany
    {
        return $this->hasMany(FuelEntry::class);
    }
}
