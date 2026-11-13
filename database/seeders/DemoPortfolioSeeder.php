<?php

namespace Database\Seeders;

use App\Models\ClosureCheck;
use App\Models\Correspondence;
use App\Models\Document;
use App\Models\ExchangeRate;
use App\Models\FinancingAgreement;
use App\Models\LogicalIndicator;
use App\Models\PrecedentCondition;
use App\Models\Programme;
use App\Models\Project;
use App\Models\Ptba;
use App\Models\Recommendation;
use App\Models\ReferentialItem;
use App\Models\User;
use App\Services\Alerts;
use App\Services\Ged;
use App\Services\Rates;
use App\Support\Money;
use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Storage;

/**
 * Portefeuille de démonstration à l'échelle (montants, devises, régions, statuts variés).
 * Additif et idempotent : s'exécute après DgfSeeder, sans réinitialiser la base.
 * Toutes les entités sont fictives et marquées is_demo ; seules les régions sont réelles.
 */
class DemoPortfolioSeeder extends Seeder
{
    private array $refs = [];

    public function run(): void
    {
        if (Project::query()->where('code', 'DEMO-PRJ-01')->exists()) {
            return;
        }
        $users = User::query()->where('is_demo', true)->get()->keyBy('email');
        abort_unless($users->has('chef.projet@dgf.demo'), 500, 'Exécuter DgfSeeder avant DemoPortfolioSeeder.');

        $this->referentials();
        $this->rates();

        $programmes = [
            'INFRA' => Programme::query()->firstOrCreate(['code' => 'PROG-DEMO-INFRA'], ['name' => 'Programme fictif d’infrastructures de désenclavement', 'is_demo' => true]),
            'SOCIAL' => Programme::query()->firstOrCreate(['code' => 'PROG-DEMO-SOCIAL'], ['name' => 'Programme fictif de services sociaux de base', 'is_demo' => true]),
            'PROD' => Programme::query()->firstOrCreate(['code' => 'PROG-DEMO-PROD'], ['name' => 'Programme fictif de transformation productive', 'is_demo' => true]),
        ];

        $chef = $users['chef.projet@dgf.demo'];
        $created = [];
        foreach ($this->portfolio() as $i => $row) {
            $created[$row['code']] = $this->project($row, $programmes[$row['prog']], $chef, $users['archiviste@dgf.demo']);
        }

        // Périmètres : le chef de projet suit un portefeuille, la sous-direction et le S&E un périmètre plus large.
        $scope = [
            'chef.projet@dgf.demo' => ['chef_projet', ['DEMO-PRJ-01', 'DEMO-PRJ-02', 'DEMO-PRJ-04', 'DEMO-PRJ-07', 'DEMO-PRJ-09', 'DEMO-PRJ-12']],
            'sous.directeur@dgf.demo' => ['sous_directeur', ['DEMO-PRJ-01', 'DEMO-PRJ-02', 'DEMO-PRJ-03', 'DEMO-PRJ-04', 'DEMO-PRJ-07', 'DEMO-PRJ-09', 'DEMO-PRJ-10', 'DEMO-PRJ-12', 'DEMO-PRJ-14']],
            'suivi@dgf.demo' => ['suivi_evaluation', ['DEMO-PRJ-01', 'DEMO-PRJ-03', 'DEMO-PRJ-05', 'DEMO-PRJ-06', 'DEMO-PRJ-08', 'DEMO-PRJ-11', 'DEMO-PRJ-13', 'DEMO-PRJ-14']],
        ];
        foreach ($scope as $email => [$role, $codes]) {
            foreach ($codes as $code) {
                $users[$email]->assignments()->firstOrCreate(['role_code' => $role, 'scope_type' => 'project', 'scope_id' => $created[$code]->id]);
            }
        }

        $this->correspondence($created, $users);
        Alerts::refresh();
    }

