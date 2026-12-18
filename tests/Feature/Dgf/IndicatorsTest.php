<?php

namespace Tests\Feature\Dgf;

use App\Models\IndicatorValue;
use App\Models\Project;
use App\Models\User;
use App\Support\Access;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class IndicatorsTest extends TestCase
{
    use RefreshDatabase;

    private function as(string $email): self
    {
        return $this->actingAs(User::query()->where('email', $email)->firstOrFail())->withSession(['two_factor_passed' => true]);
    }

    public function test_scope_heatmap_and_export_and_unresolved_indicators_stay_null(): void
    {
        $this->seed(DatabaseSeeder::class);
        $ids = Project::query()->orderBy('code')->pluck('id')->all();

        $stored = IndicatorValue::query()->count();
        $this->as('dg@dgf.demo')->get('/indicateurs?period=2026-10')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('indicateurs/index')
            ->where('period', '2026-10')
            // IND-06 weighted by planned amounts (to validate, question 30); IND-10 has no method yet
            ->where('portfolio.IND-06', fn ($v) => $v !== null && (float) $v >= 0 && (float) $v <= 100)
            ->where('portfolio.IND-10', null)
            ->where('portfolio.context.projects', count($ids))
            ->has('monthly', 12)
            ->where('heatmap', fn ($rows) => collect($rows)->pluck('id')->all() === $ids));
        $this->assertSame($stored, IndicatorValue::query()->count(), 'reading the page must not historise');

        $csv = $this->as('dg@dgf.demo')->get('/indicateurs?export=csv')->streamedContent();
        $this->assertSame(count($ids) + 2, substr_count(trim($csv), "\n") + 1); // title + header + one line per project
        // the ten indicators are exported; IND-10 has no method yet, so its column stays empty
        $this->assertStringContainsString('IND-06', $csv);
        $this->assertStringContainsString('IND-10', $csv);

        // 02 § 5.4: harmonised report = portfolio synthesis + one sheet per project, without writing indicator history.
        $report = $this->as('dg@dgf.demo')->get('/indicateurs?export=rapport')->assertOk()->assertSee('Synthèse du portefeuille')->getContent();
        $this->assertSame(count($ids), substr_count($report, 'class="sheet"'));
        $this->assertSame($stored, IndicatorValue::query()->count());

        // A project manager only gets the projects of their scope.
        $chef = Access::for(User::query()->where('email', 'chef.projet@dgf.demo')->firstOrFail())->projects()->count();
        $this->as('chef.projet@dgf.demo')->get('/indicateurs')->assertInertia(fn (Assert $page) => $page->where('portfolio.context.projects', $chef));
    }

    public function test_the_period_is_a_month_or_a_year_and_the_ptba_is_prorated_to_it(): void
    {
        $this->seed(DatabaseSeeder::class);
        $year = (string) now()->year;
        $this->as('dg@dgf.demo')->get("/indicateurs?period={$year}")->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('period', $year)
            ->where('asOf', now()->format('d/m/Y')));

        // one month of disbursements is compared with one twelfth of the annual PTBA, for the portfolio and for each project alike
        [$start, $end] = \App\Services\IndicatorCalculator::bounds($year);
        $this->assertSame(12, \App\Services\IndicatorCalculator::months($start, $end));
        [$start, $end] = \App\Services\IndicatorCalculator::bounds(now()->format('Y-m'));
        $this->assertSame(1, \App\Services\IndicatorCalculator::months($start, $end));
    }
}
