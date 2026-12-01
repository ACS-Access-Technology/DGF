<?php

namespace Database\Seeders;

use App\Models\Project;
use App\Models\User;
use App\Services\Alerts;
use App\Services\ProjectRules;
use Illuminate\Database\Seeder;

/**
 * Preparation and start-up cases (request of 26/11/2026), idempotent:
 * - PRJ-12 in maturation: APD done, DAO missing, EIES pending at the ANDE, an APS study over 3 years old (alert A14);
 * - PRJ-09 signed, not yet in force: 3 of the 6 precedent conditions met, the entry-into-force one late and blocking;
 * - a single external profile, the UGP of PRJ-01; owners stay named (function + name) in the text, and the UGP
 *   profile receives the reminders of its project. The technical provider role stays available, without a demo account.
 */
class DemoStartSeeder extends Seeder
{
    /** email => [name, function, role, project codes]: the single external profile kept (owner request of 26/11/2026, DT-27). */
    public const PEOPLE = [
        'ugp@dgf.demo' => ['Ibrahim Touré', 'Coordonnateur d’UGP – PRJ-01', 'ugp', ['PRJ-01']],
    ];

    /** email => name: the persons of the static mock-up's six profiles (owner request of 01/12/2026); suivi renamed to avoid a duplicate. */
    public const NAMES = [
        'chef.projet@dgf.demo' => 'Awa Koné',
        'depense@dgf.demo' => 'Mamadou Sylla',
        'directeur@dgf.demo' => 'Mariam Diabaté',
        'dg@dgf.demo' => 'Henri Kacou',
        'admin@dgf.demo' => 'Clarisse Yobouet',
        'suivi@dgf.demo' => 'Koffi Assi',
    ];

    /** Former UGP accounts (per person, then per unit): deactivated and detached, kept for the audit trail. */
    private const RETIRED = ['ugp.pistes@dgf.demo', 'ugp.sante.coord@dgf.demo', 'ugp.sante@dgf.demo', 'ugp.ecoles@dgf.demo', 'ugp.eau@dgf.demo', 'ugp.agri@dgf.demo', 'ugp.energie@dgf.demo', 'prestataire@dgf.demo'];

    /** Named owners of recommendations and PTBA activities, per project, in turn: « function – unit (name) ». */
    public const OWNERS = [
        'PRJ-01' => ['Coordonnateur – UGP Pistes rurales (Ibrahim Touré)', 'Responsable passation des marchés – UGP Pistes rurales (Aminata Diabaté)'],
        'PRJ-02' => ['Responsable passation des marchés – UGP Santé de proximité (Awa Traoré)', 'Coordonnateur – UGP Santé de proximité (Hervé Kouamé)'],
        'PRJ-09' => ['Coordonnateur – UGP Santé de proximité (Hervé Kouamé)', 'Responsable passation des marchés – UGP Santé de proximité (Awa Traoré)'],
        'PRJ-03' => ['Responsable suivi-évaluation – UGP Écoles (Moussa Bakayoko)', 'Coordonnateur – UGP Écoles (Bintou Camara)'],
        'PRJ-06' => ['Responsable administratif et financier – UGP Eau du Sud (Clarisse Kouadio)', 'Coordonnateur – UGP Eau du Sud (Paul Tanoh)'],
        'PRJ-10' => ['Coordonnateur – UGP Chaînes de valeur (Yves Ouattara)'],
        'PRJ-12' => ['Responsable environnement et social – UGP Électrification (Mariam Sylla)', 'Coordonnateur – UGP Électrification (Issa Koné)'],
    ];

    public function run(): void
    {
        if (! Project::withTrashed()->whereIn('code', ['PRJ-09', 'PRJ-12'])->exists()) {
            return; // portfolio not seeded
        }
        Project::onlyTrashed()->whereIn('code', ['PRJ-09', 'PRJ-12'])->get()->each->restore();
        $projects = Project::query()->whereIn('code', DemoScopeSeeder::KEEP)->get()->keyBy('code');

        $this->people($projects);
        $this->maturation($projects['PRJ-12']);
        $this->signedNotInForce($projects['PRJ-09']);
        $this->owners($projects);

        Alerts::refresh();
    }

    private function people($projects): void
    {
        foreach (self::PEOPLE as $email => [$name, $function, $role, $codes]) {
            $user = User::query()->firstOrNew(['email' => $email]);
            $user->fill(['name' => $name, 'function' => $function, 'status' => 'active', 'is_demo' => true]);
            if (! $user->exists) {
                $user->forceFill(['password' => config('dgf.demo_password'), 'email_verified_at' => now()]);
            }
            $user->save();
            foreach ($codes as $code) {
                $user->assignments()->firstOrCreate(['role_code' => $role, 'scope_type' => 'project', 'scope_id' => $projects[$code]->id]);
            }
        }
        foreach (self::NAMES as $email => $name) {
            User::query()->where('email', $email)->where('is_demo', true)->update(['name' => $name]);
        }
        User::query()->whereIn('email', self::RETIRED)->where('is_demo', true)->get()->each(function (User $user) {
            $user->update(['status' => 'disabled']);
            $user->assignments()->delete();
        });
    }