    private function referentials(): void
    {
        foreach ([
            'ministere' => [
                'MSA-DEMO' => 'Ministère fictif de la Santé',
                'MEN-DEMO' => 'Ministère fictif de l’Éducation',
                'MAG-DEMO' => 'Ministère fictif de l’Agriculture',
                'MEN2-DEMO' => 'Ministère fictif de l’Énergie',
                'MNU-DEMO' => 'Ministère fictif du Numérique',
            ],
            'secteur' => [
                'SANTE' => 'Santé (démonstration)',
                'EDUC' => 'Éducation (démonstration)',
                'AGRI' => 'Agriculture (démonstration)',
                'ENERGIE' => 'Énergie (démonstration)',
                'NUM' => 'Numérique (démonstration)',
            ],
            'ugp' => [
                'UGP-PISTES' => 'UGP fictive Pistes rurales',
                'UGP-SANTE' => 'UGP fictive Santé de proximité',
                'UGP-ECOLES' => 'UGP fictive Écoles',
                'UGP-AGRI' => 'UGP fictive Chaînes de valeur',
                'UGP-ENER' => 'UGP fictive Électrification',
                'UGP-NUM' => 'UGP fictive Services numériques',
            ],
            'bailleur' => [
                'BAD-FICT' => 'Banque Atlantique de Développement',
                'FIDS-FICT' => 'Fonds International de Développement Solidaire',
                'AFC-FICT' => 'Agence Franco-Continentale de Coopération',
                'BCI-FICT' => 'Banque de Coopération Internationale',
                'FSR-FICT' => 'Fonds Spécial Régional',
                'ETAT-CP' => 'Contrepartie de l’État',
            ],
            'devise' => ['UC' => 'Unité de compte', 'DTS' => 'Droit de tirage spécial', 'JPY' => 'Yen'],
            'type_financement' => ['COFI' => 'Co-financement', 'CONTREP' => 'Contrepartie'],
        ] as $type => $items) {
            foreach ($items as $code => $label) {
                $this->refs[$type][$code] = ReferentialItem::query()->firstOrCreate(
                    ['type' => $type, 'code' => $code],
                    ['label' => $label.' — fictif', 'valid_from' => '2020-01-01', 'is_demo' => true],
                );
            }
        }
        foreach (['MEF-DEMO', 'MHH-DEMO'] as $code) {
            $this->refs['ministere'][$code] = ReferentialItem::query()->where('type', 'ministere')->where('code', $code)->firstOrFail();
        }
        foreach (['ROUTE', 'EAU'] as $code) {
            $this->refs['secteur'][$code] = ReferentialItem::query()->where('type', 'secteur')->where('code', $code)->firstOrFail();
        }
        foreach (['BID-DEMO', 'FND-DEMO'] as $code) {
            $this->refs['bailleur'][$code] = ReferentialItem::query()->where('type', 'bailleur')->where('code', $code)->firstOrFail();
        }

        // Géographie réelle (chefs-lieux de région, WGS 84 approché) — prépare le module 10.
        foreach ([
            'ABJ' => ['Abidjan', 5.35, -4.01], 'PORO' => ['Poro', 9.46, -5.63], 'GBEKE' => ['Gbêkê', 7.69, -5.03],
            'SANPEDRO' => ['San-Pédro', 4.75, -6.64], 'HSASS' => ['Haut-Sassandra', 6.88, -6.45], 'TONKPI' => ['Tonkpi', 7.41, -7.55],
            'INDENIE' => ['Indénié-Djuablin', 6.73, -3.49], 'BOUNKANI' => ['Bounkani', 9.27, -3.00], 'GONTOUGO' => ['Gontougo', 8.04, -2.80],
            'NAWA' => ['Nawa', 5.79, -6.61],
        ] as $code => [$label, $lat, $lng]) {
            $item = ReferentialItem::query()->firstOrNew(['type' => 'zone', 'code' => $code]);
            $item->fill(['label' => $label, 'valid_from' => $item->valid_from ?? '2020-01-01', 'meta' => ['niveau' => 'région', 'lat' => $lat, 'lng' => $lng]]);
            $item->is_demo = $item->exists ? $item->is_demo : false;
            $item->save();
            $this->refs['zone'][$code] = $item;
        }
    }

