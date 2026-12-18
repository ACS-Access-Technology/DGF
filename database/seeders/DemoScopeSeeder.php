<?php

namespace Database\Seeders;

use App\Models\Project;
use App\Models\ReferentialItem;
use App\Models\User;
use App\Services\Alerts;
use Illuminate\Database\Seeder;

/**
 * Owner decision of 25/11/2026: the platform shows five projects, one per sector, at different lifecycle stages.
 * The others are soft-deleted (restorable). Scoped profiles are attached to the kept projects. Idempotent.
 */
class DemoScopeSeeder extends Seeder
{
    /**
     * Routes (execution), Health (execution), Water (deadline near), Agriculture (closing),
     * plus Hospitals (signed, not in force) and Solar plants (maturation), added on 26/11/2026 (DemoStartSeeder).
     * Owner request of 28/11/2026: a few projects, one per life-cycle phase; Education (PRJ-03) is soft-deleted.
     */
    // PRJ-01 « Désenclavement des pistes rurales du Nord » removed (owner request of 02/12/2026): soft-deleted below, its accounts moved to PRJ-02
    public const KEEP = ['PRJ-02', 'PRJ-06', 'PRJ-10', 'PRJ-09', 'PRJ-12'];

    /** Restored so the map has enough regions to show the five amount classes (owner request of 01/12/2026). */
    public const MAP = ['PRJ-04', 'PRJ-05', 'PRJ-07', 'PRJ-13', 'PRJ-14', 'PRJ-16'];

    /** The donor and ministry hats of the profile picker: a named person, a function, one scope (owner request of 28/11/2026). */
    private const HATS = [
        'ptf@dgf.demo' => ['Claire Mensah', 'Chargée de portefeuille – Banque Atlantique de Développement'],
        'ministere@dgf.demo' => ['Jean-Marc Yapo', 'Directeur de la planification – Ministère de l’Équipement'],
    ];

    public function run(): void
    {
        if (Project::query()->whereIn('code', self::KEEP)->count() !== count(self::KEEP)) {
            return; // portfolio not seeded: nothing to narrow
        }
        Project::onlyTrashed()->whereIn('code', self::MAP)->get()->each->restore();
        Project::query()->whereNotIn('code', [...self::KEEP, ...self::MAP])->get()->each->delete();

        $ids = Project::query()->whereIn('code', self::KEEP)->pluck('id', 'code');
        $scopes = [
            'chef.projet@dgf.demo' => ['chef_projet', ['PRJ-02', 'PRJ-06']],
            'sous.directeur@dgf.demo' => ['sous_directeur', self::KEEP],
            'suivi@dgf.demo' => ['suivi_evaluation', ['PRJ-02', 'PRJ-06', 'PRJ-10']],
            'ugp@dgf.demo' => ['ugp', ['PRJ-02']],
            'depense@dgf.demo' => ['acteur_depense', ['PRJ-02']],
            'dgmp@dgf.demo' => ['dgmp', ['PRJ-02']],
        ];
        foreach ($scopes as $email => [$role, $codes]) {
            $user = User::query()->where('email', $email)->first();
            foreach ($user ? $codes : [] as $code) {
                $user->assignments()->firstOrCreate(['role_code' => $role, 'scope_type' => 'project', 'scope_id' => $ids[$code]]);
            }
            // only the listed projects: earlier runs may have attached others
            $user?->assignments()->where('scope_type', 'project')->whereNotIn('scope_id', collect($codes)->map(fn ($c) => $ids[$c]))->delete();
        }
        // The partner follows one donor, the one of two kept projects (Routes and Water).
        $donor = ReferentialItem::query()->where('type', 'bailleur')->where('code', 'BAD-FICT')->value('id');
        $ptf = User::query()->where('email', 'ptf@dgf.demo')->first();
        if ($ptf && $donor) {
            $ptf->assignments()->firstOrCreate(['role_code' => 'ptf', 'scope_type' => 'donor', 'scope_id' => $donor]);
            $ptf->assignments()->where('scope_id', '!=', $donor)->delete();
        }
        // The technical ministry follows the projects it supervises (Ministry of Equipment: the bridges of PRJ-14).
        $ministry = Project::query()->where('code', 'PRJ-14')->value('ministry_id');
        $minister = User::query()->where('email', 'ministere@dgf.demo')->first();
        if ($minister && $ministry) {
            $minister->assignments()->firstOrCreate(['role_code' => 'ministere', 'scope_type' => 'ministry', 'scope_id' => $ministry]);
            $minister->assignments()->where('scope_type', '!=', 'ministry')->delete();
        }
        foreach (self::HATS as $email => [$name, $function]) {
            User::query()->where('email', $email)->update(['name' => $name, 'function' => $function]);
        }

        Alerts::refresh();
    }
}
