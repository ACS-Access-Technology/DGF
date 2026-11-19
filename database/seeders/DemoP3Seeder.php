<?php

namespace Database\Seeders;

use App\Http\Controllers\HrController;
use App\Http\Controllers\ReportController;
use App\Models\Equipment;
use App\Models\MaterialRequest;
use App\Models\Project;
use App\Models\Report;
use App\Models\Staff;
use App\Models\StockItem;
use App\Models\Ticket;
use App\Models\User;
use App\Models\Vehicle;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;

/** Demonstration data for lot P3 (reports, HR, logistics, IT). Fictitious, additive and idempotent. */
class DemoP3Seeder extends Seeder
{
    public function run(): void
    {
        if (Staff::query()->exists()) {
            return;
        }
        $u = User::query()->where('is_demo', true)->get()->keyBy('email');
        $d = fn (int $days) => now()->addDays($days)->toDateString();

        // ---------------------------------------------------------------- 13. HR: DSEPPP organisation chart
        $people = [
            ['DSE-001', 'Marie Bamba', 'Directrice', 'Direction', null, 'directeur@dgf.demo'],
            ['DSE-002', 'Serge Yao', 'Sous-directeur du suivi des projets', 'Sous-direction du suivi', 0, 'sous.directeur@dgf.demo'],
            ['DSE-003', 'Aminata Sangaré', 'Sous-directrice de l’évaluation', 'Sous-direction de l’évaluation', 0, null],
            ['DSE-004', 'Fatou Diallo', 'Chargée de portefeuille', 'Sous-direction du suivi', 1, 'chef.projet@dgf.demo'],
            ['DSE-005', 'Koffi N’Guessan', 'Chargé de portefeuille', 'Sous-direction du suivi', 1, null],
            ['DSE-006', 'Ibrahim Touré', 'Chargé de suivi-évaluation', 'Sous-direction de l’évaluation', 2, 'suivi@dgf.demo'],
            ['DSE-007', 'Nadia Coulibaly', 'Superviseure du portefeuille', 'Cellule de synthèse', 0, 'superviseur@dgf.demo'],
            ['DSE-008', 'Paul Aka', 'Archiviste', 'Secrétariat', 0, 'archiviste@dgf.demo'],
            ['DSE-009', 'Esther Gnahoré', 'Assistante administrative', 'Secrétariat', 0, 'assistant@dgf.demo'],
            ['DSE-010', 'Yves Kouamé', 'Chargé d’études', 'Sous-direction de l’évaluation', 2, null],
        ];
        $staff = [];
        foreach ($people as $i => [$reg, $name, $position, $dept, $manager, $email]) {
            $staff[$i] = Staff::query()->create([
                'registration' => $reg, 'name' => $name.' (démonstration)', 'position' => $position, 'department' => $dept,
                'manager_id' => $manager === null ? null : $staff[$manager]->id, 'user_id' => $email ? ($u[$email]->id ?? null) : null,
                'hired_on' => now()->subYears(2 + $i % 7)->startOfMonth()->toDateString(), 'is_demo' => true,
            ]);
            if ($i % 3 === 1) {
                $staff[$i]->assignments()->create(['position' => 'Chargé d’études', 'department' => 'Sous-direction de l’évaluation', 'starts_on' => now()->subYears(4)->toDateString(), 'ends_on' => now()->subYears(1)->subDay()->toDateString()]);
            }
            $staff[$i]->assignments()->create(['position' => $position, 'department' => $dept, 'starts_on' => $i % 3 === 1 ? now()->subYear()->toDateString() : $staff[$i]->hired_on->toDateString()]);
            $staff[$i]->trainings()->create(['title' => ['Suivi-évaluation axé sur les résultats', 'Passation des marchés publics', 'Gestion financière des projets', 'Analyse de données'][$i % 4], 'year' => now()->year - 1, 'kind' => 'suivie']);
            if ($i % 2) {
                $staff[$i]->trainings()->create(['title' => 'Systèmes d’information géographique', 'year' => now()->year + 1, 'kind' => 'besoin']);
            }
        }
        foreach ([[3, 'conge', 5, 16, 'validee'], [5, 'permission', 2, 2, 'soumise'], [7, 'conge', 20, 31, 'soumise'], [8, 'absence', -1, 1, 'validee'], [4, 'conge', -40, -30, 'validee'], [9, 'conge', 12, 15, 'rejetee']] as [$i, $kind, $from, $to, $status]) {
            $days = HrController::workingDays(Carbon::parse($d($from)), Carbon::parse($d($to)));
            $staff[$i]->leaves()->create(['kind' => $kind, 'starts_on' => $d($from), 'ends_on' => $d($to), 'days' => $days, 'status' => $status, 'reason' => 'Motif fictif de démonstration', 'decision_reason' => $status === 'rejetee' ? 'Période de clôture des rapports trimestriels' : null, 'decided_by' => $status === 'soumise' ? null : ($u['directeur@dgf.demo']->id ?? null)]);
        }

        // ---------------------------------------------------------------- 14. Logistics
        $items = [];
        foreach ([['PAP-A4', 'Ramettes de papier A4', 'ramette', 42, 30], ['TON-HP', 'Toners d’imprimante', 'unité', 3, 5], ['CLE-USB', 'Clés USB 64 Go', 'unité', 18, 10], ['STY-BL', 'Stylos bleus', 'boîte', 6, 8], ['CHE-DOS', 'Chemises cartonnées', 'paquet', 25, 10], ['BAT-AA', 'Piles AA', 'paquet', 4, 4], ['CAF-KIT', 'Kits de collation de réunion', 'kit', 12, 6], ['RAL-HDMI', 'Câbles HDMI', 'unité', 7, 3]] as [$code, $label, $unit, $qty, $min]) {
            $items[$code] = StockItem::query()->create(['code' => $code, 'label' => $label, 'unit' => $unit, 'quantity' => $qty, 'min_quantity' => $min]);
            $items[$code]->movements()->create(['kind' => 'entree', 'quantity' => $qty + 10, 'note' => 'Réception fictive', 'user_id' => $u['assistant@dgf.demo']->id ?? null]);
            $items[$code]->movements()->create(['kind' => 'sortie', 'quantity' => -10, 'note' => 'Distribution aux services', 'user_id' => $u['assistant@dgf.demo']->id ?? null]);
        }
        foreach ([['chef.projet@dgf.demo', 'PAP-A4', 5, 'soumise', 'Rapport annuel'], ['suivi@dgf.demo', 'CLE-USB', 2, 'validee', 'Mission de terrain'], ['superviseur@dgf.demo', 'TON-HP', 2, 'soumise', 'Impression des synthèses'], ['archiviste@dgf.demo', 'CHE-DOS', 4, 'livree', 'Classement des conventions'], ['chef.projet@dgf.demo', 'RAL-HDMI', 1, 'rejetee', 'Salle de réunion']] as [$email, $code, $qty, $status, $purpose]) {
            if (! isset($u[$email])) {
                continue;
            }
            MaterialRequest::query()->create(['requester_id' => $u[$email]->id, 'stock_item_id' => $items[$code]->id, 'quantity' => $qty, 'purpose' => $purpose.' — démonstration', 'status' => $status, 'decision_reason' => $status === 'rejetee' ? 'Matériel disponible en salle' : null, 'decided_by' => $status === 'soumise' ? null : ($u['directeur@dgf.demo']->id ?? null)]);
        }
        foreach ([['DEMO-0001-CI', 'Pick-up 4x4 (missions de terrain)', 'chef.projet@dgf.demo', 45, 20, 68_400], ['DEMO-0002-CI', 'Berline de liaison', 'assistant@dgf.demo', -5, 60, 41_200], ['DEMO-0003-CI', 'Minibus 15 places', null, 120, -3, 92_800], ['DEMO-0004-CI', 'Pick-up 4x4 (supervision)', 'suivi@dgf.demo', 200, 35, 23_900]] as $k => [$plate, $model, $email, $ins, $service, $km]) {
            $vehicle = Vehicle::query()->create(['plate' => $plate, 'model' => $model.' — démonstration', 'assigned_user_id' => $email ? ($u[$email]->id ?? null) : null, 'insurance_until' => $d($ins), 'next_service_on' => $d($service), 'mileage' => $km, 'is_demo' => true]);
            foreach (range(0, 5) as $m) {
                $liters = 40 + (($k + $m) % 4) * 12;
                $vehicle->fuel()->create(['filled_on' => now()->subDays($m * 9 + $k)->toDateString(), 'liters' => $liters, 'amount_xof' => $liters * 875]);
            }
        }

        // ---------------------------------------------------------------- 15. IT support
        $eq = [];
        foreach ([['PC-001', 'poste', 'Poste de travail fixe', 'chef.projet@dgf.demo', 'en_service'], ['PC-002', 'portable', 'Ordinateur portable', 'suivi@dgf.demo', 'en_service'], ['PC-003', 'portable', 'Ordinateur portable', 'sous.directeur@dgf.demo', 'en_service'], ['PC-004', 'poste', 'Poste de travail fixe', 'assistant@dgf.demo', 'en_panne'], ['PC-005', 'portable', 'Ordinateur portable', 'directeur@dgf.demo', 'en_service'], ['IMP-01', 'imprimante', 'Imprimante multifonction', null, 'en_service'], ['IMP-02', 'imprimante', 'Imprimante couleur', null, 'en_panne'], ['ECR-01', 'ecran', 'Écran 27 pouces', 'superviseur@dgf.demo', 'en_service'], ['RES-01', 'reseau', 'Borne Wi-Fi salle de réunion', null, 'en_service'], ['PC-006', 'portable', 'Ordinateur portable', null, 'stock']] as [$tag, $kind, $model, $email, $status]) {
            $eq[$tag] = Equipment::query()->create(['tag' => $tag, 'kind' => $kind, 'model' => $model.' — démonstration', 'assigned_user_id' => $email ? ($u[$email]->id ?? null) : null, 'status' => $status, 'is_demo' => true]);
        }
        $admin = $u['admin@dgf.demo']->id ?? null;
        foreach ([
            ['assistant@dgf.demo', 'PC-004', 'materiel', 'haute', 'Le poste ne démarre plus', 'en_cours', -2, null],
            ['chef.projet@dgf.demo', null, 'plateforme', 'normale', 'Export CSV des décaissements à vérifier', 'resolu', -9, 4],
            ['suivi@dgf.demo', null, 'reseau', 'normale', 'Connexion instable en salle DSEPPP', 'affecte', -1, null],
            ['superviseur@dgf.demo', 'IMP-02', 'materiel', 'basse', 'Imprimante couleur hors service', 'nouveau', 0, null],
            ['sous.directeur@dgf.demo', null, 'demande', 'normale', 'Installation d’un logiciel de cartographie', 'clos', -20, 5],
            ['chef.projet@dgf.demo', null, 'incident', 'critique', 'Accès impossible à la messagerie', 'clos', -14, 4],
        ] as $k => [$email, $tag, $cat, $prio, $subject, $status, $daysAgo, $sat]) {
            if (! isset($u[$email])) {
                continue;
            }
            $created = now()->addDays($daysAgo)->setTime(9 + $k, 15);
            $ticket = Ticket::query()->create([
                'number' => sprintf('INC-%d-%04d', now()->year, $k + 1), 'requester_id' => $u[$email]->id, 'equipment_id' => $tag ? $eq[$tag]->id : null,
                'category' => $cat, 'priority' => $prio, 'subject' => $subject.' — démonstration', 'description' => 'Description fictive de l’incident pour la démonstration.',
                'status' => $status, 'technician_id' => $status === 'nouveau' ? null : $admin, 'resolved_at' => in_array($status, ['resolu', 'clos'], true) ? $created->copy()->addHours(6 + $k * 3) : null, 'satisfaction' => $sat,
            ]);
            $ticket->forceFill(['created_at' => $created])->save();
            $ticket->events()->create(['user_id' => $u[$email]->id, 'action' => 'creation']);
            if ($status !== 'nouveau') {
                $ticket->events()->create(['user_id' => $admin, 'action' => 'affecte']);
            }
            if (in_array($status, ['resolu', 'clos'], true)) {
                $ticket->events()->create(['user_id' => $admin, 'action' => 'resolu', 'note' => 'Solution fictive appliquée.']);
            }
        }

        // ---------------------------------------------------------------- 11. Reports generated from the live portfolio
        $builder = new ReportController;
        $projects = Project::query()->with(['agreements.amendments', 'agreements.disbursements', 'ptbas.activities', 'recommendations', 'risks', 'logicalIndicators'])->get();
        $one = $projects->firstWhere('code', 'DEMO-PRJ-01') ?? $projects->first();
        foreach ([
            ['portefeuille', ReportController::TEMPLATES['portefeuille'], now()->format('Y-m'), null, 'soumis', 'Analyse fictive : rythme de décaissement inférieur à la cible sur trois projets d’infrastructures.'],
            ['trimestriel', ReportController::TEMPLATES['trimestriel'], now()->year.'-T'.max(1, now()->quarter - 1), null, 'valide', 'Analyse fictive du trimestre : progression de l’exécution physique, deux recommandations en retard.'],
            ['projet', ReportController::TEMPLATES['projet'].' — '.$one->code, now()->format('Y-m'), $one, 'brouillon', null],
        ] as [$tpl, $title, $period, $project, $status, $analysis]) {
            Report::query()->create([
                'template' => $tpl, 'title' => $title.' — '.$period, 'period' => $period, 'project_id' => $project?->id,
                'payload' => $builder->payload($project ? collect([$project]) : $projects, $period), 'analysis' => $analysis, 'status' => $status,
                'generated_by' => $u['suivi@dgf.demo']->id ?? null, 'validated_by' => $status === 'valide' ? ($u['directeur@dgf.demo']->id ?? null) : null, 'is_demo' => true,
            ]);
        }
    }
}
