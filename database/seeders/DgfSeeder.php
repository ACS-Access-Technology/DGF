<?php

namespace Database\Seeders;

use App\Models\AlertRule;
use App\Models\Correspondence;
use App\Models\Document;
use App\Models\ExchangeRate;
use App\Models\ExpenditureStep;
use App\Models\FinancingAgreement;
use App\Models\Indicator;
use App\Models\LogicalIndicator;
use App\Models\PrecedentCondition;
use App\Models\Programme;
use App\Models\Project;
use App\Models\Ptba;
use App\Models\Recommendation;
use App\Models\ReferentialItem;
use App\Models\User;
use App\Models\WorkflowDefinition;
use App\Services\Ged;
use App\Services\Workflows;
use App\Support\Money;
use App\Support\Totp;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Storage;

class DgfSeeder extends Seeder
{
    public function run(): void
    {
        $password = config('dgf.demo_password');
        $secret = Totp::secret();

        foreach (config('dgf.roles') as $code => $role) {
            // Les rôles vivent dans la configuration. Les affectations portent le périmètre.
        }

        $this->indicators();
        $this->rules();
        $this->steps();
        $this->workflow();

        $refs = [];
        foreach ([
            'ministere' => ['MEF' => 'Ministère fictif de l’Équipement', 'MHH' => 'Ministère fictif de l’Hydraulique'],
            'secteur' => ['ROUTE' => 'Routes (démonstration)', 'EAU' => 'Eau (démonstration)'],
            'ugp' => ['UGP-NORD' => 'UGP fictive Route du Nord', 'UGP-SUD' => 'UGP fictive Eau du Sud'],
            'bailleur' => ['BID' => 'Banque islamique de développement', 'FND' => 'Fonds de développement'],
            'devise' => ['XOF' => 'Franc CFA', 'EUR' => 'Euro', 'USD' => 'Dollar'],
            'type_courrier' => ['NOTE' => 'Note', 'LTR' => 'Lettre'],
            'type_financement' => ['DON' => 'Don', 'PRET' => 'Prêt'],
            'type_document' => ['CONV' => 'Convention'],
            'zone' => ['ABJ' => 'Abidjan (démonstration)'],
        ] as $type => $items) {
            foreach ($items as $code => $label) {
                $refs[$type][$code] = ReferentialItem::query()->create([
                    'type' => $type,
                    'code' => $code,
                    'label' => $label.' — fictif',
                    'valid_from' => '2024-01-01',
                    'is_demo' => true,
                ]);
            }
        }

        ExchangeRate::query()->create(['currency_code' => 'EUR', 'rate' => '655.957000', 'effective_on' => '2026-01-01', 'is_demo' => true]);
        ExchangeRate::query()->create(['currency_code' => 'USD', 'rate' => '600.000000', 'effective_on' => '2026-01-01', 'is_demo' => true]);

        $programme = Programme::query()->create(['code' => 'PROG-00', 'name' => 'Programme fictif de démonstration', 'is_demo' => true]);

        $users = [];
        foreach ([
            'admin' => ['admin@dgf.demo', 'Awa Koné (démonstration)', 'global', null],
            'dg' => ['dg@dgf.demo', 'Jean Kouassi (démonstration)', 'global', null],
            'directeur' => ['directeur@dgf.demo', 'Marie Bamba (démonstration)', 'global', null],
            'directeur_dseppp' => ['directeur.dseppp@dgf.demo', 'Mariam Diabaté (démonstration)', 'global', null],
            'sous_directeur' => ['sous.directeur@dgf.demo', 'Serge Yao (démonstration)', 'project', null],
            'chef_projet' => ['chef.projet@dgf.demo', 'Fatou Diallo (démonstration)', 'project', null],
            'suivi_evaluation' => ['suivi@dgf.demo', 'Ibrahim Touré (démonstration)', 'project', null],
            'superviseur' => ['superviseur@dgf.demo', 'Nadia Coulibaly (démonstration)', 'global', null],
            'archiviste' => ['archiviste@dgf.demo', 'Paul Aka (démonstration)', 'global', null],
            'assistant' => ['assistant@dgf.demo', 'Esther Gnahoré (démonstration)', 'global', null],
            'ugp' => ['ugp@dgf.demo', 'UGP Nord (démonstration)', 'project', null],
            'acteur_depense' => ['depense@dgf.demo', 'Contrôle fictif (démonstration)', 'project', null],
            'dgmp' => ['dgmp@dgf.demo', 'DGMP fictive (démonstration)', 'project', null],
            'ministere' => ['ministere@dgf.demo', 'Ministère fictif (démonstration)', 'sector', null],
            'ptf' => ['ptf@dgf.demo', 'PTF fictif (démonstration)', 'donor', null],
        ] as $role => [$email, $name]) {
            $user = User::query()->create([
                'name' => $name,
                'email' => $email,
                'password' => $password,
                'status' => 'active',
                'is_demo' => true,
                'email_verified_at' => now(),
                'two_factor_secret' => config("dgf.roles.$role.two_factor") ? $secret : null,
                'two_factor_confirmed_at' => config("dgf.roles.$role.two_factor") ? now() : null,
            ]);
            $users[$role] = $user;
        }

        $north = $this->project($users['chef_projet'], $programme, $refs, [
            'code' => 'PRJ-ROUTE-NORD',
            'title' => 'Route fictive du Nord',
            'ministry' => 'MEF',
            'ugp' => 'UGP-NORD',
            'sector' => 'ROUTE',
            'donor' => 'BID',
            'reference' => 'CONV-NORD',
            'amount' => '1000.00',
            'currency' => 'EUR',
            'deadline' => now()->addMonths(4)->toDateString(),
            'closing' => now()->addMonths(10)->toDateString(),
        ]);
        $south = $this->project($users['chef_projet'], $programme, $refs, [
            'code' => 'PRJ-EAU-SUD',
            'title' => 'Hydraulique fictive du Sud',
            'ministry' => 'MHH',
            'ugp' => 'UGP-SUD',
            'sector' => 'EAU',
            'donor' => 'FND',
            'reference' => 'CONV-SUD',
            'amount' => '5000000.00',
            'currency' => 'XOF',
            'deadline' => now()->addYears(2)->toDateString(),
            'closing' => now()->addYears(3)->toDateString(),
        ]);

        foreach (['sous_directeur', 'chef_projet', 'suivi_evaluation', 'ugp', 'acteur_depense', 'dgmp'] as $role) {
            foreach ([$north, $role === 'ugp' || $role === 'acteur_depense' || $role === 'dgmp' ? null : $south] as $project) {
                if (! $project) {
                    continue;
                }
                if (in_array($role, ['ugp', 'acteur_depense', 'dgmp'], true) && $project->id !== $north->id) {
                    continue;
                }
                $users[$role]->assignments()->create([
                    'role_code' => $role,
                    'scope_type' => 'project',
                    'scope_id' => $project->id,
                ]);
            }
        }
        $users['ministere']->assignments()->create([
            'role_code' => 'ministere',
            'scope_type' => 'sector',
            'scope_id' => $refs['secteur']['EAU']->id,
        ]);
        $users['ptf']->assignments()->create([
            'role_code' => 'ptf',
            'scope_type' => 'donor',
            'scope_id' => $refs['bailleur']['BID']->id,
        ]);
        foreach (['admin', 'dg', 'directeur', 'directeur_dseppp', 'superviseur', 'archiviste', 'assistant'] as $role) {
            $users[$role]->assignments()->create(['role_code' => $role, 'scope_type' => 'global']);
        }

        $agreement = $north->agreements()->first();
        $agreement->amendments()->create([
            'kind' => 'avenant',
            'amount_delta' => '200.00',
            'reason' => 'Avenant fictif de démonstration',
            'signed_on' => '2026-02-01',
        ]);
        $rate = '655.957000';
        $agreement->disbursements()->create([
            'kind' => 'disbursement',
            'method' => 'paiement_direct',
            'amount_original' => '400.00',
            'currency_code' => 'EUR',
            'rate' => $rate,
            'rate_date' => '2026-01-01',
            'amount_xof' => Money::convert('400.00', $rate),
            'happened_on' => now()->startOfMonth()->toDateString(),
            'is_demo' => true,
        ]);
        $agreement->disbursements()->create([
            'kind' => 'commitment',
            'method' => 'paiement_direct',
            'amount_original' => '100.00',
            'currency_code' => 'EUR',
            'rate' => $rate,
            'rate_date' => '2026-01-01',
            'amount_xof' => Money::convert('100.00', $rate),
            'happened_on' => now()->startOfMonth()->toDateString(),
            'is_demo' => true,
        ]);

        PrecedentCondition::query()->create([
            'financing_agreement_id' => $agreement->id,
            'kind' => 'condition',
            'title' => 'Condition fictive échue',
            'responsible' => 'UGP fictive',
            'due_on' => now()->subDays(10)->toDateString(),
            'status' => 'ouverte',
        ]);

        $ptba = Ptba::query()->create(['project_id' => $north->id, 'year' => now()->year, 'version' => 1]);
        $ptba->activities()->create([
            'title' => 'Terrassement fictif',
            'forecast_amount' => '500.00',
            'actual_amount' => '200.00',
            'physical_rate' => '40.00',
        ]);
        LogicalIndicator::query()->create(['project_id' => $north->id, 'name' => 'Km fictifs', 'target' => 10, 'actual' => 10]);
        LogicalIndicator::query()->create(['project_id' => $north->id, 'name' => 'Ouvrages fictifs', 'target' => 4, 'actual' => 1]);
        Recommendation::query()->create(['project_id' => $north->id, 'source' => 'PTF fictif', 'label' => 'Recommandation réalisée', 'status' => 'realisee']);
        Recommendation::query()->create(['project_id' => $north->id, 'source' => 'PTF fictif', 'label' => 'Recommandation ouverte', 'status' => 'non_demarree']);

        Ged::scaffold($north);
        $path = 'ged/'.Ged::folder($north, 'Documents_projets').'/note-demo.txt';
        Storage::disk('local')->put($path, 'Document fictif de démonstration.');
        $document = Document::query()->create([
            'project_id' => $north->id,
            'category' => 'Documents_projets',
            'title' => 'Note fictive de démonstration',
            'folder' => Ged::folder($north, 'Documents_projets'),
            'scan_status' => 'controle_simule',
            'is_demo' => true,
        ]);
        $document->versions()->create([
            'version_label' => 'V1',
            'original_name' => 'note-demo.txt',
            'stored_name' => 'note-demo.txt',
            'path' => $path,
            'mime' => 'text/plain',
            'size' => 40,
            'hash' => hash('sha256', 'Document fictif de démonstration.'),
            'uploaded_by' => $users['archiviste']->id,
        ]);

        $mail = Correspondence::query()->create([
            'direction' => 'entrant',
            'number' => 'COU-E-'.now()->year.'-00001',
            'subject' => 'Courrier fictif entrant',
            'sender' => 'UGP fictive',
            'project_id' => $north->id,
            'priority' => 'normale',
            'confidentiality' => 'standard',
            'body' => 'Texte fictif.',
            'acknowledged_at' => now(),
            'is_demo' => true,
        ]);
        $outgoing = Correspondence::query()->create([
            'direction' => 'sortant',
            'number' => 'COU-S-'.now()->year.'-00001',
            'subject' => 'Courrier fictif sortant',
            'project_id' => $north->id,
            'priority' => 'normale',
            'confidentiality' => 'standard',
            'body' => 'Projet de réponse fictif.',
            'is_demo' => true,
        ]);
        Workflows::start($outgoing);

        $north->risks()->create(['nature' => 'Retard fictif', 'severity' => 'haute', 'suspension_risk' => true]);
    }

