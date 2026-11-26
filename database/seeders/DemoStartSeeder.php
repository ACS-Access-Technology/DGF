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
 * - UGP teams and a technical provider as named people (function + name) linked to their projects: they own the
 *   recommendations and PTBA activities and receive the reminders.
 */
class DemoStartSeeder extends Seeder
{
    /** email => [name, function, role, project codes] */
    public const PEOPLE = [
        'ugp@dgf.demo' => ['Koffi N’Guessan', 'Coordonnateur – UGP Pistes rurales', 'ugp', ['PRJ-01']],
        'ugp.pistes@dgf.demo' => ['Aminata Diabaté', 'Responsable passation des marchés – UGP Pistes rurales', 'ugp', ['PRJ-01']],
        'ugp.sante@dgf.demo' => ['Awa Traoré', 'Responsable passation des marchés – UGP Santé de proximité', 'ugp', ['PRJ-02', 'PRJ-09']],
        'ugp.sante.coord@dgf.demo' => ['Hervé Kouamé', 'Coordonnateur – UGP Santé de proximité', 'ugp', ['PRJ-02', 'PRJ-09']],
        'ugp.ecoles@dgf.demo' => ['Moussa Bakayoko', 'Responsable suivi-évaluation – UGP Écoles', 'ugp', ['PRJ-03']],
        'ugp.eau@dgf.demo' => ['Clarisse Kouadio', 'Responsable administratif et financier – UGP Eau du Sud', 'ugp', ['PRJ-06']],
        'ugp.agri@dgf.demo' => ['Yves Ouattara', 'Coordonnateur – UGP Chaînes de valeur', 'ugp', ['PRJ-10']],
        'ugp.energie@dgf.demo' => ['Mariam Sylla', 'Responsable environnement et social – UGP Électrification', 'ugp', ['PRJ-12']],
        'prestataire@dgf.demo' => ['Didier Aké', 'Chef de mission de contrôle – Ingénierie Lagune Conseil', 'prestataire', ['PRJ-01']],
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
    }

    private function maturation(Project $project): void
    {
        $project->update([
            'status' => 'en_maturation',
            'maturity' => [
                'aps' => ['done' => true, 'date' => '2022-03-15', 'note' => null],
                'apd' => ['done' => true, 'date' => '2025-06-10', 'note' => null],
                'dao' => ['done' => false, 'date' => null, 'note' => 'Manquant : DAO à élaborer'],
                'eies' => ['done' => false, 'date' => null, 'note' => 'En attente de validation à l’ANDE'],
                'par' => ['done' => false, 'date' => null, 'note' => 'Chiffrage en cours'],
                'emprises' => ['done' => false, 'date' => null, 'note' => '2 sites sur 3 identifiés'],
                'fonds' => ['done' => false, 'date' => null, 'note' => null],
            ],
        ]);
    }

    private function signedNotInForce(Project $project): void
    {
        // a signed project went through maturation: its check-list is complete, with recent studies
        $done = fn (string $date) => ['done' => true, 'date' => $date, 'note' => null];
        $project->update(['status' => 'signe', 'maturity' => [
            'aps' => $done('2024-02-12'), 'apd' => $done('2024-11-05'), 'dao' => $done('2025-04-22'), 'eies' => $done('2025-01-30'),
            'par' => $done('2025-03-14'), 'emprises' => $done('2024-12-10'), 'fonds' => $done('2023-09-18'),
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
            $team = collect(self::PEOPLE)->filter(fn ($p) => $p[2] === 'ugp' && in_array($code, $p[3], true))->map(fn ($p) => "{$p[1]} ({$p[0]})")->values();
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
