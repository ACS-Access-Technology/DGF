<?php

namespace App\Services;

use App\Models\Project;
use App\Models\RoleAssignment;
use Illuminate\Support\Collection;

/** People who may receive a report about one project: only accounts already related to it. */
class ReportRecipients
{
    /**
     * The institutions an UGP reports to (DGF presentation, owner request of 02/12/2026), in this order. The last four
     * have no account in the platform: they are recorded on the report by their name, nothing is sent to them.
     */
    public const INSTITUTIONS = [
        'ptf' => 'PTF', 'ministere' => 'Ministère technique', 'dgf' => 'DGF / DSEPPP',
        'plan' => 'Ministère du Plan', 'copil' => 'Comité de pilotage', 'primature' => 'Task Force Primature', 'agences' => 'Agences',
    ];

    public const WITHOUT_ACCOUNT = ['plan', 'copil', 'primature', 'agences'];

    private const DGF = ['dg', 'directeur', 'directeur_dseppp', 'sous_directeur', 'chef_projet', 'suivi_evaluation', 'superviseur'];

    public static function forProject(Project $project): Collection
    {
        $project->loadMissing('ministry', 'agreements.donor');
        $donorIds = $project->agreements->where('is_counterpart', false)->pluck('donor_id')->filter()->all();
        $rows = RoleAssignment::query()->with('user:id,name,status')
            ->whereHas('user', fn ($q) => $q->where('status', 'active'))
            ->where(function ($q) use ($project, $donorIds) {
                $q->where(fn ($q) => $q->where('scope_type', 'global')->whereIn('role_code', self::DGF))
                    ->orWhere(fn ($q) => $q->where('scope_type', 'project')->where('scope_id', $project->id)->whereIn('role_code', ['chef_projet', 'superviseur', 'suivi_evaluation']))
                    ->orWhere(fn ($q) => $q->where('scope_type', 'ministry')->where('scope_id', $project->ministry_id)->where('role_code', 'ministere'))
                    ->orWhere(fn ($q) => $q->where('scope_type', 'sector')->where('scope_id', $project->sector_id)->where('role_code', 'ministere'))
                    ->orWhere(fn ($q) => $q->where('scope_type', 'donor')->whereIn('scope_id', $donorIds ?: [0])->where('role_code', 'ptf'));
            })->get();

        return $rows->sortBy(fn (RoleAssignment $a) => ['project' => 0, 'ministry' => 1, 'donor' => 1, 'sector' => 2, 'global' => 3][$a->scope_type] ?? 4)
            ->unique('user_id')
            ->reject(fn (RoleAssignment $a) => $a->role_code === 'ugp')
            ->map(function (RoleAssignment $a) use ($project) {
                $organization = match (true) {
                    $a->role_code === 'ministere' => $project->ministry?->label ?? 'Ministère de tutelle',
                    $a->role_code === 'ptf' => $project->agreements->firstWhere('donor_id', $a->scope_id)?->donor?->label ?? 'Bailleur',
                    default => 'DGF',
                };

                return [
                    'id' => $a->user_id,
                    'name' => $a->user?->name ?? 'Compte',
                    'institution' => in_array($a->role_code, ['ptf', 'ministere'], true) ? $a->role_code : 'dgf',
                    'organization' => $organization,
                    'role' => config("dgf.roles.{$a->role_code}.name") ?? $a->role_code,
                ];
            })->values();
    }
}
