<?php

namespace Tests\Feature\Dgf;

use App\Models\Project;
use App\Models\User;
use App\Support\Access;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DashboardProfilesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    private function as(string $email): self
    {
        return $this->actingAs(User::query()->where('email', $email)->firstOrFail())->withSession(['two_factor_passed' => true]);
    }

    private function scope(string $email): array
    {
        return Access::for(User::query()->where('email', $email)->firstOrFail())->projects()->orderBy('id')->pluck('id')->all();
    }

    public function test_director_general_gets_the_whole_portfolio(): void
    {
        $this->as('dg@dgf.demo')->get('/dashboard')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('dashboard')
            ->where('profile', 'dg')
            ->where('totals.projects', Project::query()->count())
            ->has('portfolio', Project::query()->count())
            ->has('monthly', 12)
            ->has('deadlines'));
    }

    public function test_project_manager_only_sees_assigned_projects(): void
    {
        $scope = $this->scope('chef.projet@dgf.demo');

        $this->as('chef.projet@dgf.demo')->get('/dashboard')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('profile', 'chef_projet')
            ->where('totals.projects', count($scope))
            ->where('portfolio', fn ($rows) => collect($rows)->pluck('id')->sort()->values()->all() === $scope));
    }

    public function test_external_partner_sees_only_its_donor_projects(): void
    {
        $scope = $this->scope('ptf@dgf.demo');

        $this->assertNotEmpty($scope);
        $this->as('ptf@dgf.demo')->get('/dashboard')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('profile', 'ptf')
            // PRJ-01 carries an ANO on the bid evaluation awaiting the donor
            ->where('focus.anoPending', fn ($n) => $n >= 1)
            ->where('portfolio', fn ($rows) => collect($rows)->pluck('id')->sort()->values()->all() === $scope));
    }

    public function test_dashboard_totals_are_fcfa_and_disbursed_never_exceeds_envelope(): void
    {
        $this->as('directeur@dgf.demo')->get('/dashboard')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('totals', fn ($totals) => (float) $totals['disbursed'] > 0 && (float) $totals['disbursed'] <= (float) $totals['envelope']));
    }
}
