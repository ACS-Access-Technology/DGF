<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Staff extends Model
{
    protected $table = 'staff';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['hired_on' => 'date', 'is_demo' => 'boolean'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
    public function manager(): BelongsTo
    {
        return $this->belongsTo(Staff::class, 'manager_id');
    }
    public function reports(): HasMany
    {
        return $this->hasMany(Staff::class, 'manager_id');
    }
    public function assignments(): HasMany
    {
        return $this->hasMany(StaffAssignment::class);
    }
    public function leaves(): HasMany
    {
        return $this->hasMany(LeaveRequest::class);
    }
    public function trainings(): HasMany
    {
        return $this->hasMany(Training::class);
    }
}
