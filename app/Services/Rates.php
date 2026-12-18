<?php

namespace App\Services;

use App\Models\ExchangeRate;
use Illuminate\Validation\ValidationException;

class Rates
{
    /** Rate in force at a date. Memoised per request and per (currency, date): pages ask it once per agreement. */
    public static function at(string $currency, string $date): array
    {
        return once(fn () => self::lookup($currency, $date));
    }

    private static function lookup(string $currency, string $date): array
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