    /**
     * PRJ-12, solar plants, in maturation (DT-29): 4 points out of 7, the APS study over 3 years old (A14), the DAO not done and
     * the EIES sent to the ANDE more than 90 days ago without validation (A19). It belongs to an energy programme.
     */
    private function maturation(Project $project): void
    {
        $programme = \App\Models\Programme::query()->firstOrCreate(['code' => 'PROG-ENER'], ['name' => 'Programme d’accès à l’énergie']);
        $point = fn (string $status, string $owner, ?string $date) => ['status' => $status, 'responsible' => $owner, 'date' => $date, 'document_id' => null];
        $ugp = 'UGP Électrification';
        $project->update([
            'status' => 'en_maturation',
            'programme_id' => $programme->id,
            'total_cost_xof' => $project->total_cost_xof ?: '85000000000',
            'maturity' => [
                'points' => [
                    'note_conceptuelle' => $point('valide', 'Direction de la planification – Ministère de l’Énergie (Adama Koné)', '2024-05-20'),
                    'etudes' => $point('en_cours', "Coordonnateur – {$ugp} (Issa Koné)", '2025-06-10'),
                    'etudes_recentes' => $point('a_faire', "Coordonnateur – {$ugp} (Issa Koné)", null),
                    'eies' => $point('en_cours', "Responsable environnement et social – {$ugp} (Mariam Sylla)", '2026-07-20'),
                    'terrains' => $point('valide', "Responsable environnement et social – {$ugp} (Mariam Sylla)", '2026-02-14'),
                    'populations' => $point('valide', "Responsable suivi-évaluation – {$ugp} (Awa Kouassi)", '2025-11-08'),
                    'plan' => $point('valide', 'Direction de la programmation – Ministère du Plan et du Développement', '2026-03-30'),
                ],
                'studies' => ['aps' => '2022-03-15', 'apd' => '2025-06-10', 'dao' => null],
                'eies' => ['sent_on' => '2026-07-20', 'validated_on' => null],
            ],
        ]);
    }

    private function signedNotInForce(Project $project): void
    {
        // a signed project went through maturation: its seven points are validated, with recent studies
        $owner = 'Coordonnateur – UGP Santé de proximité (Hervé Kouamé)';
        $dates = ['note_conceptuelle' => '2023-09-18', 'etudes' => '2025-04-22', 'etudes_recentes' => '2025-04-22', 'eies' => '2025-01-30', 'terrains' => '2024-12-10', 'populations' => '2024-06-05', 'plan' => '2025-03-14'];
        $project->update(['status' => 'signe', 'maturity' => [
            'points' => collect($dates)->map(fn ($d) => ['status' => 'valide', 'responsible' => $owner, 'date' => $d, 'document_id' => null])->all(),
            'studies' => ['aps' => '2024-02-12', 'apd' => '2024-11-05', 'dao' => '2025-04-22'],
            'eies' => ['sent_on' => '2024-11-20', 'validated_on' => '2025-01-30'],
        ]]);
        $agreement = $project->agreements()->where('is_counterpart', false)->orderBy('id')->firstOrFail();

        // Older rows without a category (previous demo format) become categories 1, 3 and 6 of the catalogue, before
        // saving the agreement creates the six conditions. Where the category already exists, the old row is a demo
        // duplicate of it and is removed (demo project only).
        foreach ($agreement->conditions()->whereNull('category')->orderBy('id')->get()->values() as $i => $legacy) {
            $category = [1, 3, 6][$i] ?? null;
            if ($category && ! $agreement->conditions()->where('category', $category)->exists()) {
                $legacy->update(['category' => $category, 'kind' => 'premier_decaissement', 'title' => ProjectRules::CONDITIONS[$category][0]]);
            } elseif ($project->is_demo) {
                $legacy->delete();
            }
        }
        $agreement->update(['signed_on' => '2026-07-10', 'effective_on' => null]);
        ProjectRules::ensureConditions($agreement);

        $coordinator = 'Coordonnateur – UGP Santé de proximité (Hervé Kouamé)';
        $state = [
            // the blocking one: ratification done, the legal opinion of the Supreme Court is still awaited
            1 => ['en_cours', null, '2026-10-08', 'Direction des affaires juridiques – Ministère de la Santé / MEFB'],
            2 => ['satisfaite', '2026-08-20', '2026-09-08', 'Secrétaire général – Ministère de la Santé'],
            3 => ['a_faire', null, null, 'Responsable administratif et financier – UGP Santé de proximité / PGDP'],
            4 => ['satisfaite', '2026-09-15', null, $coordinator],
            5 => ['satisfaite', '2026-07-25', null, 'Direction de la dette – DGF'],
            6 => ['en_cours', null, null, $coordinator],
        ];
        foreach ($agreement->conditions()->get() as $condition) {
            [$status, $satisfied, $due, $owner] = $state[$condition->category] ?? [$condition->status, $condition->satisfied_on, $condition->due_on, $condition->responsible];
            $condition->update(['status' => $status, 'satisfied_on' => $satisfied, 'due_on' => $due, 'responsible' => $owner]);
        }
    }

    /** Recommendations and PTBA activities are owned by a named UGP person of the project, in turn. */
    private function owners($projects): void
    {
        foreach ($projects as $code => $project) {
            $team = collect(self::OWNERS[$code] ?? []);
            if ($team->isEmpty()) {
                continue;
            }
            foreach ($project->recommendations()->orderBy('id')->get()->values() as $i => $r) {
                $r->update(['responsible' => $team[$i % $team->count()]]);
            }
            foreach ($project->ptbas()->with('activities')->get()->flatMap->activities->values() as $i => $a) {
                $a->update(['responsible' => $team[$i % $team->count()]]);
            }
        }
    }
}