    private function rates(): void
    {
        // Taux de démonstration datés (sauf EUR, parité fixe). Ne pas utiliser comme référence officielle.
        foreach ([
            ['EUR', '655.957000', '2023-01-01'], ['USD', '615.000000', '2023-01-01'], ['USD', '608.000000', '2025-01-01'],
            ['UC', '815.000000', '2023-01-01'], ['UC', '808.000000', '2025-01-01'], ['DTS', '805.000000', '2023-01-01'],
            ['DTS', '799.000000', '2025-01-01'], ['JPY', '4.250000', '2023-01-01'], ['JPY', '3.980000', '2025-01-01'],
        ] as [$currency, $rate, $date]) {
            ExchangeRate::query()->firstOrCreate(['currency_code' => $currency, 'effective_on' => $date], ['rate' => $rate, 'is_demo' => true]);
        }
    }

    /** Montants en devise d'origine, dates relatives à aujourd'hui pour que les alertes restent parlantes. */
    private function portfolio(): array
    {
        return [
            ['code' => 'DEMO-PRJ-01', 'title' => 'Désenclavement des pistes rurales du Nord', 'prog' => 'INFRA', 'min' => 'MEF-DEMO', 'sec' => 'ROUTE', 'ugp' => 'UGP-PISTES', 'zones' => ['PORO', 'BOUNKANI'], 'status' => 'en_execution', 'priority' => 'haute',
                'fin' => [['BAD-FICT', 'UC', '62000000', -54, -48, 5, 18, 0.58], ['ETAT-CP', 'XOF', '7500000000', -54, -48, 5, 18, 0.41]], 'phys' => [72, 60, 45, 30]],
            ['code' => 'DEMO-PRJ-02', 'title' => 'Renforcement des centres de santé de proximité', 'prog' => 'SOCIAL', 'min' => 'MSA-DEMO', 'sec' => 'SANTE', 'ugp' => 'UGP-SANTE', 'zones' => ['GBEKE', 'HSASS'], 'status' => 'en_execution', 'priority' => 'haute',
                'fin' => [['FIDS-FICT', 'USD', '45000000', -40, -33, 26, 36, 0.37]], 'phys' => [55, 40, 35]],
            ['code' => 'DEMO-PRJ-03', 'title' => 'Construction de collèges de proximité', 'prog' => 'SOCIAL', 'min' => 'MEN-DEMO', 'sec' => 'EDUC', 'ugp' => 'UGP-ECOLES', 'zones' => ['TONKPI', 'NAWA', 'HSASS'], 'status' => 'proroge', 'priority' => 'normale',
                'fin' => [['AFC-FICT', 'EUR', '38000000', -78, -70, 10, 20, 0.81]], 'phys' => [90, 85, 70], 'amend' => ['prorogation', '0', 'Prorogation de 12 mois accordée — démonstration']],
            ['code' => 'DEMO-PRJ-04', 'title' => 'Électrification rurale par mini-réseaux solaires', 'prog' => 'INFRA', 'min' => 'MEN2-DEMO', 'sec' => 'ENERGIE', 'ugp' => 'UGP-ENER', 'zones' => ['GONTOUGO', 'BOUNKANI', 'INDENIE'], 'status' => 'en_execution', 'priority' => 'haute',
                'fin' => [['BCI-FICT', 'JPY', '9800000000', -30, -24, 30, 42, 0.12]], 'phys' => [25, 15, 10, 5], 'suspension' => true],
            ['code' => 'DEMO-PRJ-05', 'title' => 'Appui aux chaînes de valeur cacao et anacarde', 'prog' => 'PROD', 'min' => 'MAG-DEMO', 'sec' => 'AGRI', 'ugp' => 'UGP-AGRI', 'zones' => ['NAWA', 'SANPEDRO', 'PORO'], 'status' => 'en_execution', 'priority' => 'normale',
                'fin' => [['FSR-FICT', 'DTS', '28000000', -44, -38, 22, 32, 0.49], ['FIDS-FICT', 'USD', '12000000', -40, -36, 24, 32, 0.30]], 'phys' => [60, 50, 48]],
            ['code' => 'DEMO-PRJ-06', 'title' => 'Adduction d’eau potable des chefs-lieux de région', 'prog' => 'SOCIAL', 'min' => 'MHH-DEMO', 'sec' => 'EAU', 'ugp' => 'UGP-SUD', 'zones' => ['SANPEDRO', 'INDENIE'], 'status' => 'en_execution', 'priority' => 'haute',
                'fin' => [['BAD-FICT', 'UC', '41000000', -60, -51, 3, 14, 0.66]], 'phys' => [80, 70, 64]],
            ['code' => 'DEMO-PRJ-07', 'title' => 'Plateforme nationale de services publics numériques', 'prog' => 'PROD', 'min' => 'MNU-DEMO', 'sec' => 'NUM', 'ugp' => 'UGP-NUM', 'zones' => ['ABJ'], 'status' => 'en_vigueur', 'priority' => 'normale',
                'fin' => [['AFC-FICT', 'EUR', '24000000', -9, -2, 52, 64, 0.0]], 'phys' => [5, 0], 'conditions' => true],
            ['code' => 'DEMO-PRJ-08', 'title' => 'Réhabilitation du corridor routier Centre-Ouest', 'prog' => 'INFRA', 'min' => 'MEF-DEMO', 'sec' => 'ROUTE', 'ugp' => 'UGP-NORD', 'zones' => ['HSASS', 'GBEKE'], 'status' => 'suspendu', 'priority' => 'haute',
                'fin' => [['BID-DEMO', 'EUR', '55000000', -66, -55, 8, 20, 0.21]], 'phys' => [30, 18, 12], 'suspension' => true],
            ['code' => 'DEMO-PRJ-09', 'title' => 'Hôpitaux régionaux de référence', 'prog' => 'SOCIAL', 'min' => 'MSA-DEMO', 'sec' => 'SANTE', 'ugp' => 'UGP-SANTE', 'zones' => ['TONKPI', 'GONTOUGO'], 'status' => 'signe', 'priority' => 'haute',
                'fin' => [['FND-DEMO', 'USD', '70000000', -4, null, 60, 72, 0.0]], 'phys' => [], 'conditions' => true],
            ['code' => 'DEMO-PRJ-10', 'title' => 'Irrigation des bas-fonds rizicoles', 'prog' => 'PROD', 'min' => 'MAG-DEMO', 'sec' => 'AGRI', 'ugp' => 'UGP-AGRI', 'zones' => ['PORO', 'GBEKE'], 'status' => 'en_cloture', 'priority' => 'normale',
                'fin' => [['FSR-FICT', 'DTS', '19000000', -84, -77, -1, 8, 0.94]], 'phys' => [100, 95, 92], 'closure' => 2],
            ['code' => 'DEMO-PRJ-11', 'title' => 'Programme d’alphabétisation fonctionnelle', 'prog' => 'SOCIAL', 'min' => 'MEN-DEMO', 'sec' => 'EDUC', 'ugp' => 'UGP-ECOLES', 'zones' => ['BOUNKANI', 'PORO'], 'status' => 'cloture', 'priority' => 'normale',
                'fin' => [['AFC-FICT', 'EUR', '9500000', -96, -90, -14, -8, 1.0]], 'phys' => [100, 100], 'closure' => 3],
            ['code' => 'DEMO-PRJ-12', 'title' => 'Centrales solaires connectées au réseau', 'prog' => 'INFRA', 'min' => 'MEN2-DEMO', 'sec' => 'ENERGIE', 'ugp' => 'UGP-ENER', 'zones' => ['PORO'], 'status' => 'en_maturation', 'priority' => 'haute',
                'fin' => [['BCI-FICT', 'JPY', '14000000000', null, null, null, null, 0.0]], 'phys' => []],
            ['code' => 'DEMO-PRJ-13', 'title' => 'Assainissement des quartiers précaires d’Abidjan', 'prog' => 'SOCIAL', 'min' => 'MHH-DEMO', 'sec' => 'EAU', 'ugp' => 'UGP-SUD', 'zones' => ['ABJ'], 'status' => 'en_vigueur', 'priority' => 'normale',
                'fin' => [['BAD-FICT', 'UC', '33000000', -14, -5, 48, 60, 0.03]], 'phys' => [8, 4], 'conditions' => true],
            ['code' => 'DEMO-PRJ-14', 'title' => 'Ponts et ouvrages de franchissement de l’Ouest', 'prog' => 'INFRA', 'min' => 'MEF-DEMO', 'sec' => 'ROUTE', 'ugp' => 'UGP-PISTES', 'zones' => ['TONKPI', 'NAWA'], 'status' => 'en_execution', 'priority' => 'normale',
                'fin' => [['BID-DEMO', 'EUR', '29000000', -36, -30, 4, 16, 0.52]], 'phys' => [65, 58, 52]],
            ['code' => 'DEMO-PRJ-15', 'title' => 'Formation professionnelle aux métiers agricoles', 'prog' => 'PROD', 'min' => 'MAG-DEMO', 'sec' => 'AGRI', 'ugp' => 'UGP-AGRI', 'zones' => ['GBEKE', 'INDENIE'], 'status' => 'en_maturation', 'priority' => 'normale',
                'fin' => [['FIDS-FICT', 'USD', '15000000', null, null, null, null, 0.0]], 'phys' => []],
            ['code' => 'DEMO-PRJ-16', 'title' => 'Couverture numérique des zones blanches', 'prog' => 'PROD', 'min' => 'MNU-DEMO', 'sec' => 'NUM', 'ugp' => 'UGP-NUM', 'zones' => ['BOUNKANI', 'GONTOUGO', 'TONKPI'], 'status' => 'en_execution', 'priority' => 'normale',
                'fin' => [['FND-DEMO', 'USD', '36000000', -26, -20, 34, 44, 0.33]], 'phys' => [45, 38, 30]],
        ];
    }

