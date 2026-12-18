<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PrecedentCondition extends Model
{
    protected $guarded = ["id"];

    protected function casts(): array
    {
        return ["due_on" => "date", "satisfied_on" => "date"];
    }

    public function agreement(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(FinancingAgreement::class, 'financing_agreement_id');
    }
}
