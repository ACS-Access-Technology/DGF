<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class FuelEntry extends Model
{

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['filled_on' => 'date', 'liters' => 'decimal:2', 'amount_xof' => 'decimal:2'];
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }
}
