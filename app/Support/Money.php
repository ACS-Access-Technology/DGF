<?php

namespace App\Support;

use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;

class Money
{
    public static function exceeds(string $cumulative, string $ceiling): bool
    {
        return BigDecimal::of($cumulative)->isGreaterThan(BigDecimal::of($ceiling));
    }

    public static function add(string $left, string $right): string
    {
        return (string) BigDecimal::of($left)->plus($right);
    }

    public static function sub(string $left, string $right): string
    {
        return (string) BigDecimal::of($left)->minus($right);
    }

    public static function convert(string $amount, string $rate): string
    {
        return (string) BigDecimal::of($amount)->multipliedBy($rate)->toScale(2, RoundingMode::HALF_UP);
    }

    public static function format(string $amount, string $currency = 'FCFA'): string
    {
        $scaled = BigDecimal::of($amount)->toScale(2, RoundingMode::HALF_UP);
        $negative = $scaled->isNegative();
        [$whole, $fraction] = array_pad(explode('.', (string) $scaled->abs()), 2, '00');
        $whole = preg_replace('/\B(?=(\d{3})+(?!\d))/', '.', $whole) ?: '0';

        return ($negative ? '-' : '').$whole.','.$fraction.($currency === '' ? '' : ' '.$currency);
    }

    public static function percent(string $part, string $whole): ?string
    {
        if (BigDecimal::of($whole)->isZero()) {
            return null;
        }

        return (string) BigDecimal::of($part)
            ->multipliedBy(100)
            ->dividedBy($whole, 2, RoundingMode::HALF_UP);
    }
}
