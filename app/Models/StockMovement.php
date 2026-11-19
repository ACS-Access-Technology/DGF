<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class StockMovement extends Model
{

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [];
    }

    public function item(): BelongsTo
    {
        return $this->belongsTo(StockItem::class, 'stock_item_id');
    }
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