    /** fin rows: [donor, currency, amount, signed(+months), effective(+months), deadline(+months), closing(+months), disbursed share] */
    private function project(array $row, Programme $programme, User $chef, User $archivist): Project
    {
        $at = fn (?int $months) => $months === null ? null : now()->startOfMonth()->addMonths($months)->addDays(9);
        $first = $row['fin'][0];
        $project = Project::query()->create([
            'code' => $row['code'],
            'title' => $row['title'].' — démonstration',
            'description' => 'Projet fictif de démonstration. Montants, bailleurs et ministères sont inventés.',
            'objectives' => 'Objectifs fictifs servant à illustrer le suivi physique et financier.',
            'programme_id' => $programme->id,
            'ministry_id' => $this->refs['ministere'][$row['min']]->id,
            'ugp_id' => ReferentialItem::query()->where('type', 'ugp')->where('code', $row['ugp'])->value('id'),
            'sector_id' => $this->refs['secteur'][$row['sec']]->id,
            'zone_ids' => array_map(fn ($code) => $this->refs['zone'][$code]->id, $row['zones']),
            'starts_on' => $at($first[4] ?? $first[3]),
            'ends_on' => $at($first[6]),
            'responsible_user_id' => $chef->id,
            'status' => $row['status'],
            'priority' => $row['priority'],
            'is_demo' => true,
        ]);

        $costXof = '0';
        foreach ($row['fin'] as $k => [$donor, $currency, $amount, $signed, $effective, $deadline, $closing, $share]) {
            $agreement = FinancingAgreement::query()->create([
                'project_id' => $project->id,
                'donor_id' => $this->refs['bailleur'][$donor]->id,
                'reference' => sprintf('CONV-%s-%d', substr($row['code'], 5), $k + 1),
                'financing_type' => $donor === 'ETAT-CP' ? 'contrepartie' : ($k === 0 ? 'pret' : 'cofinancement'),
                'currency_code' => $currency,
                'amount_original' => $amount,
                'signed_on' => $at($signed),
                'effective_on' => $at($effective),
                'disbursement_deadline' => $at($deadline),
                'closing_on' => $at($closing),
                'financial_conditions' => 'Conditions fictives de démonstration.',
                'is_counterpart' => $donor === 'ETAT-CP',
                'is_demo' => true,
            ]);
            $costXof = Money::add($costXof, Money::convert($amount, Rates::at($currency, now()->toDateString())['rate']));
            if (! empty($row['amend']) && $k === 0) {
                [$kind, $delta, $reason] = $row['amend'];
                $agreement->amendments()->create(['kind' => $kind, 'amount_delta' => $delta, 'new_deadline' => $at($deadline + 12), 'reason' => $reason, 'signed_on' => $at($deadline - 2)]);
                $agreement->update(['disbursement_deadline' => $at($deadline + 12)]);
            }
            $this->movements($agreement, $share, $effective);
            if (! empty($row['conditions']) && $k === 0) {
                foreach ([['Ratification de l’accord de prêt', 'satisfaite', -3], ['Avis juridique de la Cour suprême', 'ouverte', -1], ['Ouverture du compte désigné', 'ouverte', 2]] as [$title, $status, $due]) {
                    PrecedentCondition::query()->create(['financing_agreement_id' => $agreement->id, 'title' => $title.' — démonstration', 'responsible' => 'UGP / DSEPPP', 'due_on' => now()->addMonths($due)->toDateString(), 'status' => $status]);
                }
            }
        }
        $project->update(['total_cost_xof' => $costXof]);

        if ($row['phys']) {
            $ptba = Ptba::query()->create(['project_id' => $project->id, 'year' => now()->year, 'version' => 1, 'status' => 'valide']);
            $labels = ['Travaux principaux', 'Équipements et fournitures', 'Renforcement des capacités', 'Études et contrôle'];
            $budget = (float) $costXof * 0.18;
            foreach ($row['phys'] as $i => $rate) {
                $forecast = round($budget / count($row['phys']), 2);
                $ptba->activities()->create([
                    'title' => $labels[$i].' — démonstration',
                    'responsible' => 'UGP',
                    'due_on' => now()->endOfYear()->toDateString(),
                    'forecast_amount' => $forecast,
                    'actual_amount' => round($forecast * $rate / 100 * 0.92, 2),
                    'physical_rate' => $rate,
                ]);
            }
            foreach ([['Kilomètres ou ouvrages livrés', 120, 0.6], ['Bénéficiaires directs (milliers)', 85, 0.75], ['Agents formés', 400, 1.05]] as [$name, $target, $ratio]) {
                $progress = max(0, min(1.1, $ratio * (array_sum($row['phys']) / max(count($row['phys']), 1)) / 60));
                LogicalIndicator::query()->create(['project_id' => $project->id, 'name' => $name, 'baseline' => '0', 'target' => $target, 'actual' => round($target * $progress, 2)]);
            }
            foreach ([['Mission de supervision PTF', 'Accélérer la passation des marchés de travaux', 'realisee'], ['Revue à mi-parcours', 'Mettre à jour le plan de passation', 'en_cours'], ['Audit annuel', 'Régulariser les pièces justificatives', 'non_demarree']] as $j => [$source, $label, $status]) {
                Recommendation::query()->create(['project_id' => $project->id, 'source' => $source, 'label' => $label.' — démonstration', 'responsible' => 'UGP', 'due_on' => now()->addMonths($j * 2 - 1)->toDateString(), 'status' => $status]);
            }
        }
        if (! empty($row['suspension'])) {
            $project->risks()->create(['nature' => 'Faible rythme de décaissement — démonstration', 'severity' => 'haute', 'responsible' => 'Chef de projet', 'action' => 'Plan d’accélération à présenter au PTF', 'due_on' => now()->addMonth()->toDateString(), 'suspension_risk' => true]);
        }
        if (in_array($row['status'], ['en_execution', 'proroge'], true) && $row['code'] !== 'DEMO-PRJ-06') {
            $project->risks()->create(['nature' => 'Retard de mobilisation de la contrepartie — démonstration', 'severity' => 'moyenne', 'responsible' => 'UGP', 'action' => 'Relance de la DGBF', 'due_on' => now()->addMonths(2)->toDateString()]);
        }

        Ged::scaffold($project);
        if (! empty($row['closure'])) {
            foreach (array_slice(['operationnel', 'financier', 'administratif'], 0, $row['closure']) as $component) {
                ClosureCheck::query()->updateOrCreate(['project_id' => $project->id, 'component' => $component], ['validated_at' => now()->subMonths(2), 'validated_by' => $chef->id]);
            }
            if ($row['closure'] === 3) {
                $project->update(['completion_document_id' => $this->document($project, $archivist, 'Rapport d’achèvement — démonstration')->id, 'lessons' => 'Leçons fictives : anticiper la mobilisation de la contrepartie.']);
            }
        }
        $this->document($project, $archivist, 'Accord de financement — démonstration', 'Documents_financiers');

        return $project;
    }

