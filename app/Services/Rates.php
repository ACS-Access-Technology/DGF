<?php

namespace App\Services;

use App\Models\ExchangeRate;
use Illuminate\Validation\ValidationException;

class Rates
{
    public static function at(string $currency, string $date): array
    {
        if ($currency === 'XOF') {
            return ['rate' => '1', 'date' => $date];
        }

        $row = ExchangeRate::query()
            ->where('currency_code', $currency)
            ->whereDate('effective_on', '<=', $date)
            ->orderByDesc('effective_on')
            ->first();

        if (! $row) {
            throw ValidationException::withMessages([
                'rate' => "Aucun taux {$currency} n'est enregistré au {$date}.",
            ]);
        }

        return ['rate' => (string) $row->rate, 'date' => $row->effective_on->toDateString()];
    }
}
