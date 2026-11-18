<?php

namespace Tests\Feature\Dgf;

use App\Models\Project;
use App\Models\User;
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

    public function test_director_general_gets_the_consolidated_strategic_view(): void
    {
        $this->as('dg@dgf.demo')->get('/dashboard')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('dashboard')
            ->where('profile', 'dg')
            ->where('totals.projects', Project::query()->count())
            ->has('monthly', 12)
            ->has('donors')
            ->has('regions')
            ->has('deadlines'));
    }

    public function test_project_manager_only_sees_assigned_projects_and_their_mail(): void
    {
        $chef = User::query()->where('email', 'chef.projet@dgf.demo')->firstOrFail();
        $assigned = $chef->assignments()->where('scope_type', 'project')->pluck('scope_id')->unique();

        $this->as('chef.projet@dgf.demo')->get('/dashboard')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('profile', 'chef_projet')
            ->where('totals.projects', $assigned->count())
            ->where('portfolio', fn ($rows) => collect($rows)->pluck('id')->diff($assigned)->isEmpty())
            ->has('mail', min(6, \App\Models\CorrespondenceAssignment::query()->where('user_id', User::query()->where('email', 'chef.projet@dgf.demo')->value('id'))->where('active', true)->whereNull('done_at')->distinct()->count('correspondence_id'))));
    }

    public function test_external_partner_sees_only_its_donor_projects(): void
    {
        $this->as('ptf@dgf.demo')->get('/dashboard')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('profile', 'externe')
            ->where('portfolio', fn ($rows) => collect($rows)->every(fn ($row) => collect($row['donors'])->contains(fn ($d) => str_contains((string) $d['label'], 'Banque fictive de démonstration')))));
    }

    public function test_dashboard_totals_are_fcfa_and_disbursed_never_exceeds_envelope(): void
    {
        $this->as('directeur@dgf.demo')->get('/dashboard')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('totals', fn ($totals) => (float) $totals['disbursed'] > 0 && (float) $totals['disbursed'] <= (float) $totals['envelope']));
    }
}