    private function project(User $owner, Programme $programme, array $refs, array $data): Project
    {
        $project = Project::query()->create([
            'code' => $data['code'],
            'title' => $data['title'].' — fictif',
            'description' => 'Projet de démonstration, sans lien avec un projet réel.',
            'programme_id' => $programme->id,
            'ministry_id' => $refs['ministere'][$data['ministry']]->id,
            'ugp_id' => $refs['ugp'][$data['ugp']]->id,
            'sector_id' => $refs['secteur'][$data['sector']]->id,
            'responsible_user_id' => $owner->id,
            'status' => 'en_execution',
            'starts_on' => '2026-01-15',
            'ends_on' => '2028-12-31',
            'is_demo' => true,
        ]);
        FinancingAgreement::query()->create([
            'project_id' => $project->id,
            'donor_id' => $refs['bailleur'][$data['donor']]->id,
            'reference' => $data['reference'],
            'financing_type' => 'don',
            'currency_code' => $data['currency'],
            'amount_original' => $data['amount'],
            'signed_on' => '2024-01-01',
            'effective_on' => '2024-04-10',
            'disbursement_deadline' => $data['deadline'],
            'closing_on' => $data['closing'],
            'is_demo' => true,
        ]);

        return $project;
    }

    private function indicators(): void
    {
        $rows = [
            ['IND-01', 'Taux de décaissement périodique', 'Financier', '(Montant décaissé sur la période / montant prévu) × 100', '%', true],
            ['IND-02', 'Taux d’engagement périodique', 'Financier', '(Montant engagé sur la période / montant à décaisser) × 100', '%', true],
            ['IND-03', 'Taux de décaissement cumulé', 'Financier', '(Montant total décaissé / montant du financement) × 100', '%', true],
            ['IND-04', 'Montant total décaissé', 'Financier', 'Somme des montants décaissés', 'devise', true],
            ['IND-05', 'Montant restant à décaisser', 'Financier', 'Montant du financement – montant décaissé', 'devise', true],
            ['IND-06', 'Taux d’exécution physique du PTBA', 'Opérationnel', 'Moyenne pondérée des taux d’exécution des activités', '%', false],
            ['IND-07', 'Mise en œuvre des recommandations des PTF', 'Opérationnel', '(Recommandations mises en œuvre / formulées) × 100', '%', true],
            ['IND-08', 'Réalisation des indicateurs du cadre logique', 'Opérationnel', 'Indicateurs réalisés / ensemble des indicateurs', '%', true],
            ['IND-09', 'Délai de mise en vigueur', 'Opérationnel', 'Date de mise en vigueur – date de signature', 'jours', true],
            ['IND-10', 'Durée du projet', 'Opérationnel', '(Date − date de mise en vigueur) / (date limite de décaissement − date de mise en vigueur) × 100', '%', true],
        ];
        foreach ($rows as [$code, $label, $dimension, $formula, $unit, $calculable]) {
            Indicator::query()->create([
                'code' => $code,
                'label' => $label,
                'dimension' => $dimension,
                'definition' => $label,
                'formula' => $formula,
                'unit' => $unit,
                'source' => 'Plateforme',
                'calculable' => $calculable,
                'alert_threshold' => $code === 'IND-03' ? 25 : null,
            ]);
        }
    }