    private function movements(FinancingAgreement $agreement, float $share, ?int $effective): void
    {
        if ($share <= 0 || $effective === null) {
            return;
        }
        $months = max(1, min(18, -$effective));
        $total = (float) $agreement->amount_original * $share;
        $weights = array_map(fn ($i) => 1 + ($i % 3) * 0.5, range(1, $months));
        $sum = array_sum($weights);
        foreach ($weights as $i => $weight) {
            $date = now()->startOfMonth()->subMonths($months - $i - 1)->addDays(14)->min(now());
            $amount = number_format($total * $weight / $sum, 2, '.', '');
            $rate = Rates::at($agreement->currency_code, $date->toDateString());
            foreach (['commitment' => 1.12, 'disbursement' => 1.0] as $kind => $factor) {
                $value = number_format((float) $amount * $factor, 2, '.', '');
                $agreement->disbursements()->create([
                    'kind' => $kind,
                    'method' => ['paiement_direct', 'avance', 'remboursement'][$i % 3],
                    'amount_original' => $value,
                    'currency_code' => $agreement->currency_code,
                    'rate' => $rate['rate'],
                    'rate_date' => $rate['date'],
                    'amount_xof' => Money::convert($value, $rate['rate']),
                    'happened_on' => $date->toDateString(),
                    'is_demo' => true,
                ]);
            }
        }
    }

