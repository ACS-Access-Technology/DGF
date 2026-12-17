<?php

namespace Tests\Unit;

use App\Support\Money;
use PHPUnit\Framework\TestCase;

/** Full amounts group the thousands with a dot: 1.522.544.433 */
class MoneyFormatTest extends TestCase
{
    public function test_a_full_amount_groups_thousands_with_dots(): void
    {
        $this->assertSame('1.522.544.433,00 FCFA', Money::format('1522544433'));
        $this->assertSame('-12.450,50 FCFA', Money::format('-12450.5'));
        $this->assertSame('0,00', Money::format('0', ''));
    }
}
