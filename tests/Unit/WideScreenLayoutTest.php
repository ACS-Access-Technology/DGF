<?php

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

/** The presentation screen is a PC monitor. A laptop (under 1600px) keeps the current column. */
class WideScreenLayoutTest extends TestCase
{
    public function test_monitor_widths_fill_the_page_and_tighten_the_gaps(): void
    {
        $css = file_get_contents(dirname(__DIR__, 2).'/resources/css/app.css');

        $this->assertStringContainsString('@media (min-width: 1600px)', $css);
        $this->assertStringContainsString('.max-w-\\[1400px\\]', $css);
        $this->assertStringContainsString('max-width: none', $css);
        $this->assertStringContainsString('gap: 0.5rem', $css);
    }

    public function test_large_screens_align_the_dashboard_and_unwrap_the_tabs(): void
    {
        $dashboard = file_get_contents(dirname(__DIR__, 2).'/resources/js/pages/dashboard.tsx');
        $alerts = file_get_contents(dirname(__DIR__, 2).'/resources/js/pages/alertes/index.tsx');
        $tabs = file_get_contents(dirname(__DIR__, 2).'/resources/js/components/dgf/form.tsx');
        $money = file_get_contents(dirname(__DIR__, 2).'/resources/js/lib/dgf.ts');

        $this->assertStringContainsString('items-stretch', $dashboard);
        $this->assertStringContainsString('fill className="h-full"', $dashboard);
        $this->assertStringNotContainsString('foldable', $alerts);
        $show = file_get_contents(dirname(__DIR__, 2).'/resources/js/pages/projets/show.tsx');
        $financing = substr($show, (int) strpos($show, 'function Financing('), 500);
        $this->assertMatchesRegularExpression('/function Financing\(\{[^}]*\bchildren\b/s', $financing);
        $this->assertStringContainsString('min-[1600px]:flex-wrap', $tabs);
        $this->assertStringContainsString("replace(/\\B(?=(\\d{3})+(?!\\d))/g, '.')", $money);
    }

    public function test_the_initial_agreement_title_stays_inside_its_card(): void
    {
        $form = file_get_contents(dirname(__DIR__, 2).'/resources/js/pages/projets/form.tsx');

        $this->assertStringContainsString('>Convention initiale</h2>', $form);
        $this->assertStringNotContainsString('<legend', $form);
        $this->assertStringContainsString('min-[1600px]:col-span-2', $form);
    }
}
