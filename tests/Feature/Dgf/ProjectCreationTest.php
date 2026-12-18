<?php

namespace Tests\Feature\Dgf;

use App\Models\FinancingAgreement;
use App\Models\Project;
use App\Models\ReferentialItem;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** Creation of a project sheet: the form, the initial agreement and who may open it. */
class ProjectCreationTest extends TestCase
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

    public function test_the_creation_form_lists_the_referentials_and_a_partner_cannot_open_it(): void
    {
        $this->as('ptf@dgf.demo')->get('/projets/creer')->assertForbidden();

        $this->as('directeur@dgf.demo')->get('/projets/creer')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('projets/form')
                ->where('project', null)
                ->where('canAssignManager', true)
                ->has('ministries')
                ->has('donors')
                ->has('ugps'));
    }

    public function test_creating_a_project_records_the_initial_agreement_in_fcfa(): void
    {
        $this->as('directeur@dgf.demo')->post('/projets', [
            'code' => 'PRJ-21',
            'title' => 'Pistes du Sud',
            'ministry_id' => ReferentialItem::query()->where('type', 'ministere')->value('id'),
            'ugp_id' => ReferentialItem::query()->where('type', 'ugp')->value('id'),
            'agreement' => [
                'donor_id' => ReferentialItem::query()->where('type', 'bailleur')->value('id'),
                'reference' => 'CONV-21',
                'currency_code' => 'XOF',
                'amount_original' => '2500000000',
                'is_counterpart' => false,
            ],
        ])->assertRedirect()->assertSessionHasNoErrors();

        $project = Project::query()->where('code', 'PRJ-21')->firstOrFail();
        $agreement = FinancingAgreement::query()->where('project_id', $project->id)->firstOrFail();
        $this->assertSame('en_maturation', $project->status);
        $this->assertSame('CONV-21', $agreement->reference);
        $this->assertSame('XOF', $agreement->currency_code);
        $this->assertFalse((bool) $agreement->is_counterpart);
    }

    public function test_a_project_without_an_initial_agreement_is_refused(): void
    {
        $this->as('directeur@dgf.demo')->post('/projets', [
            'code' => 'PRJ-22',
            'title' => 'Projet sans convention',
            'ministry_id' => ReferentialItem::query()->where('type', 'ministere')->value('id'),
        ])->assertSessionHasErrors('agreement');

        $this->assertNull(Project::query()->where('code', 'PRJ-22')->first());
    }
}
