<?php

namespace Tests\Feature\Dgf;

use App\Models\Alert;
use App\Models\Market;
use App\Models\MarketBlockage;
use App\Models\Mission;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** Market follow-up (request of 27/11/2026): colour and order, A08, blockages reported by the UGP, field visits, project sheet. */
class MarketFollowUpTest extends TestCase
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

    public function test_works_far_behind_the_delay_make_the_market_red_first_in_the_list_and_raise_a08(): void
    {
        // MP-006: 40 % of the works for 250 / 360 days (69,4 %) of the delay, beyond the 20-point threshold
        $this->as('directeur@dgf.demo')->get('/projets/marches/execution')->assertInertia(fn (Assert $page) => $page
            ->where('rows.0.reference', 'MP-006')->where('rows.0.tone', 'rouge')->where('rows.0.gap', 29.4)->where('rows.0.localSme', true)
            ->where('rows', fn ($rows) => collect($rows)->firstWhere('reference', 'MP-001')['tone'] === 'vert'));

        $market = Market::query()->where('reference', 'MP-006')->firstOrFail();
        $this->assertStringContainsString('40,0 %', Alert::query()->where('code', 'like', 'A08%')->where('project_id', $market->project_id)->whereIn('status', ['nouvelle', 'prise_en_compte'])->firstOrFail()->message);

        // works behind the delay but within the threshold: orange
        $market->update(['physical_rate' => 60]);
        $this->assertSame('orange', $market->fresh()->execution(20)['tone']);
    }

    public function test_the_ugp_reports_a_blockage_that_reaches_the_dseppp_and_the_dseppp_lifts_it(): void
    {
        $own = Market::query()->where('reference', 'MP-001')->firstOrFail();
        $other = Market::query()->where('reference', 'MP-006')->firstOrFail();
        $payload = ['kind' => 'chantier_arrete', 'description' => 'Chantier arrêté depuis dix jours, pluies et engins en panne.', 'file' => UploadedFile::fake()->image('chantier.jpg')];

        $this->as('ugp@dgf.demo')->get('/projets/marches/execution')->assertInertia(fn (Assert $page) => $page
            ->where('canReport', true)->where('canLift', false)->where('rows', fn ($rows) => collect($rows)->pluck('reference')->all() === ['MP-001']));
        $this->as('ugp@dgf.demo')->post("/marches/{$other->id}/blocages", $payload)->assertForbidden(); // outside its project
        $this->as('directeur@dgf.demo')->post("/marches/{$own->id}/blocages", $payload)->assertForbidden(); // reserved to the UGP

        $this->as('ugp@dgf.demo')->post("/marches/{$own->id}/blocages", $payload)->assertSessionHasNoErrors();
        $blockage = MarketBlockage::query()->where('market_id', $own->id)->firstOrFail();
        $this->assertNotNull($blockage->document_id);
        $this->assertTrue(User::query()->where('email', 'directeur@dgf.demo')->firstOrFail()->notifications()->where('data->title', 'Blocage signalé : MP-001')->exists());
        $this->assertDatabaseHas('audit_logs', ['action' => 'market.blockage']);

        $this->as('ugp@dgf.demo')->post("/blocages/{$blockage->id}/levee", ['resolution' => 'Engins remplacés'])->assertForbidden();
        $this->as('directeur@dgf.demo')->post("/blocages/{$blockage->id}/levee", ['resolution' => 'Engins remplacés'])->assertSessionHasNoErrors();
        $this->assertSame('leve', $blockage->fresh()->status);
    }

    public function test_a_field_visit_is_programmed_then_reported_with_photos_and_recommendations(): void
    {
        $market = Market::query()->where('reference', 'MP-001')->firstOrFail();
        $this->as('ugp@dgf.demo')->post("/marches/{$market->id}/visites", ['starts_on' => now()->addWeek()->toDateString(), 'object' => 'Visite du lot 1', 'dseppp_associated' => true])->assertSessionHasNoErrors();
        $visit = Mission::query()->where('market_id', $market->id)->firstOrFail();
        $this->assertTrue($visit->dseppp_associated);
        $this->assertSame([$market->project_id], $visit->projects()->pluck('projects.id')->all());

        $this->as('ugp@dgf.demo')->post("/visites/{$visit->id}/compte-rendu", [
            'report' => 'Couche de base posée sur 12 km, retard sur les ouvrages de drainage.',
            'recommendations' => "Renforcer l’équipe de drainage\nTransmettre le planning recalé",
            'photos' => [UploadedFile::fake()->image('piste.jpg')],
        ])->assertSessionHasNoErrors();
        $visit->refresh();
        $this->assertSame('realisee', $visit->status);
        $this->assertCount(1, $visit->photos);
        $this->assertSame(2, $visit->recommendations()->where('project_id', $market->project_id)->count());

        $this->as('ugp@dgf.demo')->post("/visites/{$visit->id}/compte-rendu", ['report' => 'Deuxième compte rendu de la même visite.'])->assertStatus(422);
    }

    public function test_the_project_sheet_shows_contractor_amount_and_progress_of_each_market(): void
    {
        $market = Market::query()->where('reference', 'MP-006')->firstOrFail();
        $this->as('directeur@dgf.demo')->get("/projets/{$market->project_id}")->assertInertia(fn (Assert $page) => $page
            ->where('markets', fn ($markets) => ($m = collect($markets)->firstWhere('reference', 'MP-006'))
                && $m['contractor'] === 'Entreprise Hydro Sud' && $m['execution']['tone'] === 'rouge' && $m['execution']['physical'] == 40 && $m['execution']['financial'] !== null));
    }
}
