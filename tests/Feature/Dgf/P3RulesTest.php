<?php

namespace Tests\Feature\Dgf;

use App\Models\Document;
use App\Models\LeaveRequest;
use App\Models\MaterialRequest;
use App\Models\Meeting;
use App\Models\Report;
use App\Models\Staff;
use App\Models\StockItem;
use App\Models\Ticket;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** Module 10 and lot P3 (CDC § 5.10 to 5.15), enforced on the server. */
class P3RulesTest extends TestCase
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

    public function test_every_new_module_page_opens_for_an_authorised_profile(): void
    {
        foreach (['/cartographie', '/rapports', '/presences', '/rh', '/logistique', '/informatique'] as $path) {
            $this->as('directeur@dgf.demo')->get($path)->assertOk();
        }
        // a project manager has only « C » on logistics and IT: the pages open, HR stays closed (« — » in § 4.14)
        $this->as('chef.projet@dgf.demo')->get('/logistique')->assertOk();
        $this->as('chef.projet@dgf.demo')->get('/informatique')->assertOk();
        $this->as('chef.projet@dgf.demo')->get('/rh')->assertForbidden();
    }

    public function test_map_only_shows_projects_of_the_user_scope(): void
    {
        $this->as('ptf@dgf.demo')->get('/cartographie')->assertForbidden(); // PTF: « — » on module 10 in § 4.14
        $chef = User::query()->where('email', 'chef.projet@dgf.demo')->firstOrFail();
        $scope = $chef->assignments()->where('scope_type', 'project')->pluck('scope_id')->all();
        $this->as('chef.projet@dgf.demo')->get('/cartographie')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('cartographie/index')
            ->where('projects', fn ($projects) => collect($projects)->pluck('id')->diff($scope)->isEmpty()));
    }

    public function test_report_is_generated_from_data_then_validated_and_archived_in_the_ged(): void
    {
        $this->as('suivi@dgf.demo')->post('/rapports', ['template' => 'portefeuille', 'period' => now()->format('Y-m')])->assertRedirect();
        $report = Report::query()->latest('id')->firstOrFail();
        $this->assertNotEmpty($report->payload['projects']);
        $this->assertSame('brouillon', $report->status);

        $this->as('suivi@dgf.demo')->post("/rapports/{$report->id}/soumettre", ['analysis' => 'court'])->assertSessionHasErrors('analysis');
        $this->as('suivi@dgf.demo')->post("/rapports/{$report->id}/soumettre", ['analysis' => 'Analyse suffisamment détaillée pour la validation.'])->assertRedirect();
        $this->as('suivi@dgf.demo')->post("/rapports/{$report->id}/decision", ['decision' => 'valide'])->assertForbidden(); // no « V » for M&E
        $this->as('directeur@dgf.demo')->post("/rapports/{$report->id}/decision", ['decision' => 'rejete'])->assertSessionHasErrors('reason');
        $this->as('directeur@dgf.demo')->post("/rapports/{$report->id}/decision", ['decision' => 'valide'])->assertRedirect();

        $report->refresh();
        $this->assertSame('valide', $report->status);
        $this->assertNotNull(Document::query()->find($report->document_id)?->validated_at);
        $this->as('directeur@dgf.demo')->get("/rapports/{$report->id}/export/excel")->assertOk()->assertHeader('Content-Type', 'text/csv; charset=UTF-8');
    }

    public function test_attendance_rejects_duplicates_and_locks_after_validation(): void
    {
        $meeting = Meeting::query()->whereNull('project_id')->firstOrFail();
        $this->as('assistant@dgf.demo')->post("/presences/{$meeting->id}", ['name' => 'Agent Test', 'method' => 'manuscrite'])->assertSessionHasNoErrors();
        $this->as('assistant@dgf.demo')->post("/presences/{$meeting->id}", ['name' => 'agent test', 'method' => 'compte'])->assertSessionHasErrors('name');
        $this->as('assistant@dgf.demo')->post("/presences/{$meeting->id}/valider")->assertRedirect();
        $this->as('assistant@dgf.demo')->post("/presences/{$meeting->id}", ['name' => 'Retardataire', 'method' => 'manuscrite'])->assertStatus(422);
    }

    public function test_leave_needs_a_balance_and_only_validators_decide(): void
    {
        $staff = Staff::query()->firstOrFail();
        $start = now()->addMonths(2)->startOfWeek();
        $this->as('assistant@dgf.demo')->post('/rh/conges', ['staff_id' => $staff->id, 'kind' => 'conge', 'starts_on' => $start->toDateString(), 'ends_on' => $start->copy()->addDays(60)->toDateString()])->assertSessionHasErrors('ends_on');
        $this->as('assistant@dgf.demo')->post('/rh/conges', ['staff_id' => $staff->id, 'kind' => 'conge', 'starts_on' => $start->toDateString(), 'ends_on' => $start->copy()->addDays(6)->toDateString()])->assertSessionHasNoErrors();
        $leave = LeaveRequest::query()->latest('id')->firstOrFail();
        $this->assertSame(5, $leave->days); // Monday to Sunday = 5 working days

        $this->as('assistant@dgf.demo')->post("/rh/conges/{$leave->id}", ['status' => 'validee'])->assertForbidden();
        $this->as('directeur@dgf.demo')->post("/rh/conges/{$leave->id}", ['status' => 'validee'])->assertRedirect();
        $this->assertSame('validee', $leave->fresh()->status);
    }

    public function test_material_request_is_approved_then_delivered_from_stock(): void
    {
        $item = StockItem::query()->where('quantity', '>', 5)->firstOrFail();
        $this->as('chef.projet@dgf.demo')->post('/logistique/demandes', ['stock_item_id' => $item->id, 'quantity' => 2])->assertRedirect();
        $req = MaterialRequest::query()->latest('id')->firstOrFail();

        $this->as('chef.projet@dgf.demo')->post("/logistique/demandes/{$req->id}/decision", ['status' => 'validee'])->assertForbidden();
        $this->as('assistant@dgf.demo')->post("/logistique/demandes/{$req->id}/livrer")->assertStatus(422); // not validated yet
        $this->as('sous.directeur@dgf.demo')->post("/logistique/demandes/{$req->id}/decision", ['status' => 'validee'])->assertRedirect();
        $this->as('assistant@dgf.demo')->post("/logistique/demandes/{$req->id}/livrer")->assertRedirect();

        $this->assertSame($item->quantity - 2, $item->fresh()->quantity);
        $this->assertSame('livree', $req->fresh()->status);
    }

    public function test_tickets_are_created_by_anyone_but_processed_only_by_technicians(): void
    {
        $this->as('chef.projet@dgf.demo')->post('/informatique/tickets', ['category' => 'incident', 'priority' => 'haute', 'subject' => 'Écran noir', 'description' => 'Le poste ne s’allume plus.'])->assertRedirect();
        $ticket = Ticket::query()->latest('id')->firstOrFail();
        $this->assertMatchesRegularExpression('/^INC-\d{4}-\d{4}$/', $ticket->number);

        $this->as('chef.projet@dgf.demo')->post("/informatique/tickets/{$ticket->id}", ['status' => 'en_cours'])->assertForbidden();
        $this->as('admin@dgf.demo')->post("/informatique/tickets/{$ticket->id}", ['status' => 'resolu'])->assertStatus(422); // solution required
        $this->as('admin@dgf.demo')->post("/informatique/tickets/{$ticket->id}", ['status' => 'resolu', 'note' => 'Câble remplacé.'])->assertRedirect();
        $this->as('chef.projet@dgf.demo')->post("/informatique/tickets/{$ticket->id}/evaluation", ['satisfaction' => 5])->assertRedirect();
        $this->assertSame('clos', $ticket->fresh()->status);

        // a requester only sees their own tickets
        $this->as('suivi@dgf.demo')->get('/informatique')->assertInertia(fn (Assert $page) => $page->where('tickets', fn ($ts) => collect($ts)->every(fn ($t) => $t['requester_id'] === User::query()->where('email', 'suivi@dgf.demo')->value('id'))));
    }
}