    private function rules(): void
    {
        AlertRule::query()->create(['code' => 'decaissement_6_mois', 'label' => 'Anticipation de la date limite de décaissement', 'lead_days' => 180, 'channel' => 'plateforme']);
        AlertRule::query()->create(['code' => 'suspension', 'label' => 'Seuil de risque de suspension', 'lead_days' => 0, 'threshold' => 25, 'channel' => 'plateforme']);
    }

    private function steps(): void
    {
        foreach ([
            'Étape fictive 1 — non issue du CDC',
            'Étape fictive 2 — non issue du CDC',
            'Étape fictive 3 — non issue du CDC',
        ] as $position => $name) {
            ExpenditureStep::query()->create([
                'position' => $position + 1,
                'name' => $name,
                'target_days' => 5,
                'is_demo' => true,
            ]);
        }
    }

    private function workflow(): void
    {
        $definition = WorkflowDefinition::query()->create([
            'code' => 'courrier_sortant',
            'name' => 'Visa du courrier sortant',
            'module' => 'courriers',
        ]);
        $definition->steps()->create(['position' => 1, 'role_code' => 'sous_directeur', 'target_days' => 3]);
        $definition->steps()->create(['position' => 2, 'role_code' => 'directeur', 'target_days' => 3]);
    }
}
