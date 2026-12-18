<?php

namespace Tests\Feature\Dgf;

use App\Models\Activity;
use App\Models\Alert;
use App\Models\Document;
use App\Models\Project;
use App\Models\ReferentialItem;
use App\Models\User;
use App\Services\Alerts;
use App\Services\ProjectRules;
use App\Support\Access;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** Start-up cases, named owners and external contributors (requests of 26/11/2026). */
class StartupAndActorsTest extends TestCase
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

    public function test_a_project_in_maturation_shows_its_check_list_and_an_old_study_raises_a14(): void
    {
        $project = Project::query()->where('code', 'PRJ-12')->firstOrFail();
        $this->assertSame('en_maturation', $project->status);
        $this->ageMaturity($project);
        $alert = Alert::query()->where('project_id', $project->id)->where('code', 'like', 'A14%')->whereIn('status', ['nouvelle', 'prise_en_compte'])->firstOrFail();
        $this->assertSame('haute', $alert->severity);
        $this->assertStringContainsString('15/03/2022', $alert->message);

        // A19: the EIES sent on 20/07/2026 still waits for its validation after more than 90 days
        $this->assertStringContainsString('20/07/2026', Alert::query()->where('project_id', $project->id)->where('code', 'like', 'A19%')->whereIn('status', ['nouvelle', 'prise_en_compte'])->firstOrFail()->message);

        $this->as('directeur@dgf.demo')->get('/projets/preparation')->assertInertia(fn (Assert $page) => $page
            ->where('rows', fn ($rows) => collect($rows)->contains(fn ($r) => $r['code'] === 'PRJ-12'
                && $r['outdated'] && $r['validated'] === 4 && count($r['points']) === 7 && $r['studies']['dao'] === null && $r['eies']['validated_on'] === null)));

        // the sheet of a project in maturation does not ask for signature, deadline, closing date or coordinator
        $this->as('directeur@dgf.demo')->get("/projets/{$project->id}")->assertInertia(fn (Assert $page) => $page
            ->where('readiness.validated', 4)
            ->where('missingFields', fn ($missing) => collect(['Date de signature', 'Date limite de décaissement', 'Date de clôture', 'Coordonnateur du projet'])->intersect($missing)->isEmpty()));

        // once signed, a project no longer raises A14 nor A19 (catalogue: « projet non encore signé »)
        $project->update(['status' => 'signe']);
        Alerts::refresh();
        $this->assertFalse(Alert::query()->where('project_id', $project->id)->where(fn ($q) => $q->where('code', 'like', 'A14%')->orWhere('code', 'like', 'A19%'))->whereIn('status', ['nouvelle', 'prise_en_compte'])->exists());
    }

    /** An APS study of 15/03/2022 and an EIES sent on 20/07/2026 still waiting (the sample data is up to date). */
    private function ageMaturity(Project $project): void
    {
        $m = $project->fresh()->maturity ?? [];
        $m['studies']['aps'] = '2022-03-15';
        $m['eies']['sent_on'] = '2026-07-20';
        $m['eies']['validated_on'] = null;
        $project->update(['maturity' => $m]);
        Alerts::refresh();
    }

    public function test_a_project_moves_to_signed_only_when_the_seven_points_are_validated(): void
    {
        $project = Project::query()->where('code', 'PRJ-12')->firstOrFail();
        // the owner's note sets four steps before signature, taken in order: no jump from maturation to signed
        // Q38: nobody sets the status by hand; it follows the activities recorded as done, step after step
        $this->as('directeur@dgf.demo')->post("/projets/{$project->id}/statut", ['status' => 'signe'])->assertSessionHasErrors('status');
        $this->assertSame('en_maturation', $project->fresh()->status);
        foreach ([0, 1, 2, 3] as $phase) {
            foreach ($project->steps()->where('phase', $phase)->get() as $step) {
                // Q40: the activity is declared done with its supporting document
                $this->as('directeur@dgf.demo')->post("/etapes/{$step->id}/realisation", [
                    'done_on' => now()->toDateString(),
                    'file' => UploadedFile::fake()->create('preuve.pdf', 20, 'application/pdf'),
                ])->assertSessionHasNoErrors();
            }
        }
        // every activity before signature is done, but the 7 maturity points are not: the project waits in approval
        $this->assertSame('en_approbation', $project->fresh()->status);

        foreach (array_keys(ProjectRules::READINESS) as $key) {
            $this->as('directeur@dgf.demo')->post("/projets/{$project->id}/maturite", ['key' => $key, 'status' => 'valide', 'responsible' => 'Coordonnateur – UGP Électrification (Issa Koné)', 'date' => '2026-11-20', 'file' => \Illuminate\Http\UploadedFile::fake()->create('preuve.pdf', 20, 'application/pdf')])->assertSessionHasNoErrors();
        }
        $this->assertSame('signe', $project->fresh()->status);
        $this->assertDatabaseHas('audit_logs', ['action' => 'project.status', 'auditable_id' => $project->id]);
    }

    public function test_the_project_sheet_shows_the_seven_steps_of_the_life_cycle_with_the_current_one(): void
    {
        $project = Project::query()->where('code', 'PRJ-09')->firstOrFail();
        $this->as('directeur@dgf.demo')->get("/projets/{$project->id}")->assertInertia(fn (Assert $page) => $page
            ->has('phases', 7)
            ->where('phases.0.label', 'Maturation')
            ->where('phases.6.label', 'Clôture et évaluation finale')
            // signed but not in force: « Mise en vigueur » is the current step, the four before it are past
            ->where('phases.3.state', 'passee')
            ->where('phases.4.state', 'en_cours')
            ->where('phases.4.missing', fn ($missing) => collect($missing)->contains('Date de mise en vigueur'))
            ->where('phases.5.actors', fn ($actors) => collect($actors)->contains('DGF : tirages et décaissements')));

        // a project still in preparation is not signed: no signature date asked, maturation alerts still apply
        $maturing = Project::query()->where('code', 'PRJ-12')->firstOrFail();
        $maturing->update(['status' => 'en_preparation']);
        $this->ageMaturity($maturing);
        $this->as('directeur@dgf.demo')->get("/projets/{$maturing->id}")->assertInertia(fn (Assert $page) => $page
            ->where('phases.1.state', 'en_cours')
            ->where('missingFields', fn ($missing) => ! collect($missing)->contains('Date de signature')));
        Alerts::refresh();
        $this->assertTrue(Alert::query()->where('project_id', $maturing->id)->where('code', 'like', 'A14%')->whereIn('status', ['nouvelle', 'prise_en_compte'])->exists());
    }

    public function test_a_check_list_point_takes_only_a_document_of_its_project_and_dates_are_checked(): void
    {
        $project = Project::query()->where('code', 'PRJ-12')->firstOrFail();
        $foreign = Document::query()->where('project_id', '!=', $project->id)->value('id');
        if ($foreign) {
            $this->as('directeur@dgf.demo')->post("/projets/{$project->id}/maturite", ['key' => 'plan', 'status' => 'valide', 'document_id' => $foreign])->assertSessionHasErrors('document_id');
        }
        $this->as('directeur@dgf.demo')->post("/projets/{$project->id}/maturite", ['key' => 'inconnu', 'status' => 'valide'])->assertSessionHasErrors('key');
        // the EIES cannot be validated before it was sent
        $this->as('directeur@dgf.demo')->post("/projets/{$project->id}/maturite/etudes", ['eies_sent_on' => '2026-07-20', 'eies_validated_on' => '2026-07-01'])->assertSessionHasErrors('eies_validated_on');
        $this->as('directeur@dgf.demo')->post("/projets/{$project->id}/maturite/etudes", ['aps' => '2025-10-01', 'apd' => '2025-06-10', 'eies_sent_on' => '2026-07-20', 'eies_validated_on' => '2026-11-02'])->assertSessionHasNoErrors();
        Alerts::refresh();
        $this->assertFalse(Alert::query()->where('project_id', $project->id)->where(fn ($q) => $q->where('code', 'like', 'A14%')->orWhere('code', 'like', 'A19%'))->whereIn('status', ['nouvelle', 'prise_en_compte'])->exists());
        // a profile without the « M » right cannot change the file
        $this->as('archiviste@dgf.demo')->post("/projets/{$project->id}/maturite/etudes", ['aps' => '2025-10-01'])->assertForbidden();
    }

    public function test_a_signed_project_shows_three_of_six_conditions_and_the_blocking_one(): void
    {
        $project = Project::query()->where('code', 'PRJ-09')->firstOrFail();
        $this->assertSame('signe', $project->status);
        $this->as('directeur@dgf.demo')->get('/projets/preparation/mise-en-vigueur')->assertInertia(fn (Assert $page) => $page
            ->where('rows', fn ($rows) => collect($rows)->contains(fn ($r) => $r['project']['code'] === 'PRJ-09'
                && $r['effectiveOn'] === null && count($r['conditions']) === 6 && $r['satisfied'] === 3
                && collect($r['conditions'])->where('late', true)->pluck('category')->all() === [1])));
        $this->assertTrue(Alert::query()->where('project_id', $project->id)->where('code', 'like', 'A01%')->whereIn('status', ['nouvelle', 'prise_en_compte'])->exists());
    }

    public function test_a_reminder_reaches_the_ugp_profile_of_the_named_owner(): void
    {
        $project = Project::query()->where('code', 'PRJ-01')->firstOrFail();
        $owner = User::query()->where('email', 'ugp@dgf.demo')->firstOrFail();
        $alert = Alert::query()->create([
            'code' => 'A13-test', 'subject' => 'Recommandation en retard', 'message' => 'Échéance dépassée.', 'status' => 'nouvelle', 'severity' => 'haute',
            'project_id' => $project->id, 'responsible' => 'Responsable passation des marchés – UGP Pistes rurales (Aminata Diabaté)', 'module' => 'Recommandations et acteurs',
        ]);

        // an internal user of the same project who is not the owner named is not reminded
        $other = User::query()->where('email', 'suivi@dgf.demo')->firstOrFail();
        $count = fn (User $u) => $u->notifications()->where('data->title', 'like', 'Relance%')->count();
        [$ownerBefore, $officerBefore, $otherBefore] = [$count($owner), $count($project->responsible), $count($other)];

        $this->as('directeur@dgf.demo')->post("/alertes/{$alert->id}/relance")->assertRedirect();
        $this->assertSame($ownerBefore + 1, $count($owner));
        $this->assertSame($officerBefore + 1, $count($project->responsible)); // the portfolio officer is still reminded
        $this->assertSame($otherBefore, $count($other)); // a person of another unit is not
    }

    public function test_recommendations_and_ptba_activities_name_a_person_of_the_project_unit(): void
    {
        $project = Project::query()->where('code', 'PRJ-02')->with(['recommendations', 'ptbas.activities'])->firstOrFail();
        foreach ([...$project->recommendations, ...$project->ptbas->flatMap->activities] as $row) {
            $this->assertMatchesRegularExpression('/^.+ – UGP Santé de proximité \(.+\)$/u', $row->responsible);
        }
    }

    public function test_the_ptba_physical_rate_is_the_mean_weighted_by_planned_amounts(): void
    {
        $activities = [
            new Activity(['physical_rate' => 100, 'forecast_amount' => 300]),
            new Activity(['physical_rate' => 0, 'forecast_amount' => 100]),
            new Activity(['physical_rate' => null, 'forecast_amount' => 600]), // not rated: left out
        ];
        $this->assertSame(75.0, ProjectRules::weightedPhysical($activities));
        $this->assertNull(ProjectRules::weightedPhysical([]));

        $this->as('directeur@dgf.demo')->get('/indicateurs')->assertInertia(fn (Assert $page) => $page
            ->where('portfolio.IND-06', fn ($v) => $v !== null && (float) $v >= 0 && (float) $v <= 100)
            ->where('portfolio.IND-10', null));
    }

    public function test_the_technical_provider_reads_its_project_and_files_documents_only(): void
    {
        // the role stays available without a demo account (DT-27): an account is assigned here
        $provider = User::factory()->create(['status' => 'active']);
        $provider->assignments()->create(['role_code' => 'prestataire', 'scope_type' => 'project', 'scope_id' => Project::query()->where('code', 'PRJ-01')->value('id')]);
        $access = Access::for($provider);
        $this->assertTrue($access->isExternal());
        $this->assertSame(['PRJ-01'], $access->projects()->pluck('code')->all());
        $this->assertTrue($access->allows('projets', 'L'));
        $this->assertFalse($access->allows('projets', 'M'));
        $this->assertTrue($access->allows('ged', 'C'));
        $this->assertFalse($access->allows('indicateurs', 'L'));

        $other = Project::query()->where('code', 'PRJ-02')->firstOrFail();
        $this->actingAs($provider)->withSession(['two_factor_passed' => true])->get("/projets/{$other->id}")->assertNotFound();
    }

    public function test_the_dg_the_director_and_the_deputy_assign_the_project_manager_at_creation(): void
    {
        $manager = User::query()->where('email', 'chef.projet@dgf.demo')->firstOrFail();
        $ministry = ReferentialItem::query()->where('type', 'ministere')->value('id');
        $donor = ReferentialItem::query()->where('type', 'bailleur')->value('id');
        $payload = fn (string $code, $responsible) => [
            'code' => $code, 'title' => 'Projet '.$code, 'ministry_id' => $ministry, 'responsible_user_id' => $responsible,
            'agreement' => ['donor_id' => $donor, 'reference' => 'CONV-'.$code, 'currency_code' => 'XOF', 'amount_original' => '1000000', 'is_counterpart' => false],
        ];

        // the DG can now create a project (DT-28) and names its manager, who then has the project in scope
        $this->as('dg@dgf.demo')->get('/projets/creer')->assertInertia(fn (Assert $page) => $page->where('canAssignManager', true)
            ->where('users', fn ($users) => collect($users)->pluck('id')->all() === [$manager->id]));
        $this->as('dg@dgf.demo')->post('/projets', $payload('PRJ-T1', $manager->id))->assertSessionHasNoErrors();
        $project = Project::query()->where('code', 'PRJ-T1')->firstOrFail();
        $this->assertSame($manager->id, $project->responsible_user_id);
        $this->assertTrue(Access::for($manager)->projects()->whereKey($project->id)->exists());

        // only a « chef de projet » account can be named
        $this->as('directeur@dgf.demo')->post('/projets', $payload('PRJ-T2', User::query()->where('email', 'archiviste@dgf.demo')->value('id')))
            ->assertSessionHasErrors('responsible_user_id');

        // a project manager creating a project cannot name one: the field is ignored
        $this->as('chef.projet@dgf.demo')->get('/projets/creer')->assertInertia(fn (Assert $page) => $page->where('canAssignManager', false));
        $this->as('chef.projet@dgf.demo')->post('/projets', $payload('PRJ-T3', $manager->id))->assertSessionHasNoErrors();
        $this->assertNull(Project::query()->where('code', 'PRJ-T3')->value('responsible_user_id'));
    }

    public function test_the_technical_supervisor_has_no_business_module_and_comes_last_in_grey(): void
    {
        // retired demo accounts use a status the administration screen knows (an unknown one crashed the page)
        $this->assertSame([], User::query()->whereNotIn('status', ['active', 'suspended', 'disabled'])->pluck('email')->all());

        $admin = Access::for(User::query()->where('email', 'admin@dgf.demo')->firstOrFail());
        $this->assertTrue($admin->allows('administration', 'L'));
        foreach (['projets', 'indicateurs', 'cartographie', 'ged', 'courriers', 'marches', 'exonerations', 'missions', 'reunions'] as $module) {
            $this->assertFalse($admin->allows($module, 'L'), $module);
        }
        $this->get('/login')->assertInertia(fn (Assert $page) => $page
            ->where('accounts', fn ($accounts) => collect($accounts)->last()['email'] === 'admin@dgf.demo'
                && collect($accounts)->last()['technical'] && collect($accounts)->last()['role'] === 'Administrateur'));
        $this->as('admin@dgf.demo')->get('/administration')->assertOk();
    }

    public function test_menu_follows_the_profile_ugp_ministry_and_financial_controller(): void
    {
        $menu = fn (string $email) => collect(Access::for(User::query()->where('email', $email)->firstOrFail())->navigation())->flatMap(fn ($g) => $g['items'])->keyBy('key');

        $ugp = $menu('ugp@dgf.demo');
        $this->assertSame('Mon projet', $ugp['projets']['title']);
        $this->assertMatchesRegularExpression('#^/projets/\d+$#', $ugp['projets']['url']);
        $this->assertArrayNotHasKey('partenaires', $ugp->all());
        $this->assertSame('Passation des marchés et ANO', $ugp['marches']['title']);
        $this->assertSame('Projets du secteur', $menu('ministere@dgf.demo')['projets']['title']);
        $this->assertSame('/projets/financement', $menu('depense@dgf.demo')['projets']['url']);
        $director = $menu('directeur@dgf.demo');
        $this->assertSame(['Projets', '/projets'], [$director['projets']['title'], $director['projets']['url']]);
        $this->assertSame('/indicateurs', $director['indicateurs']['url']);
    }

    public function test_quick_access_lists_the_external_contributors_with_their_function(): void
    {
        $this->get('/login')->assertInertia(fn (Assert $page) => $page
            ->where('accounts', fn ($accounts) => collect($accounts)->contains(fn ($a) => $a['email'] === 'ugp@dgf.demo' && $a['external']
                && $a['role'] === 'Coordonnateur d’UGP' && $a['name'] === 'Ibrahim Touré · PRJ-01')
                // the mock-up's profiles in circuit order (01/12/2026): UGP, financial controller, then the donor and ministry hats
                && collect($accounts)->where('external', true)->pluck('email')->all() === ['ugp@dgf.demo', 'depense@dgf.demo', 'ptf@dgf.demo', 'ministere@dgf.demo']
                && collect($accounts)->pluck('email')->all() === ['ugp@dgf.demo', 'chef.projet@dgf.demo', 'depense@dgf.demo', 'directeur@dgf.demo', 'directeur.dseppp@dgf.demo', 'dg@dgf.demo', 'ptf@dgf.demo', 'ministere@dgf.demo', 'admin@dgf.demo']
                && collect($accounts)->contains(fn ($a) => $a['email'] === 'directeur@dgf.demo' && ! $a['external'])));
    }
}