    private function document(Project $project, User $user, string $title, string $category = 'Documents_projets'): Document
    {
        $folder = Ged::folder($project, $category);
        $content = $title.' — contenu fictif de démonstration.';
        $name = str($title)->slug().'.txt';
        Storage::disk('local')->put("ged/$folder/$name", $content);
        // VF = final version: validated, so it cannot be deleted for good (GED-15).
        $document = Document::query()->create(['project_id' => $project->id, 'category' => $category, 'title' => $title, 'folder' => $folder, 'scan_status' => 'controle_simule', 'retention_years' => 10, 'keywords' => 'démonstration', 'validated_at' => now(), 'is_demo' => true]);
        $document->versions()->create(['version_label' => 'VF', 'original_name' => $name, 'stored_name' => $name, 'path' => "ged/$folder/$name", 'mime' => 'text/plain', 'size' => strlen($content), 'hash' => hash('sha256', $content), 'uploaded_by' => $user->id]);

        return $document;
    }

    private function correspondence(array $projects, $users): void
    {
        $year = now()->year;
        $next = Correspondence::withTrashed()->where('number', 'like', "COU-E-$year-%")->count();
        foreach ([
            ['DEMO-PRJ-04', 'Demande d’ANO sur le dossier d’appel d’offres des mini-réseaux', 'UGP fictive Électrification', 'haute', -9],
            ['DEMO-PRJ-08', 'Notification de suspension temporaire des décaissements', 'Banque fictive de démonstration', 'haute', -4],
            ['DEMO-PRJ-02', 'Transmission du rapport trimestriel d’avancement', 'UGP fictive Santé de proximité', 'normale', 3],
            ['DEMO-PRJ-03', 'Accord de prorogation de la date limite de décaissement', 'Agence fictive de coopération', 'normale', 6],
            ['DEMO-PRJ-10', 'Rapport d’achèvement provisoire pour observations', 'UGP fictive Chaînes de valeur', 'normale', 2],
        ] as [$code, $subject, $sender, $priority, $due]) {
            $mail = Correspondence::query()->create([
                'direction' => 'entrant',
                'number' => sprintf('COU-E-%d-%05d', $year, ++$next),
                'subject' => $subject.' — démonstration',
                'sender' => $sender.' — fictif',
                'project_id' => $projects[$code]->id,
                'priority' => $priority,
                'confidentiality' => 'standard',
                'body' => 'Courrier fictif de démonstration.',
                'acknowledged_at' => now()->subDays(12),
                'status' => 'impute',
                'is_demo' => true,
            ]);
            $mail->assignments()->create(['user_id' => $users['chef.projet@dgf.demo']->id, 'instruction' => 'Analyser et proposer une réponse.', 'due_on' => now()->addDays($due)->toDateString(), 'active' => true]);
        }
    }
}
