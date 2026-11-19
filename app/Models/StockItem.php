<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class StockItem extends Model
{

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [];
    }

    public function movements(): HasMany
    {
        return $this->hasMany(StockMovement::class);
    }
}
