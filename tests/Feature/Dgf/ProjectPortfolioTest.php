<?php

namespace Tests\Feature\Dgf;

use App\Models\Project;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ProjectPortfolioTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_list_shows_every_project_of_the_scope_and_the_export_matches(): void
    {
        $this->seed(DatabaseSeeder::class);
        $dg = User::query()->where('email', 'dg@dgf.demo')->firstOrFail();
        $as = fn () => $this->actingAs($dg)->withSession(['two_factor_passed' => true]);
        $codes = Project::query()->orderBy('code')->pluck('code')->all();

        $as()->get('/projets')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('projets/index')
            ->where('summary.projects', count($codes))
            ->where('rows', fn ($rows) => collect($rows)->pluck('code')->all() === $codes)
            ->where('summary', fn ($s) => (float) $s['disbursed'] <= (float) $s['envelope']
                // financing ribbon: remaining = envelope − disbursed, exact decimals
                && $s['remaining'] === \App\Support\Money::sub($s['envelope'], $s['disbursed'])
                && $s['preparation'] + $s['execution'] <= $s['projects']
                && ($s['physical'] === null || ($s['physical'] >= 0 && $s['physical'] <= 100))));

        $csv = $as()->get('/projets?export=csv')->streamedContent();
        $this->assertSame(count($codes) + 1, substr_count(trim($csv), "\n") + 1); // header + one line per project
    }
}
