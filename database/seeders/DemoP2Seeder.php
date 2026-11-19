<?php

namespace Database\Seeders;

use App\Models\CounterpartLine;
use App\Models\Exemption;
use App\Models\Market;
use App\Models\Meeting;
use App\Models\Mission;
use App\Models\Project;
use App\Models\Recommendation;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

/**
 * Demonstration data for lot P2 (procurement and ANO, exemptions and counterpart, missions, meetings).
 * Additive and idempotent; runs after DemoPortfolioSeeder. All records are fictitious and labelled.
 */
class DemoP2Seeder extends Seeder
{
    public function run(): void
    {
        if (Market::query()->exists()) {
            return;
        }
        $projects = Project::query()->where('code', 'like', 'DEMO-PRJ-%')->whereNotIn('status', ['en_maturation'])->orderBy('code')->get()->keyBy('code');
        if ($projects->isEmpty()) {
            return;
        }
        $users = User::query()->where('is_demo', true)->get()->keyBy('email');
        $d = fn (int $days) => now()->addDays($days)->toDateString();
        $stages = array_keys(Market::STAGES);

        // ---------------------------------------------------------------- 6. Markets and ANO
        $markets = [
            ['DEMO-PRJ-01', 'Travaux de bitumage de pistes rurales — lot 1', 'ptf', 'AOI', 4_800_000_000, 'execution', 'Entreprise fictive Batir Nord', 62],
            ['DEMO-PRJ-01', 'Contrôle et surveillance des travaux', 'ptf', 'Consultants', 620_000_000, 'approbation', null, null],
            ['DEMO-PRJ-02', 'Équipement médical des centres de santé', 'ptf', 'AON', 2_150_000_000, 'evaluation', null, null],
            ['DEMO-PRJ-04', 'Fourniture et pose de mini-réseaux solaires', 'ptf', 'AOI', 7_900_000_000, 'publication', null, null],
            ['DEMO-PRJ-05', 'Pistes de collecte cacao — lot 2', 'nationale', 'AON', 1_380_000_000, 'execution', 'Entreprise fictive Agro-Routes', 38],
            ['DEMO-PRJ-06', 'Château d’eau et réseau de distribution', 'ptf', 'AOI', 3_600_000_000, 'notification', 'Groupement fictif Hydro-Sud', null],
            ['DEMO-PRJ-07', 'Développement de la plateforme de services numériques', 'ptf', 'Consultants', 1_900_000_000, 'dao', null, null],
            ['DEMO-PRJ-08', 'Réhabilitation du corridor — section 2', 'ptf', 'AOI', 9_200_000_000, 'execution', 'Entreprise fictive Grands Travaux', 18],
            ['DEMO-PRJ-14', 'Construction de trois ouvrages de franchissement', 'nationale', 'AON', 2_700_000_000, 'attribution', null, null],
            ['DEMO-PRJ-16', 'Pylônes et liaisons de couverture numérique', 'ptf', 'AOI', 4_100_000_000, 'ouverture', null, null],
        ];
        $created = [];
        foreach ($markets as $i => [$code, $title, $procedure, $method, $amount, $stage, $contractor, $physical]) {
            if (! $projects->has($code)) {
                continue;
            }
            $reach = array_search($stage, $stages, true);
            $planned = [];
            $actual = [];
            $cursor = -240 + $i * 9;
            foreach ($stages as $k => $s) {
                $planned[$s] = $d($cursor + $k * 21);
                if ($k < $reach) {
                    // realised with a delay that grows at evaluation/approval (typical bottlenecks)
                    $slip = in_array($s, ['evaluation', 'approbation'], true) ? 18 + $i * 2 : 4 + $i;
                    $actual[$s] = $d(min($cursor + $k * 21 + $slip, -1));
                }
            }
            $created[] = Market::query()->create([
                'project_id' => $projects[$code]->id, 'reference' => sprintf('MP-DEMO-%03d', $i + 1), 'title' => $title.' — démonstration',
                'procedure' => $procedure, 'method' => $method, 'estimated_xof' => $amount, 'contract_xof' => $contractor ? $amount * 0.97 : null,
                'contractor' => $contractor ? $contractor.' — fictive' : null, 'stage' => $stage, 'planned' => $planned, 'actual' => $actual,
                'physical_rate' => $physical, 'blockage' => $code === 'DEMO-PRJ-08' ? 'Défaillance de l’entreprise sur la section 2, mise en demeure — démonstration' : null, 'is_demo' => true,
            ]);
        }
        foreach ($created as $i => $market) {
            $market->noObjections()->create(['authority' => $market->procedure === 'ptf' ? 'PTF' : 'DGMP', 'subject' => 'ANO sur le dossier d’appel d’offres', 'requested_on' => $d(-200 + $i * 7), 'answered_on' => $d(-200 + $i * 7 + 12 + $i * 2), 'decision' => 'favorable']);
            if (in_array($market->stage, ['evaluation', 'attribution', 'approbation', 'ouverture'], true)) {
                // pending ANO, some beyond 21 days (PPM-04 alert)
                $market->noObjections()->create(['authority' => $market->procedure === 'ptf' ? 'PTF' : 'DGMP', 'subject' => 'ANO sur le rapport d’évaluation des offres', 'requested_on' => $d(-8 - $i * 4)]);
            }
        }

        // ---------------------------------------------------------------- 7. Exemptions and counterpart
        $checklist = fn (array $done) => collect(['Demande signée du coordonnateur', 'Copie de l’accord de financement', 'Marché approuvé', 'Liste quantitative des biens', 'Factures pro forma'])
            ->map(fn ($label, $k) => ['label' => $label, 'done' => in_array($k, $done, true)])->all();
        $exemptions = [
            ['DEMO-PRJ-01', 0, 'douaniere', 'DGD', 410_000_000, 'approuve', -120, -78, [0, 1, 2, 3, 4]],
            ['DEMO-PRJ-04', null, 'douaniere', 'DGD', 690_000_000, 'instruction', -52, null, [0, 1, 2, 3, 4]],
            ['DEMO-PRJ-05', 4, 'fiscale', 'DGI', 120_000_000, 'instruction', -18, null, [0, 1, 2, 3, 4]],
            ['DEMO-PRJ-06', 5, 'fiscale', 'MEFB', 260_000_000, 'constitution', null, null, [0, 1, 3]],
            ['DEMO-PRJ-08', 7, 'douaniere', 'DGD', 830_000_000, 'rejete', -150, -96, [0, 1, 2, 3, 4]],
            ['DEMO-PRJ-14', null, 'fiscale', 'DGI', 95_000_000, 'constitution', null, null, [0, 1, 2, 3]],
        ];
        foreach ($exemptions as $i => [$code, $market, $nature, $admin, $amount, $status, $sub, $dec, $done]) {
            if (! $projects->has($code)) {
                continue;
            }
            Exemption::query()->create([
                'project_id' => $projects[$code]->id, 'market_id' => $market !== null && isset($created[$market]) ? $created[$market]->id : null,
                'reference' => sprintf('EXO-DEMO-%03d', $i + 1), 'nature' => $nature, 'administration' => $admin, 'amount_xof' => $amount,
                'checklist' => $checklist($done), 'status' => $status, 'submitted_on' => $sub === null ? null : $d($sub), 'decided_on' => $dec === null ? null : $d($dec),
                'max_days' => $admin === 'DGD' ? 30 : 45, 'is_demo' => true,
            ]);
        }
        foreach (['DEMO-PRJ-01', 'DEMO-PRJ-02', 'DEMO-PRJ-05', 'DEMO-PRJ-06', 'DEMO-PRJ-08', 'DEMO-PRJ-14', 'DEMO-PRJ-16'] as $p => $code) {
            if (! $projects->has($code)) {
                continue;
            }
            foreach (range(1, 12) as $month) {
                $need = (120 + 15 * (($month + $p) % 5)) * 1_000_000;
                $budgeted = $month <= now()->month + 2 ? $need * (0.82 + 0.03 * ($p % 4)) : $need * 0.8;
                $mobilized = $month <= now()->month ? $budgeted * (0.55 + 0.08 * (($month + $p) % 4)) : 0;
                CounterpartLine::query()->create(['project_id' => $projects[$code]->id, 'year' => now()->year, 'month' => $month, 'need_xof' => round($need), 'budgeted_xof' => round($budgeted), 'mobilized_xof' => round($mobilized)]);
            }
        }

        // ---------------------------------------------------------------- 8. Missions
        $team = collect(['chef.projet@dgf.demo', 'suivi@dgf.demo', 'sous.directeur@dgf.demo', 'assistant@dgf.demo'])->map(fn ($e) => $users[$e] ?? null)->filter();
        $missions = [
            ['Supervision des travaux de pistes rurales', 'supervision', 'Korhogo', -60, -55, 6_500_000, 'realisee', ['DEMO-PRJ-01'], 7_100_000],
            ['Revue à mi-parcours avec le partenaire', 'revue', 'Abidjan', -30, -28, 2_200_000, 'realisee', ['DEMO-PRJ-02', 'DEMO-PRJ-04'], 1_950_000],
            ['Mission d’appui à l’UGP Électrification', 'appui', 'Bondoukou', 6, 10, 5_800_000, 'validee', ['DEMO-PRJ-04'], null],
            ['Constat de terrain sur le corridor suspendu', 'terrain', 'Daloa', 14, 17, 4_300_000, 'soumise', ['DEMO-PRJ-08'], null],
            ['Supervision des ouvrages de franchissement', 'supervision', 'Man', 25, 29, 6_100_000, 'planifiee', ['DEMO-PRJ-14'], null],
            ['Visite des sites d’adduction d’eau', 'terrain', 'San-Pédro', -12, -9, 3_900_000, 'en_cours', ['DEMO-PRJ-06'], null],
        ];
        $seq = 0;
        foreach ($missions as $i => [$object, $kind, $place, $from, $to, $budget, $status, $codes, $cost]) {
            $mission = Mission::query()->create([
                'object' => $object.' — démonstration', 'kind' => $kind, 'location' => $place, 'starts_on' => $d($from), 'ends_on' => $d($to), 'budget_xof' => $budget,
                'actual_cost_xof' => $cost, 'status' => $status, 'order_number' => $status === 'planifiee' ? null : sprintf('OM-%d-%04d', now()->year, ++$seq),
                'requested_by' => $users['chef.projet@dgf.demo']->id ?? null, 'validated_by' => in_array($status, ['validee', 'en_cours', 'realisee'], true) ? ($users['directeur@dgf.demo']->id ?? null) : null,
                'report' => $status === 'realisee' ? 'Rapport fictif : avancement conforme sur deux sites, retard de mobilisation sur le troisième. Trois recommandations formulées.' : null,
                'is_demo' => true,
            ]);
            // Eloquent\Collection::only() filters by primary key, not by array key: resolve codes explicitly.
            $ids = collect($codes)->map(fn ($code) => $projects->get($code)?->id)->filter()->values();
            $mission->projects()->sync($ids);
            $mission->participants()->sync($team->take(2 + $i % 2)->pluck('id'));
            if ($status === 'realisee') {
                Recommendation::query()->whereIn('project_id', $ids)->whereNull('mission_id')->limit(2)->update(['mission_id' => $mission->id, 'source' => 'Mission DSEPPP']);
            }
        }
        Recommendation::query()->where('status', 'non_demarree')->update(['priority' => 'haute']);

        // ---------------------------------------------------------------- 9. Meetings, decisions, attendance
        $meetings = [
            ['comite_pilotage', 'Comité de pilotage du portefeuille — semestre 2', -21, 'Salle du conseil DGF', null, 'cloturee'],
            ['revue_portefeuille', 'Revue trimestrielle du portefeuille — T3', -6, 'Salle DSEPPP', null, 'tenue'],
            ['comite_technique', 'Comité technique — Électrification rurale', 4, 'Salle 2', 'DEMO-PRJ-04', 'convoquee'],
            ['reunion', 'Réunion de suivi — corridor routier suspendu', 9, 'Salle DSEPPP', 'DEMO-PRJ-08', 'planifiee'],
            ['journee_nationale', 'Journée nationale des projets — édition de démonstration', 40, 'Palais de la culture (fictif)', null, 'planifiee'],
        ];
        $people = [['Awa Koné', 'DSI'], ['Marie Bamba', 'DSEPPP'], ['Serge Yao', 'DSEPPP'], ['Fatou Diallo', 'DSEPPP'], ['Coordonnateur UGP fictif', 'UGP'], ['Représentant PTF fictif', 'Partenaire']];
        foreach ($meetings as $i => [$body, $title, $days, $room, $code, $status]) {
            $meeting = Meeting::query()->create([
                'body' => $body, 'title' => $title, 'starts_at' => now()->addDays($days)->setTime(9 + $i % 3, 0), 'room' => $room,
                'project_id' => $code && $projects->has($code) ? $projects[$code]->id : null, 'status' => $status, 'checkin_token' => Str::random(32),
                'agenda' => "1. Point d’avancement du portefeuille\n2. Projets à risque de suspension\n3. Recommandations en retard\n4. Divers",
                'minutes' => $status === 'cloturee' ? 'Compte rendu fictif : le comité a examiné l’exécution financière et retenu trois décisions.' : null, 'is_demo' => true,
            ]);
            if ($days < 0) {
                foreach ([['Plan d’accélération des décaissements du corridor', 'Chef de projet', 10, 'en_cours'], ['Relance de la DGBF sur la contrepartie', 'Sous-directeur', -3, 'a_faire'], ['Mise à jour du plan de passation', 'UGP', -15, 'realisee']] as [$label, $owner, $due, $st]) {
                    $meeting->decisions()->create(['label' => $label.' — démonstration', 'responsible' => $owner, 'due_on' => $d($due), 'status' => $st]);
                }
                foreach (array_slice($people, 0, 4 + $i) as $k => [$name, $org]) {
                    $meeting->attendances()->create(['name' => $name, 'organization' => $org, 'method' => $k % 2 ? 'qr' : 'compte', 'signed_at' => $meeting->starts_at->copy()->addMinutes(5 + $k)]);
                }
            }
        }
    }
}
