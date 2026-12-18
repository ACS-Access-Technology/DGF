<?php

namespace Tests\Feature\Dgf;

use App\Models\Exemption;
use App\Models\Market;
use App\Models\Meeting;
use App\Models\Mission;
use App\Models\NoObjection;
use App\Models\User;
use App\Support\Access;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** Business rules of lot P2 (CDC § 5.6 to 5.9), enforced on the server. */
class P2RulesTest extends TestCase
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

    public function test_an_incomplete_exemption_file_cannot_be_transmitted(): void
    {
        $exemption = Exemption::query()->where('status', 'constitution')->get()->first(fn ($e) => ! $e->isComplete());
        $chef = User::query()->where('email', 'chef.projet@dgf.demo')->firstOrFail();
        $chef->assignments()->firstOrCreate(['role_code' => 'chef_projet', 'scope_type' => 'project', 'scope_id' => $exemption->project_id]);

        $this->as('chef.projet@dgf.demo')->post("/exonerations/{$exemption->id}/transmettre")->assertSessionHasErrors('checklist');
        $this->assertSame('constitution', $exemption->fresh()->status);

        $exemption->update(['checklist' => collect($exemption->checklist)->map(fn ($c) => [...$c, 'done' => true])->all()]);
        $this->as('chef.projet@dgf.demo')->post("/exonerations/{$exemption->id}/transmettre")->assertSessionHasNoErrors();
        $this->assertSame('instruction', $exemption->fresh()->status);
    }

    public function test_a_no_objection_pending_beyond_21_days_is_late(): void
    {
        $ano = NoObjection::query()->create(['market_id' => Market::query()->value('id'), 'authority' => 'DGMP', 'subject' => 'Test', 'requested_on' => now()->subDays(22)->toDateString()]);
        $this->assertTrue($ano->isLate());
        $ano->update(['requested_on' => now()->subDays(20)->toDateString()]);
        $this->assertFalse($ano->fresh()->isLate());
    }

    public function test_the_approval_authority_follows_the_market_amount(): void
    {
        $authority = fn (?string $contract, string $estimate = '0') => (new Market(['contract_xof' => $contract, 'estimated_xof' => $estimate]))->approvalAuthority();

        $this->assertSame('Ministre technique', $authority('300000000'));
        $this->assertSame('DGMP', $authority('300000001'));
        $this->assertSame('DGMP', $authority('500000000'));
        $this->assertSame('Cabinet du MEFB', $authority('1000000000'));
        $this->assertSame('Ministre du MEFB', $authority('1000000001'));
        // before the contract is signed, the estimate decides
        $this->assertSame('Cabinet du MEFB', $authority(null, '620000000'));
    }

    public function test_mission_order_is_numbered_on_submission_and_only_validators_decide(): void
    {
        $mission = Mission::query()->where('status', 'planifiee')->firstOrFail();
        $this->as('chef.projet@dgf.demo')->post("/missions/{$mission->id}/soumettre")->assertRedirect();
        $mission->refresh();
        $this->assertSame('soumise', $mission->status);
        $this->assertMatchesRegularExpression('/^OM-\d{4}-\d{4}$/', $mission->order_number);

        // the project manager has no « V » right on module 8
        $this->as('chef.projet@dgf.demo')->post("/missions/{$mission->id}/decision", ['decision' => 'valider'])->assertForbidden();
        // returning a mission order requires a reason
        $this->as('directeur@dgf.demo')->post("/missions/{$mission->id}/decision", ['decision' => 'retourner'])->assertSessionHasErrors('reason');
        $this->as('directeur@dgf.demo')->post("/missions/{$mission->id}/decision", ['decision' => 'valider'])->assertRedirect();
        $this->assertSame('validee', $mission->fresh()->status);
    }

    public function test_a_meeting_cannot_be_closed_without_minutes_and_qr_checkin_signs_once(): void
    {
        $meeting = Meeting::query()->whereNull('project_id')->where('status', 'planifiee')->firstOrFail();
        $this->as('assistant@dgf.demo')->post("/reunions/{$meeting->id}/statut", ['status' => 'cloturee'])->assertSessionHasErrors('minutes');

        $before = $meeting->attendances()->count();
        // opening the QR link only shows the confirmation page
        $this->as('suivi@dgf.demo')->get("/presences/emargement/{$meeting->checkin_token}")->assertOk()->assertInertia(fn (Assert $page) => $page->component('presences/emargement')->where('signed', false));
        $this->assertSame($before, $meeting->attendances()->count());

        $this->as('suivi@dgf.demo')->post("/presences/emargement/{$meeting->checkin_token}")->assertRedirect('/reunions');
        $this->as('suivi@dgf.demo')->post("/presences/emargement/{$meeting->checkin_token}")->assertRedirect('/reunions');
        $this->assertSame($before + 1, $meeting->attendances()->count());
        $this->assertDatabaseHas('audit_logs', ['action' => 'attendance.qr_sign']);

        // a validated sheet refuses any QR signature
        $meeting->update(['attendance_validated_at' => now()]);
        $this->as('directeur@dgf.demo')->post("/presences/emargement/{$meeting->checkin_token}")->assertStatus(422);
        $this->assertSame($before + 1, $meeting->attendances()->count());
    }

    public function test_markets_follow_the_project_scope(): void
    {
        $ugp = User::query()->where('email', 'ugp@dgf.demo')->firstOrFail();
        $this->as('ugp@dgf.demo')->get('/marches')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('marches/index')
            ->where('markets', fn ($markets) => collect($markets)->pluck('project.id')->diff(Access::for($ugp)->projects()->pluck('id'))->isEmpty()));
        $this->as('chef.projet@dgf.demo')->get('/marches')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('marches/index')
            ->where('markets', fn ($markets) => collect($markets)->pluck('project.id')->diff(\App\Support\Access::for(User::query()->where('email', 'chef.projet@dgf.demo')->firstOrFail())->projects()->pluck('id'))->isEmpty()));
    }
}
