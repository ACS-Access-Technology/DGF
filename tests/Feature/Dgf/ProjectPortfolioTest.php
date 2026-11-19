<?php

namespace Tests\Feature\Dgf;

use App\Models\Project;
use App\Models\ReferentialItem;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ProjectPortfolioTest extends TestCase
{
    use RefreshDatabase;

    public function test_filters_narrow_rows_and_summary_and_export_follows_them(): void
    {
        $this->seed(DatabaseSeeder::class);
        $dg = User::query()->where('email', 'dg@dgf.demo')->firstOrFail();
        $donor = ReferentialItem::query()->where('type', 'bailleur')->where('code', 'BAD-FICT')->firstOrFail();
        $expected = Project::query()->whereHas('agreements', fn ($a) => $a->where('donor_id', $donor->id))->count();

        $this->actingAs($dg)->withSession(['two_factor_passed' => true])->get('/projets?donor_id='.$donor->id)->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('projets/index')
            ->where('summary.projects', $expected)
            ->where('pagination.total', $expected)
            ->where('rows', fn ($rows) => collect($rows)->every(fn ($r) => collect($r['donors'])->pluck('id')->contains($donor->id))));

        $this->actingAs($dg)->withSession(['two_factor_passed' => true])->get('/projets?status=suspendu&sort=rate&dir=asc')->assertInertia(fn (Assert $page) => $page
            ->where('rows', fn ($rows) => collect($rows)->every(fn ($r) => $r['status'] === 'suspendu')));

        $csv = $this->actingAs($dg)->withSession(['two_factor_passed' => true])->get('/projets?donor_id='.$donor->id.'&export=csv')->streamedContent();
        $this->assertSame($expected + 1, substr_count(trim($csv), "\n") + 1); // header + one line per project
    }
}
