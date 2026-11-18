<?php

namespace Tests\Feature\Dgf;

use App\Models\Correspondence;
use App\Models\CorrespondenceAssignment;
use App\Models\User;
use App\Services\Mailroom;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CorrespondenceTest extends TestCase
{
    use RefreshDatabase;

    private function as(string $email)
    {
        return $this->actingAs(User::query()->where('email', $email)->firstOrFail())->withSession(['two_factor_passed' => true]);
    }

    private function user(string $email): User
    {
        return User::query()->where('email', $email)->firstOrFail();
    }

    public function test_incoming_mail_gets_unique_number_receipt_and_references(): void
    {
        $this->seed(DatabaseSeeder::class);
        $before = Correspondence::query()->where('direction', 'entrant')->count();

        $this->as('assistant@dgf.demo')->post('/courriers', [
            'direction' => 'entrant', 'sender' => 'Expéditeur fictif', 'subject' => 'Test', 'priority' => 'haute', 'confidentiality' => 'standard',
            'refs' => ['emetteur' => 'EXP/1', 'dgf' => 'DGF/9'],
        ])->assertRedirect();
        $this->as('assistant@dgf.demo')->post('/courriers', ['direction' => 'entrant', 'sender' => 'X', 'subject' => 'Test 2', 'priority' => 'normale', 'confidentiality' => 'standard'])->assertRedirect();

        $mails = Correspondence::query()->where('direction', 'entrant')->latest('id')->take(2)->get();
        $this->assertSame($before + 2, Correspondence::query()->where('direction', 'entrant')->count());
        $this->assertNotSame($mails[0]->number, $mails[1]->number);
        $this->assertSame((int) substr($mails[1]->number, -5) + 1, (int) substr($mails[0]->number, -5));
        $this->assertNotNull($mails[1]->acknowledged_at);
        $this->assertSame(['emetteur' => 'EXP/1', 'dgf' => 'DGF/9'], $mails[1]->refs);
        $this->as('assistant@dgf.demo')->get("/courriers/{$mails[1]->id}/accuse")->assertOk()->assertSee($mails[1]->number);

        // unknown reference keys are refused; a chef de projet (L only) cannot register
        $this->as('assistant@dgf.demo')->post('/courriers', ['direction' => 'entrant', 'sender' => 'X', 'subject' => 'T', 'priority' => 'normale', 'confidentiality' => 'standard', 'refs' => ['autre' => 'x']])->assertSessionHasErrors('refs');
        $this->as('chef.projet@dgf.demo')->post('/courriers', ['direction' => 'entrant', 'sender' => 'X', 'subject' => 'T', 'priority' => 'normale', 'confidentiality' => 'standard'])->assertForbidden();
    }

    public function test_multi_assignment_reassignment_history_and_completion(): void
    {
        $this->seed(DatabaseSeeder::class);
        $mail = Correspondence::query()->create(['direction' => 'entrant', 'number' => Mailroom::number('entrant'), 'subject' => 'Imputation test', 'sender' => 'X', 'priority' => 'normale', 'confidentiality' => 'standard']);
        $chef = $this->user('chef.projet@dgf.demo');
        $suivi = $this->user('suivi@dgf.demo');
        $sup = $this->user('superviseur@dgf.demo');

        $this->as('chef.projet@dgf.demo')->post("/courriers/{$mail->id}/imputer", ['user_ids' => [$chef->id]])->assertForbidden();
        $this->as('sous.directeur@dgf.demo')->post("/courriers/{$mail->id}/imputer", ['user_ids' => [$chef->id, $sup->id], 'structure' => 'Service test', 'instruction' => 'Analyser', 'due_on' => now()->addDays(3)->toDateString()])->assertRedirect();
        $this->assertSame('impute', $mail->fresh()->status);
        $this->assertSame(2, $mail->assignments()->where('active', true)->count());
        $this->assertTrue($chef->notifications()->where('data->title', 'Imputation')->exists());

        $wrong = $mail->assignments()->where('user_id', $sup->id)->first();
        $this->as('sous.directeur@dgf.demo')->post("/imputations/{$wrong->id}/reaffecter", ['user_id' => $suivi->id])->assertSessionHasErrors('reason');
        $this->as('sous.directeur@dgf.demo')->post("/imputations/{$wrong->id}/reaffecter", ['user_id' => $suivi->id, 'reason' => 'Erreur de service'])->assertRedirect();
        $wrong->refresh();
        $this->assertFalse($wrong->active);
        $this->assertSame('Erreur de service', $wrong->ended_reason);
        $replacement = CorrespondenceAssignment::query()->findOrFail($wrong->replaced_by_id);
        $this->assertSame($suivi->id, $replacement->user_id);
        $this->assertSame('Analyser', $replacement->instruction);

        // another agent cannot close someone else's line; each assignee closes their own; the mail is « traité » after the last one
        $chefLine = $mail->assignments()->where('user_id', $chef->id)->first();
        $this->as('superviseur@dgf.demo')->post("/imputations/{$chefLine->id}/traiter")->assertForbidden();
        $this->as('chef.projet@dgf.demo')->post("/imputations/{$chefLine->id}/traiter", ['note' => 'Fait'])->assertRedirect();
        $this->assertSame('impute', $mail->fresh()->status);
        $this->as('suivi@dgf.demo')->post("/imputations/{$replacement->id}/traiter")->assertRedirect();
        $this->assertSame('traite', $mail->fresh()->status);
        $this->assertNotNull($mail->fresh()->processed_at);
    }

    public function test_outgoing_mail_goes_through_visa_before_dispatch(): void
    {
        $this->seed(DatabaseSeeder::class);
        $this->as('assistant@dgf.demo')->post('/courriers', ['direction' => 'sortant', 'recipient' => 'Destinataire fictif', 'subject' => 'Réponse', 'priority' => 'normale', 'confidentiality' => 'standard', 'template' => 'reponse'])->assertRedirect();
        $mail = Correspondence::query()->latest('id')->firstOrFail();
        $this->assertSame('en_circuit', $mail->status);
        $this->assertStringContainsString('Madame, Monsieur', $mail->body);
        $this->assertStringStartsWith('COU-S-', $mail->number);

        $this->as('assistant@dgf.demo')->post("/courriers/{$mail->id}/envoyer", ['dispatch_mode' => 'coursier'])->assertSessionHasErrors('dispatch_mode');
        $this->as('directeur@dgf.demo')->post("/circuits/{$mail->workflow_instance_id}", ['action' => 'valider'])->assertForbidden(); // not their step yet
        $this->as('sous.directeur@dgf.demo')->post("/circuits/{$mail->workflow_instance_id}", ['action' => 'valider'])->assertRedirect();
        $this->as('directeur@dgf.demo')->post("/circuits/{$mail->workflow_instance_id}", ['action' => 'valider'])->assertRedirect();
        $this->assertSame('valide', $mail->fresh()->status);
        $this->assertTrue($this->user('assistant@dgf.demo')->notifications()->where('data->title', 'Courrier visé')->exists());

        $this->as('assistant@dgf.demo')->post("/courriers/{$mail->id}/envoyer", ['dispatch_mode' => 'coursier', 'dispatch_reference' => 'B-1'])->assertRedirect();
        $mail->refresh();
        $this->assertSame('clos', $mail->status);
        $this->assertSame('coursier', $mail->dispatch_mode);
        $this->assertNotNull($mail->sent_at);
    }

    public function test_confidential_and_out_of_scope_mails_are_hidden(): void
    {
        $this->seed(DatabaseSeeder::class);
        $secret = Correspondence::query()->create(['direction' => 'entrant', 'number' => Mailroom::number('entrant'), 'subject' => 'Secret', 'sender' => 'X', 'priority' => 'normale', 'confidentiality' => 'confidentiel']);

        $this->as('chef.projet@dgf.demo')->get("/courriers/{$secret->id}")->assertNotFound();
        $this->as('chef.projet@dgf.demo')->post('/commentaires', ['commentable_type' => 'correspondence', 'commentable_id' => $secret->id, 'body' => 'x'])->assertNotFound();
        $this->as('sous.directeur@dgf.demo')->get("/courriers/{$secret->id}")->assertOk();

        $secret->assignments()->create(['user_id' => $this->user('chef.projet@dgf.demo')->id, 'active' => true]);
        $this->as('chef.projet@dgf.demo')->get("/courriers/{$secret->id}")->assertOk();
    }

    public function test_dashboard_counts_overdue_and_reminders_are_sent_once_a_day(): void
    {
        $this->seed(DatabaseSeeder::class);
        $this->as('sous.directeur@dgf.demo')->get('/courriers?late=1')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('courriers/index')
            ->where('dashboard.counts.retard', fn ($n) => $n > 0)
            ->where('mails.data', fn ($rows) => collect($rows)->every(fn ($r) => $r['late'])));

        $first = Mailroom::remind();
        $this->assertGreaterThan(0, $first);
        $this->assertSame(0, Mailroom::remind());
    }
}
