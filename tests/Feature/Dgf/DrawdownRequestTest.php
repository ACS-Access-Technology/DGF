<?php

namespace Tests\Feature\Dgf;

use App\Models\Disbursement;
use App\Models\Project;
use App\Models\User;
use App\Support\Access;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

/** Owner request of 01/12/2026: the UGP asks the DGF; only the DGF talks to the funding partner. */
class DrawdownRequestTest extends TestCase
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

    public function test_an_ugp_request_is_not_a_disbursement_and_only_the_dgf_can_record_one(): void
    {
        $ugp = User::query()->where('email', 'ugp@dgf.demo')->firstOrFail();
        $project = Access::for($ugp)->projects()->with('agreements')->firstOrFail();
        $agreement = $project->agreements->firstOrFail();
        $piece = fn (string $name) => UploadedFile::fake()->create($name, 20, 'application/pdf');

        $this->as('ugp@dgf.demo')->post("/projets/{$project->id}/demandes-decaissement", [
            'financing_agreement_id' => $agreement->id,
            'amount_original' => '1500000',
            'purpose' => 'Travaux du trimestre',
            'lettre' => $piece('lettre.pdf'),
            'plan' => $piece('plan.pdf'),
            'formulaires' => $piece('formulaires.pdf'),
        ])->assertSessionHasNoErrors();

        $this->assertDatabaseHas('disbursement_requests', ['project_id' => $project->id, 'status' => 'soumise']);
        $this->assertSame(0, Disbursement::query()->where('financing_agreement_id', $agreement->id)->where('amount_original', '1500000')->count());

        $this->as('ugp@dgf.demo')->post("/conventions/{$agreement->id}/mouvements", [
            'kind' => 'disbursement',
            'amount_original' => '1000',
            'happened_on' => now()->toDateString(),
        ])->assertForbidden();
    }

    public function test_the_dgf_validates_the_drf_then_sends_the_funds_to_the_ugp(): void
    {
        $ugp = User::query()->where('email', 'ugp@dgf.demo')->firstOrFail();
        $project = Access::for($ugp)->projects()->with('agreements')->firstOrFail();
        $agreement = $project->agreements->firstWhere('is_counterpart', false) ?? $project->agreements->firstOrFail();
        $piece = fn (string $name) => UploadedFile::fake()->create($name, 20, 'application/pdf');

        $this->as('ugp@dgf.demo')->post("/projets/{$project->id}/demandes-decaissement", [
            'financing_agreement_id' => $agreement->id,
            'amount_original' => '2500000',
            'purpose' => 'Lot de travaux',
            'lettre' => $piece('lettre.pdf'),
            'plan' => $piece('plan.pdf'),
            'formulaires' => $piece('formulaires.pdf'),
        ])->assertSessionHasNoErrors();

        $request = \App\Models\DisbursementRequest::query()->where('project_id', $project->id)->firstOrFail();
        $this->assertCount(3, $request->attachments);
        $this->as('ugp@dgf.demo')->post("/demandes-decaissement/{$request->id}", ['status' => 'validee'])->assertForbidden();
        $this->as('directeur@dgf.demo')->post("/demandes-decaissement/{$request->id}", ['status' => 'validee'])->assertSessionHasNoErrors();
        $this->assertSame(0, Disbursement::query()->where('amount_original', '2500000')->count());
        $this->as('directeur@dgf.demo')->post("/demandes-decaissement/{$request->id}", ['status' => 'envoyee'])->assertSessionHasNoErrors();
        $this->assertDatabaseHas('disbursement_requests', ['id' => $request->id, 'status' => 'envoyee']);
        $this->assertSame(1, Disbursement::query()->where('financing_agreement_id', $agreement->id)->where('source', 'drf')->where('amount_original', '2500000')->count());
    }
}
