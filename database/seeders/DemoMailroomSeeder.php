<?php

namespace Database\Seeders;

use App\Models\Correspondence;
use App\Models\Project;
use App\Models\ReferentialItem;
use App\Models\User;
use App\Services\Mailroom;
use App\Services\Workflows;
use Illuminate\Database\Seeder;

/** Demonstration registers for the correspondence module (COU-01 à COU-14). Fictitious, additive and idempotent. */
class DemoMailroomSeeder extends Seeder
{
    private const FOLDER = 'Dossier de démonstration';

    public function run(): void
    {
        if (Correspondence::query()->where('folder', self::FOLDER)->exists()) {
            return;
        }
        $u = User::query()->where('is_demo', true)->get()->keyBy('email');
        $p = Project::query()->pluck('id', 'code');
        $letter = ReferentialItem::query()->where('type', 'type_courrier')->where('code', 'LTR')->value('id');
        $note = ReferentialItem::query()->where('type', 'type_courrier')->where('code', 'NOTE')->value('id');
        $sd = 'Sous-direction fictive du suivi-évaluation';
        $sp = 'Service fictif du portefeuille';
        $ago = fn (int $days) => now()->subDays($days);

        // existing demo incoming mails: give them a reception date, a type, references and a structure
        Correspondence::query()->where('is_demo', true)->where('direction', 'entrant')->whereNull('received_on')->get()->each(function (Correspondence $m, int $i) use ($letter, $u, $sp) {
            $m->update(['received_on' => $m->created_at->copy()->subDays(1)->toDateString(), 'type_id' => $letter, 'created_by' => $u['assistant@dgf.demo']->id,
                'refs' => ['emetteur' => sprintf('UGP/%03d/DEMO', 40 + $i), 'dgf' => sprintf('DGF/A/%04d', 210 + $i)]]);
            $m->assignments()->whereNull('structure')->update(['structure' => $sp, 'assigned_by' => $u['sous.directeur@dgf.demo']->id]);
        });

        $in = function (array $a) use ($u, $letter) {
            return Correspondence::query()->create([
                'direction' => 'entrant', 'number' => Mailroom::number('entrant'), 'type_id' => $letter, 'priority' => 'normale', 'confidentiality' => 'standard',
                'body' => 'Courrier fictif de démonstration.', 'folder' => self::FOLDER, 'status' => 'enregistre', 'created_by' => $u['assistant@dgf.demo']->id, 'is_demo' => true,
                ...$a, 'acknowledged_at' => $a['created_at'],
            ]);
        };
        $line = fn (Correspondence $m, string $email, string $structure, int $dueIn, ?int $doneDaysAgo = null) => $m->assignments()->create([
            'user_id' => $u[$email]->id, 'structure' => $structure, 'assigned_by' => $u['sous.directeur@dgf.demo']->id, 'instruction' => 'Analyser et proposer une suite.',
            'due_on' => now()->addDays($dueIn)->toDateString(), 'active' => true, 'created_at' => $m->created_at,
            'done_at' => $doneDaysAgo === null ? null : now()->subDays($doneDaysAgo), 'done_note' => $doneDaysAgo === null ? null : 'Analyse transmise (démonstration).',
        ]);

        // treated incoming mails, spread over past months for the volumes and delays
        foreach ([[150, 'DEMO-PRJ-05', $sd, 138], [118, 'DEMO-PRJ-06', $sp, 109], [84, 'DEMO-PRJ-01', $sd, 79], [52, 'DEMO-PRJ-11', $sp, 41], [30, 'DEMO-PRJ-14', $sd, 26]] as $i => [$days, $code, $structure, $done]) {
            $m = $in(['subject' => ['Demande de mise à jour du plan de passation — démonstration', 'Observations sur le PTBA révisé — démonstration', 'Transmission du rapport d’audit annuel — démonstration', 'Demande de prorogation de la mission de supervision — démonstration', 'Compte rendu du comité de pilotage — démonstration'][$i],
                'sender' => 'UGP fictive '.$code, 'project_id' => $p[$code] ?? null, 'received_on' => $ago($days + 1)->toDateString(), 'created_at' => $ago($days),
                'status' => 'traite', 'processed_at' => $ago($done), 'refs' => ['emetteur' => "UGP/$code/".(100 + $i), 'dgf' => sprintf('DGF/A/%04d', 120 + $i)]]);
            $line($m, 'chef.projet@dgf.demo', $structure, -$done, $done);
        }

        // several assignees, one of them reassigned after an error (COU-05, COU-06)
        $multi = $in(['subject' => 'Demande conjointe d’avis sur la restructuration du financement — démonstration', 'sender' => 'Agence fictive de coopération', 'project_id' => $p['DEMO-PRJ-07'] ?? null,
            'received_on' => $ago(8)->toDateString(), 'created_at' => $ago(7), 'status' => 'impute', 'priority' => 'haute',
            'refs' => ['emetteur' => 'AFC/2026/DEMO-17', 'cabinet' => 'CAB/MIN/0042-DEMO', 'dgf' => 'DGF/A/0231', 'dseppp' => 'DSEPPP/0098']]);
        $line($multi, 'chef.projet@dgf.demo', $sp, 5);
        $wrong = $line($multi, 'superviseur@dgf.demo', $sd, -1);
        $new = $multi->assignments()->create(['user_id' => $u['suivi@dgf.demo']->id, 'structure' => $sd, 'assigned_by' => $u['sous.directeur@dgf.demo']->id, 'instruction' => 'Analyser et proposer une suite.', 'due_on' => now()->subDay()->toDateString(), 'active' => true]);
        $wrong->update(['active' => false, 'ended_at' => $ago(6), 'ended_reason' => 'Imputation erronée : relève du suivi-évaluation (démonstration).', 'replaced_by_id' => $new->id]);

        // registered, not yet assigned, confidential
        $in(['subject' => 'Note confidentielle sur un contentieux contractuel — démonstration', 'sender' => 'Cabinet fictif du Ministère', 'received_on' => now()->toDateString(), 'created_at' => now(),
            'priority' => 'urgente', 'confidentiality' => 'confidentiel', 'refs' => ['cabinet' => 'CAB/MIN/0057-DEMO']]);

        // outgoing: one answered and dispatched, one in the visa circuit (COU-09, COU-11)
        $reply = Correspondence::query()->create(['direction' => 'sortant', 'number' => Mailroom::number('sortant'), 'type_id' => $letter, 'subject' => 'Réponse sur la restructuration du financement — démonstration',
            'recipient' => 'Agence fictive de coopération', 'project_id' => $p['DEMO-PRJ-07'] ?? null, 'related_id' => $multi->id, 'template' => 'reponse', 'priority' => 'haute', 'confidentiality' => 'standard',
            'body' => config('dgf.correspondence.templates.reponse.body'), 'folder' => self::FOLDER, 'created_by' => $u['assistant@dgf.demo']->id, 'created_at' => $ago(3), 'is_demo' => true]);
        $wf = Workflows::start($reply);
        Workflows::act($wf, $u['sous.directeur@dgf.demo'], 'valider', null);
        Workflows::act($wf->fresh(), $u['directeur@dgf.demo'], 'valider', null);
        Mailroom::send($reply->fresh(), 'coursier', 'BORD-DEMO-0012', null);

        $draft = Correspondence::query()->create(['direction' => 'sortant', 'number' => Mailroom::number('sortant'), 'type_id' => $letter, 'subject' => 'Relance sur les conditions préalables au décaissement — démonstration',
            'recipient' => 'UGP fictive Électrification', 'project_id' => $p['DEMO-PRJ-04'] ?? null, 'template' => 'relance', 'priority' => 'normale', 'confidentiality' => 'standard',
            'body' => config('dgf.correspondence.templates.relance.body'), 'folder' => self::FOLDER, 'created_by' => $u['assistant@dgf.demo']->id, 'created_at' => $ago(1), 'is_demo' => true]);
        Workflows::start($draft);

        // internal notes in circulation (COU-08)
        foreach (['Note interne : calendrier des revues de portefeuille — démonstration', 'Note interne : organisation de l’atelier de restitution — démonstration'] as $i => $subject) {
            $n = Correspondence::query()->create(['direction' => 'interne', 'number' => Mailroom::number('interne'), 'type_id' => $note, 'subject' => $subject, 'recipient' => 'Ensemble des agents DSEPPP',
                'priority' => 'normale', 'confidentiality' => 'standard', 'body' => 'Note fictive de démonstration.', 'folder' => self::FOLDER, 'created_by' => $u['assistant@dgf.demo']->id, 'created_at' => $ago(10 - $i * 8), 'is_demo' => true]);
            $wf = Workflows::start($n);
            if ($i === 0) {
                Workflows::act($wf, $u['sous.directeur@dgf.demo'], 'valider', null);
            }
        }
    }
}
