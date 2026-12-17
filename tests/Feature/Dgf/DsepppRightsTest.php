<?php

namespace Tests\Feature\Dgf;

use App\Models\Document;
use App\Models\Project;
use App\Models\ReferentialItem;
use App\Models\User;
use App\Support\Access;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** DT-23: the DSEPPP launches projects and manages the files of the GED (upload, edit, soft delete). */
class DsepppRightsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        Storage::fake('local');
    }

    private function as(string $email): self
    {
        return $this->actingAs(User::query()->where('email', $email)->firstOrFail())->withSession(['two_factor_passed' => true]);
    }

    public function test_the_dseppp_director_launches_a_project_in_maturation(): void
    {
        $this->as('directeur@dgf.demo')->get('/projets')->assertInertia(fn (Assert $page) => $page->where('canCreate', true));
        $this->as('directeur@dgf.demo')->get('/projets/creer')->assertOk();

        $this->as('directeur@dgf.demo')->post('/projets', [
            'code' => 'PRJ-20', 'title' => 'Centrales solaires du Nord',
            'ministry_id' => ReferentialItem::query()->where('type', 'ministere')->value('id'),
            'agreement' => [
                'donor_id' => ReferentialItem::query()->where('type', 'bailleur')->value('id'), 'reference' => 'CONV-20',
                'currency_code' => 'XOF', 'amount_original' => '5000000000', 'is_counterpart' => false,
            ],
        ])->assertRedirect()->assertSessionHasNoErrors();

        $project = Project::query()->where('code', 'PRJ-20')->firstOrFail();
        $this->assertSame('en_maturation', $project->status);
        $this->as('sous.directeur@dgf.demo')->get('/projets/creer')->assertOk();
        // DT-28: the DG may create a project to assign its manager
        $this->as('dg@dgf.demo')->get('/projets/creer')->assertOk();
    }

    /** Owner request of 01/12/2026: « Directeur DSEPPP » profile, all-zones view of the static mock-up (Mariam Diabaté). */
    public function test_the_directeur_dseppp_profile_has_global_scope_and_all_zones(): void
    {
        $user = User::query()->where('email', 'directeur.dseppp@dgf.demo')->firstOrFail();
        $access = Access::for($user);

        // complete profile of the static mock-up's « Responsable DSEPPP », new distinct role
        $this->assertTrue($access->hasRole('directeur_dseppp'));
        $this->assertSame('Directeur DSEPPP', config('dgf.roles.directeur_dseppp.name'));
        $this->assertTrue($access->requiresTwoFactor());
        $this->assertTrue($access->seesAllProjects());
        $this->assertFalse($access->isExternal());

        // global scope: every project; cartography opens, all administrative zones are exposed
        $this->assertSame(Project::query()->count(), $access->projects()->count());
        $this->assertTrue($access->allows('cartographie', 'L'));
        $this->assertTrue($access->allows('projets', 'M'));
        $this->assertTrue($access->allows('indicateurs', 'L'));
        $zones = ReferentialItem::query()->where('type', 'zone')->get()->filter(fn ($z) => isset($z->meta['lat'], $z->meta['lng']))->count();
        $this->as('directeur.dseppp@dgf.demo')->get('/cartographie')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('cartographie/index')
                ->where('projects', fn ($p) => count($p) === Project::query()->count())
                ->where('zones', fn ($z) => count($z) === $zones));

        // dashboard: same composition for every profile, directions can decide
        $this->as('directeur.dseppp@dgf.demo')->get('/dashboard')->assertInertia(fn (Assert $page) => $page
            ->where('profile', 'directeur')->where('totals.projects', Project::query()->count())
            ->where('overview.portfolios', fn ($rows) => collect($rows)->sum('total') === Project::query()->count()
                && collect($rows)->every(fn ($r) => $r['delais'] + $r['surveiller'] + $r['retard'] === $r['total'])));
    }

    public function test_the_dseppp_uploads_edits_and_deletes_a_file_of_the_ged(): void
    {
        $project = Project::query()->where('code', 'PRJ-01')->firstOrFail();
        $this->as('directeur@dgf.demo')->post('/documents', [
            'project_id' => $project->id, 'category' => 'Documents_projets', 'title' => 'Rapport de supervision',
            'files' => [UploadedFile::fake()->create('rapport.pdf', 120, 'application/pdf')],
        ])->assertSessionHasNoErrors();
        $document = Document::query()->where('title', 'Rapport de supervision')->firstOrFail();

        $this->as('directeur@dgf.demo')->put("/documents/{$document->id}", ['title' => 'Rapport de supervision n° 2', 'category' => 'Documents_officiels', 'keywords' => 'supervision'])->assertSessionHasNoErrors();
        $this->assertSame('Rapport de supervision n° 2', $document->fresh()->title);

        $this->as('directeur@dgf.demo')->post("/documents/{$document->id}/versions", ['version_label' => 'V2', 'file' => UploadedFile::fake()->create('rapport-v2.pdf', 80, 'application/pdf')])->assertSessionHasNoErrors();
        $this->assertSame(2, $document->versions()->count(), 'the old version is kept');

        $this->as('chef.projet@dgf.demo')->delete("/documents/{$document->id}")->assertForbidden();
        $this->as('directeur@dgf.demo')->delete("/documents/{$document->id}")->assertRedirect('/documents');
        $this->assertSoftDeleted($document);
    }
}
