<?php

namespace Tests\Feature\Dgf;

use App\Models\Project;
use App\Models\ReferentialItem;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class IndicatorsTest extends TestCase
{
    use RefreshDatabase;

    public function test_filters_scope_heatmap_drill_and_export_and_unresolved_indicators_stay_null(): void
    {
        $this->seed(DatabaseSeeder::class);
        $dg = User::query()->where('email', 'dg@dgf.demo')->firstOrFail();
        $donor = ReferentialItem::query()->where('type', 'bailleur')->where('code', 'BAD-FICT')->firstOrFail();
        $ids = Project::query()->whereHas('agreements', fn ($a) => $a->where('donor_id', $donor->id))->pluck('id')->sort()->values()->all();
        $as = fn () => $this->actingAs($dg)->withSession(['two_factor_passed' => true]);

        $stored = \App\Models\IndicatorValue::query()->count();
        $as()->get('/indicateurs')->assertOk();
        $this->assertSame($stored, \App\Models\IndicatorValue::query()->count(), 'reading the page must not historise');

        $as()->get('/indicateurs?donor_id='.$donor->id)->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('indicateurs/index')
            ->where('portfolio.IND-06', null)
            ->where('portfolio.IND-10', null)
            ->where('portfolio.context.projects', count($ids))
            ->has('monthly', 12)
            ->where('heatmap', fn ($rows) => collect($rows)->pluck('id')->sort()->values()->all() === $ids)
            ->where('drill', fn ($donors) => collect($donors)->flatMap(fn ($d) => $d['agreements'])->every(fn ($a) => in_array($a['project']['id'], $ids, true))));

        $csv = $as()->get('/indicateurs?donor_id='.$donor->id.'&export=csv')->streamedContent();
        $this->assertStringContainsString('donor_id='.$donor->id, $csv);
        $this->assertSame(count($ids) + 2, substr_count(trim($csv), "\n") + 1); // title + header + one line per project
    }
}
