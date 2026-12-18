<?php

namespace Tests\Feature\Dgf;

use App\Models\Project;
use App\Models\ProjectRisk;
use App\Models\ReferentialItem;
use App\Models\User;
use App\Services\Attention;
use App\Support\Access;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\DemoScopeSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** Priorities come from recorded data and configured rules, on the authorised scope; the platform offers the DSEPPP core modules only. */
class AttentionTest extends TestCase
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

    public function test_a_flagged_suspension_risk_makes_the_project_critical_everywhere(): void
    {
        $project = Project::query()->where('status', 'en_execution')->firstOrFail();
        ProjectRisk::query()->create(['project_id' => $project->id, 'nature' => 'Retard de contrepartie (test)', 'severity' => 'haute', 'suspension_risk' => true]);
        $critical = fn ($rows) => collect($rows)->firstWhere('id', $project->id)['attention'] === 'critique';

        $this->as('dg@dgf.demo')->get('/dashboard')->assertOk()->assertInertia(fn (Assert $page) => $page->where('portfolio', $critical));
        $this->as('dg@dgf.demo')->get('/projets')->assertOk()->assertInertia(fn (Assert $page) => $page->where('rows', $critical));
        $this->as('dg@dgf.demo')->get("/projets/{$project->id}")->assertInertia(fn (Assert $page) => $page
            ->component('projets/show')
            ->where('summary.attention', 'critique')
            ->where('summary.items', fn ($items) => collect($items)->contains('kind', 'risque_suspension')));
    }

    public function test_attention_is_limited_to_the_project_managers_scope(): void
    {
        $chef = User::query()->where('email', 'chef.projet@dgf.demo')->firstOrFail();
        $scope = Access::for($chef)->projects()->pluck('id');

        $this->assertNotEmpty($scope);
        $this->assertLessThan(Project::query()->count(), $scope->count());
        $this->as('chef.projet@dgf.demo')->get('/projets')->assertInertia(fn (Assert $page) => $page
            ->where('rows', fn ($rows) => collect($rows)->pluck('id')->sort()->values()->all() === $scope->sort()->values()->all()));
    }

    public function test_deadline_status_follows_the_configured_lead(): void
    {
        $today = '2026-01-01';
        $this->assertSame('depassee', Attention::deadlineStatus('2025-12-31', $today, 180));
        $this->assertSame('anticipation', Attention::deadlineStatus('2026-06-29', $today, 180));
        $this->assertSame('annee', Attention::deadlineStatus('2026-07-01', $today, 180));
        $this->assertSame('lointaine', Attention::deadlineStatus('2027-02-01', $today, 180));
        $this->assertSame('aucune', Attention::deadlineStatus(null, $today, 180));
    }

    public function test_no_demonstration_wording_is_left_in_seeded_records(): void
    {
        $this->assertSame(0, Project::query()->where('title', 'like', '%monstration%')->orWhere('description', 'like', '%monstration%')->count());
        $this->assertSame(0, ReferentialItem::query()->where('label', 'like', '%monstration%')->count());
        $this->assertTrue(Project::query()->where('is_demo', true)->exists(), 'demo records stay flagged');
    }

    public function test_the_portfolio_shows_the_kept_projects_across_sectors_and_the_others_are_only_soft_deleted(): void
    {
        $projects = Project::query()->get();

        // a few projects at different phases (28/11/2026): maturation, signed, three in execution, one closing
        $shown = collect([...DemoScopeSeeder::KEEP, ...DemoScopeSeeder::MAP])->sort()->values()->all();
        $this->assertSame($shown, $projects->pluck('code')->sort()->values()->all());
        $this->assertSame(['en_cloture', 'en_execution', 'en_maturation', 'en_vigueur', 'signe'], $projects->pluck('status')->unique()->sort()->values()->all());
        $this->assertTrue(Project::onlyTrashed()->exists());
        // Idempotent: a second run changes nothing.
        $this->seed(DemoScopeSeeder::class);
        $this->assertSame(count(DemoScopeSeeder::KEEP) + count(DemoScopeSeeder::MAP), Project::query()->count());
    }

    public function test_projects_hold_six_modules_and_administration_is_reserved_to_the_administrator(): void
    {
        $keys = fn ($groups) => collect($groups)->flatMap(fn ($g) => collect($g['items'])->pluck('key'));
        // 28/11/2026: Pilotage, two folding management sections (procurement and ANO under projects), then the GED
        $this->as('directeur@dgf.demo')->get('/dashboard')->assertInertia(fn (Assert $page) => $page
            ->where('navigation', fn ($groups) => collect($groups)->map(fn ($g) => [$g['group'], $g['collapsible'], collect($g['items'])->pluck('title')->all()])->all() === [
                ['Pilotage', false, ['Tableau de bord', 'Alertes']],
                ['Gestion des projets', true, ['Cartographie', 'Projets', 'Timeline', 'Indicateurs', 'Passation des marchés et ANO']],
                ['Gestion des partenaires', true, ['Partenaires', 'Reporting', 'Évaluation des cadres']],
                ['Documentation', false, ['GED']],
            ]));
        // « Projets » opens every project management screen as a tab
        $this->as('directeur@dgf.demo')->get('/projets')->assertInertia(fn (Assert $page) => $page
            ->where('moduleTabs.projets', fn ($tabs) => collect($tabs)->pluck('url')->all() === ['/projets', '/projets/timeline', '/projets/etapes', '/projets/preparation', '/projets/financement', '/exonerations', '/projets/echeances']));
        // each destination opens its page
        foreach (['/dashboard', '/alertes', '/cartographie', '/projets', '/projets/timeline', '/indicateurs', '/marches', '/partenaires', '/reporting', '/reporting/evaluation', '/documents', '/projets/preparation', '/projets/financement', '/exonerations', '/projets/echeances'] as $url) {
            $this->as('directeur@dgf.demo')->get($url)->assertOk();
        }
        // the printable report downloads as a PDF file (01/12/2026, AD-31)
        $pdf = $this->as('directeur@dgf.demo')->get('/reporting/dseppp?telecharger=1')->assertOk()->assertHeader('Content-Type', 'application/pdf');
        $this->assertStringStartsWith('%PDF-', $pdf->getContent());
        $this->assertStringEndsWith('.pdf"', $pdf->headers->get('Content-Disposition'));
        $this->as('directeur@dgf.demo')->get('/administration')->assertForbidden();
        $this->as('dg@dgf.demo')->get('/administration')->assertForbidden();
        // DT-28: the technical supervisor lands on the administration (no menu entry: it holds none of the six destinations)
        $this->as('admin@dgf.demo')->get('/dashboard')->assertRedirect('/administration');
        $this->as('admin@dgf.demo')->get('/administration')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('navigation', fn ($groups) => $keys($groups)->isEmpty()));
        foreach (['/projets', '/indicateurs', '/cartographie', '/documents', '/courriers', '/marches', '/alertes'] as $url) {
            $this->as('admin@dgf.demo')->get($url)->assertForbidden();
        }
    }
}
