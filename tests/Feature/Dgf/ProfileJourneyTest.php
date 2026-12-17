<?php

namespace Tests\Feature\Dgf;

use App\Models\Activity;
use App\Models\AuditLog;
use App\Models\Project;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** Owner request of 28/11/2026: profile picker, context badge, UGP single entry, exports by format, partners directory. */
class ProfileJourneyTest extends TestCase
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

    private function activity(string $code): Activity
    {
        return Activity::query()->whereHas('ptba', fn ($q) => $q->where('project_id', Project::query()->where('code', $code)->value('id')))->firstOrFail();
    }

    public function test_the_login_offers_four_hats_each_locked_to_its_scope(): void
    {
        config(['dgf.demo_login' => true]);
        $this->get('/login')->assertInertia(fn (Assert $page) => $page
            // each preconfigured account sits under the context it holds; the technical supervisor under none
            ->where('accounts', fn ($accounts) => collect($accounts)->whereIn('hat', ['ugp', 'ptf', 'ministere'])->pluck('hat', 'email')->all() === [
                'ugp@dgf.demo' => 'ugp', 'ptf@dgf.demo' => 'ptf', 'ministere@dgf.demo' => 'ministere',
            ] && collect($accounts)->firstWhere('email', 'directeur@dgf.demo')['hat'] === 'dseppp'
                && collect($accounts)->firstWhere('email', 'admin@dgf.demo')['hat'] === null));
        $this->as('directeur@dgf.demo')->get('/dashboard')->assertInertia(fn (Assert $page) => $page->where('context', 'DSEPPP – Vue portefeuille'));
        $this->as('ugp@dgf.demo')->get('/dashboard')->assertInertia(fn (Assert $page) => $page
            ->where('context', 'UGP – Désenclavement des pistes rurales du Nord')->where('profile', 'ugp'));
        $this->as('ptf@dgf.demo')->get('/dashboard')->assertInertia(fn (Assert $page) => $page->where('context', 'PTF – Banque Atlantique de Développement'));
        $this->as('ministere@dgf.demo')->get('/dashboard')->assertInertia(fn (Assert $page) => $page
            ->where('profile', 'ministere')->where('focus.field', fn ($rows) => collect($rows)->pluck('code')->all() === ['PRJ-01']));
    }

    public function test_the_ugp_records_the_progress_of_its_project_only(): void
    {
        $own = $this->activity('PRJ-01');
        $this->as('ugp@dgf.demo')->get('/reporting')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('entry', fn ($rows) => collect($rows)->pluck('code')->all() === ['PRJ-01']));

        $project = $own->ptba->project_id;
        $month = now()->format('Y-m');
        $to = ['recipients' => [['user_id' => \App\Models\User::query()->where('email', 'directeur@dgf.demo')->value('id'), 'kind' => 'principal']]];
        $this->as('ugp@dgf.demo')->post('/reporting/mensuel', ['project_id' => $project, 'period' => $month, 'activities' => [['id' => $own->id, 'physical_rate' => 62.5, 'actual_amount' => 150000000]], ...$to])
            ->assertSessionHasNoErrors()->assertRedirect();
        $this->assertTrue(\App\Models\MonthlyReport::query()->where('project_id', $project)->where('period', $month)->exists());
        $this->assertSame('62.50', $own->fresh()->physical_rate);
        $this->assertTrue(AuditLog::query()->where('action', 'ptba.progress')->where('auditable_id', $own->id)->exists());

        // another project's activity, a rate above 100 %, a non-UGP profile: refused
        $other = $this->activity('PRJ-02');
        $this->as('ugp@dgf.demo')->post('/reporting/mensuel', ['project_id' => $project, 'period' => $month, 'activities' => [['id' => $other->id, 'physical_rate' => 10]], ...$to])->assertNotFound();
        $this->as('ugp@dgf.demo')->post('/reporting/mensuel', ['project_id' => $other->ptba->project_id, 'period' => $month])->assertNotFound();
        $this->as('ugp@dgf.demo')->post('/reporting/mensuel', ['project_id' => $project, 'period' => $month, 'activities' => [['id' => $own->id, 'physical_rate' => 120]]])->assertSessionHasErrors('activities.0.physical_rate');
        $this->as('ptf@dgf.demo')->post('/reporting/mensuel', ['project_id' => $project, 'period' => $month])->assertForbidden();
    }

    public function test_exports_follow_the_scope_of_the_profile(): void
    {
        // the donor follows activities and expenditures on the projects; it does not open the partner-management section
        $this->as('ptf@dgf.demo')->get('/reporting/bailleur?type=csv')->assertForbidden();
        $this->as('ptf@dgf.demo')->get('/reporting')->assertForbidden();
        $this->as('ptf@dgf.demo')->get('/reporting/evaluation')->assertForbidden();
        $this->as('ministere@dgf.demo')->get('/reporting/ministere')->assertOk()->assertSee('Ministère de l’Équipement')->assertDontSee('PRJ-06');
        $this->as('ptf@dgf.demo')->get('/reporting/inconnu')->assertForbidden();
        $this->as('ptf@dgf.demo')->get('/reporting/dseppp')->assertForbidden();
        $this->as('directeur@dgf.demo')->get('/reporting')->assertInertia(fn (Assert $page) => $page->where('formats', fn ($f) => collect($f)->keys()->all() === ['dseppp', 'bailleur', 'ministere']));
        // the preview is not logged, the download is
        $this->as('directeur@dgf.demo')->get('/reporting/dseppp?type=apercu')->assertOk()->assertSee('Modèle provisoire');
        $this->assertSame(0, \App\Models\AuditLog::query()->where('action', 'report.export')->whereJsonContains('after->type', 'apercu')->count());
    }

    public function test_the_partners_directory_lists_the_actors_of_the_scope(): void
    {
        $this->as('ptf@dgf.demo')->get('/partenaires')->assertForbidden();
        $menu = collect(\App\Support\Access::for(User::query()->where('email', 'ptf@dgf.demo')->firstOrFail())->navigation())->flatMap(fn ($g) => $g['items'])->pluck('key');
        $this->assertFalse($menu->contains('partenaires') || $menu->contains('reporting') || $menu->contains('evaluation'));
        // a blocker raised on the donor's pending ANO makes it an action waiting for the donor
        $ano = \App\Models\NoObjection::query()->whereNull('answered_on')->where('authority', 'PTF')->whereHas('market.project', fn ($q) => $q->where('code', 'PRJ-01'))->firstOrFail();
        \App\Services\Blockers::report($ano->market->project, 'ano', $ano, null, 'Attribution du contrôle suspendue à cet avis.', User::query()->where('email', 'ugp@dgf.demo')->firstOrFail());
        $actors = collect($this->as('directeur@dgf.demo')->get('/partenaires')->assertOk()->viewData('page')['props']['actors']);
        $this->assertSame(['PTF / Bailleur', 'UGP', 'Ministère technique', 'Administration transversale'], $actors->pluck('category')->unique()->values()->all());
        $this->assertContains('Direction générale des marchés publics (DGMP)', $actors->where('category', 'Administration transversale')->pluck('label')->all());
        // the donor that owes an ANO answer shows it as a pending action
        $this->assertNotEmpty($actors->firstWhere('label', 'Banque Atlantique de Développement')['pending']);
    }

    public function test_the_shared_exemption_file_is_decided_by_the_visas_of_the_administrations(): void
    {
        $exemption = \App\Models\Exemption::query()->where('reference', 'EXO-2026-0007')->firstOrFail();
        $ugp = User::query()->where('email', 'ugp@dgf.demo')->firstOrFail();
        $blocker = \App\Services\Blockers::report($exemption->project, 'exoneration', null, $exemption, 'Le matériel est bloqué au port depuis trois semaines.', $ugp);
        $this->assertTrue(\App\Models\Alert::query()->where('code', "A21-blocage-{$blocker->id}")->where('status', 'nouvelle')->exists());

        // only a profile holding « V » on exemptions records a visa; the UGP and the PTF cannot
        $this->as('ugp@dgf.demo')->post("/exonerations/{$exemption->id}/visa", ['administration' => 'DGD', 'status' => 'vise'])->assertForbidden();
        $this->as('sous.directeur@dgf.demo')->post("/exonerations/{$exemption->id}/visa", ['administration' => 'DGD', 'status' => 'complement'])->assertSessionHasErrors('comment');
        foreach (['DGD', 'PGDP'] as $administration) {
            $this->as('sous.directeur@dgf.demo')->post("/exonerations/{$exemption->id}/visa", ['administration' => $administration, 'status' => 'vise'])->assertRedirect();
        }
        $this->assertSame('instruction', $exemption->fresh()->status, 'one visa still missing');
        $this->as('sous.directeur@dgf.demo')->post("/exonerations/{$exemption->id}/visa", ['administration' => 'DGF', 'status' => 'vise'])->assertRedirect();
        $this->assertSame('approuve', $exemption->fresh()->status);
        $this->assertSame('leve', $blocker->fresh()->status);
        $this->assertSame('traitee', \App\Models\Alert::query()->where('code', "A21-blocage-{$blocker->id}")->value('status'));
    }

    public function test_the_ministry_updates_its_field_follow_up_only_and_only_the_dseppp_reminds(): void
    {
        $project = Project::query()->where('code', 'PRJ-01')->firstOrFail();
        $this->as('ministere@dgf.demo')->post("/projets/{$project->id}/maturite", ['key' => 'terrains', 'status' => 'valide', 'date' => now()->toDateString(), 'file' => \Illuminate\Http\UploadedFile::fake()->create('preuve.pdf', 20, 'application/pdf')])->assertRedirect();
        $this->assertSame('valide', $project->fresh()->maturity['points']['terrains']['status']);
        $this->as('ministere@dgf.demo')->post("/projets/{$project->id}/maturite", ['key' => 'plan', 'status' => 'valide'])->assertSessionHasErrors('key');
        $this->as('ptf@dgf.demo')->post("/projets/{$project->id}/maturite", ['key' => 'eies', 'status' => 'valide'])->assertSessionHasErrors('key');

        $alert = \App\Models\Alert::query()->where('project_id', $project->id)->whereIn('status', ['nouvelle', 'prise_en_compte'])->firstOrFail();
        $this->as('ptf@dgf.demo')->post("/alertes/{$alert->id}/relance")->assertForbidden();
        $this->as('directeur@dgf.demo')->post("/alertes/{$alert->id}/relance")->assertRedirect();
        $this->as('ptf@dgf.demo')->get('/alertes')->assertInertia(fn (Assert $page) => $page
            ->where('alerts', fn ($alerts) => collect($alerts)->filter(fn ($a) => str_contains($a['subject'], 'ANO'))->every(fn ($a) => $a['quick']['label'] === 'Traiter l’ANO')));
    }
}
