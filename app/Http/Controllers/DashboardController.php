<?php

namespace App\Http\Controllers;

use App\Models\Alert;
use App\Models\Correspondence;
use App\Models\FinancingAgreement;
use App\Models\Project;
use App\Models\ReferentialItem;
use App\Models\WorkflowInstance;
use App\Services\Alerts;
use App\Services\Rates;
use App\Support\Access;
use App\Support\Money;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Profile dashboards (TDB-05). Every figure is derived from the records in the user's data scope;
 * nothing is hard-coded. Amounts are FCFA equivalents: disbursements at their dated rate, envelopes at today's rate.
 */
class DashboardController extends Controller
{
    public function __invoke(Request $request): Response
    {
        // shortcut: alert refresh on page load keeps the POC current without a running scheduler; move to dgf:alerts only once a worker runs.
        Alerts::refresh();
        $user = $request->user();
        $access = Access::for($user);
        $projects = $access->projects()
            ->with(['sector:id,label', 'ministry:id,label', 'agreements.donor:id,label', 'agreements.amendments', 'agreements.disbursements', 'risks', 'recommendations', 'ptbas.activities', 'logicalIndicators'])
            ->get();
        $today = now()->toDateString();

        $rows = $projects->map(fn (Project $project) => $this->projectRow($project, $today));
        $roles = $access->roleCodes();
        $profile = match (true) {
            in_array('dg', $roles, true) => 'dg',
            in_array('directeur', $roles, true) => 'directeur',
            in_array('sous_directeur', $roles, true) => 'sous_directeur',
            in_array('chef_projet', $roles, true) => 'chef_projet',
            in_array('suivi_evaluation', $roles, true) => 'suivi',
            in_array('superviseur', $roles, true) => 'superviseur',
            in_array('ugp', $roles, true) || in_array('ptf', $roles, true) || in_array('ministere', $roles, true) => 'externe',
            default => 'standard',
        };

        $active = $rows->whereNotIn('status', ['cloture']);
        $totals = [
            'projects' => $rows->count(),
            'active' => $rows->whereIn('status', ['en_vigueur', 'en_execution', 'proroge', 'suspendu', 'en_cloture'])->count(),
            'envelope' => $this->sum($active, 'envelope'),
            'disbursed' => $this->sum($active, 'disbursed'),
            'committed' => $this->sum($active, 'committed'),
            'counterpartEnvelope' => $this->sum($active, 'counterpartEnvelope'),
            'counterpartDisbursed' => $this->sum($active, 'counterpartDisbursed'),
        ];
        $totals['remaining'] = Money::sub($totals['envelope'], $totals['disbursed']);
        $totals['rate'] = Money::percent($totals['disbursed'], $totals['envelope']);
        $physical = $active->pluck('physical')->filter(fn ($v) => $v !== null);
        $totals['physical'] = $physical->count() ? round($physical->avg(), 1) : null;

        $openAlerts = Alert::query()->with('project:id,code,title')->where('status', 'nouvelle')
            ->whereIn('project_id', $projects->pluck('id')->all() ?: [0])
            ->orderByRaw('due_on is null, due_on')->limit(8)->get(['id', 'code', 'subject', 'message', 'project_id', 'due_on']);

        return Inertia::render('dashboard', [
            'profile' => $profile,
            'asOf' => now()->format('d/m/Y'),
            'byStatus' => $rows->countBy('status'),
            'totals' => $totals,
            'monthly' => $this->monthly($projects),
            'donors' => $this->groupFinance($rows, 'donors'),
            'sectors' => $this->groupFinance($rows, 'sector'),
            'regions' => $this->regions($rows),
            'deadlines' => $this->deadlines($projects),
            'atRisk' => $rows->filter(fn ($row) => $row['suspensionRisk'] || $row['status'] === 'suspendu')->sortBy('rate')->values()->take(6),
            'alerts' => $openAlerts,
            'alertCount' => Alert::query()->where('status', 'nouvelle')->whereIn('project_id', $projects->pluck('id')->all() ?: [0])->count(),
            'portfolio' => $rows->sortBy('code')->values(),
            'queue' => $this->queue($user, $roles),
            'mail' => $this->mail($user),
            'quality' => $profile === 'suivi' || $profile === 'superviseur' ? $this->quality($projects) : [],
            'demo' => $projects->contains('is_demo', true),
        ]);
    }

    private function projectRow(Project $project, string $today): array
    {
        $envelope = $disbursed = $committed = $cpEnvelope = $cpDisbursed = '0';
        $donors = [];
        foreach ($project->agreements as $agreement) {
            $ceiling = Money::convert($this->ceiling($agreement), Rates::at($agreement->currency_code, $today)['rate']);
            $out = (string) $agreement->disbursements->where('kind', 'disbursement')->sum('amount_xof');
            if ($agreement->is_counterpart) {
                $cpEnvelope = Money::add($cpEnvelope, $ceiling);
                $cpDisbursed = Money::add($cpDisbursed, $out);

                continue;
            }
            $envelope = Money::add($envelope, $ceiling);
            $disbursed = Money::add($disbursed, $out);
            $committed = Money::add($committed, (string) $agreement->disbursements->where('kind', 'commitment')->sum('amount_xof'));
            $donors[] = ['id' => $agreement->donor_id, 'label' => $agreement->donor?->label, 'envelope' => $ceiling, 'disbursed' => $out];
        }
        $rates = $project->ptbas->sortByDesc('year')->first()?->activities->pluck('physical_rate')->filter(fn ($v) => $v !== null);
        $deadline = $project->agreements->where('is_counterpart', false)->pluck('disbursement_deadline')->filter()->sort()->first();

        return [
            'id' => $project->id,
            'code' => $project->code,
            'title' => $project->title,
            'status' => $project->status,
            'sector' => $project->sector?->label,
            'sectorId' => $project->sector_id,
            'ministry' => $project->ministry?->label,
            'zones' => $project->zone_ids ?? [],
            'envelope' => $envelope,
            'disbursed' => $disbursed,
            'committed' => $committed,
            'counterpartEnvelope' => $cpEnvelope,
            'counterpartDisbursed' => $cpDisbursed,
            'rate' => Money::percent($disbursed, $envelope),
            // Unweighted mean of activity rates, shown as indicative: the CDC weighting for indicator 6 is not specified.
            'physical' => $rates && $rates->count() ? round($rates->avg(), 1) : null,
            'deadline' => $deadline?->toDateString(),
            'suspensionRisk' => $project->risks->contains('suspension_risk', true),
            'openRecommendations' => $project->recommendations->whereIn('status', ['non_demarree', 'en_cours'])->count(),
            'donors' => $donors,
            'locked' => $project->validated_at !== null,
        ];
    }

    private function ceiling(FinancingAgreement $agreement): string
    {
        // Uses the eager-loaded amendments (FinancingAgreement::ceiling() queries again).
        return Money::add((string) $agreement->amount_original, (string) $agreement->amendments->where('kind', 'avenant')->sum('amount_delta'));
    }

    private function sum(Collection $rows, string $key): string
    {
        return $rows->reduce(fn (string $carry, array $row) => Money::add($carry, $row[$key]), '0');
    }

    /** Last 12 months of disbursements (FCFA at dated rate), excluding the State counterpart. */
    private function monthly(Collection $projects): array
    {
        $months = collect(range(11, 0))->mapWithKeys(fn ($i) => [now()->startOfMonth()->subMonths($i)->format('Y-m') => '0']);
        foreach ($projects as $project) {
            foreach ($project->agreements->where('is_counterpart', false) as $agreement) {
                foreach ($agreement->disbursements->where('kind', 'disbursement') as $row) {
                    $key = $row->happened_on->format('Y-m');
                    if ($months->has($key)) {
                        $months[$key] = Money::add($months[$key], (string) $row->amount_xof);
                    }
                }
            }
        }
        $names = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

        return $months->map(fn ($value, $key) => [
            'period' => $key,
            'label' => $names[(int) substr($key, 5, 2) - 1].' '.substr($key, 0, 4),
            'value' => (float) $value,
        ])->values()->all();
    }

    private function groupFinance(Collection $rows, string $by): array
    {
        $groups = [];
        foreach ($rows->where('status', '!=', 'cloture') as $row) {
            $parts = $by === 'donors' ? $row['donors'] : [['id' => $row['sectorId'], 'label' => $row['sector'], 'envelope' => $row['envelope'], 'disbursed' => $row['disbursed']]];
            foreach ($parts as $part) {
                $key = $part['id'] ?? 0;
                $groups[$key] ??= ['key' => $key, 'label' => $part['label'] ?? 'Non renseigné', 'envelope' => '0', 'disbursed' => '0', 'projects' => []];
                $groups[$key]['envelope'] = Money::add($groups[$key]['envelope'], $part['envelope']);
                $groups[$key]['disbursed'] = Money::add($groups[$key]['disbursed'], $part['disbursed']);
                $groups[$key]['projects'][$row['id']] = true;
            }
        }

        return collect($groups)->map(fn ($g) => [
            'key' => $g['key'],
            'label' => $g['label'],
            'envelope' => (float) $g['envelope'],
            'disbursed' => (float) $g['disbursed'],
            'rate' => Money::percent($g['disbursed'], $g['envelope']),
            'projects' => count($g['projects']),
        ])->sortByDesc('envelope')->values()->all();
    }

    /** Projects and envelope per region. A multi-region project counts in each region, so totals are not additive. */
    private function regions(Collection $rows): array
    {
        $zones = ReferentialItem::query()->where('type', 'zone')->get(['id', 'label'])->keyBy('id');
        $out = [];
        foreach ($rows->where('status', '!=', 'cloture') as $row) {
            foreach ($row['zones'] as $zoneId) {
                if (! $zones->has($zoneId)) {
                    continue;
                }
                $out[$zoneId] ??= ['key' => $zoneId, 'label' => $zones[$zoneId]->label, 'projects' => 0, 'envelope' => '0'];
                $out[$zoneId]['projects']++;
                $out[$zoneId]['envelope'] = Money::add($out[$zoneId]['envelope'], $row['envelope']);
            }
        }

        return collect($out)->map(fn ($r) => [...$r, 'envelope' => (float) $r['envelope']])->sortByDesc('envelope')->values()->all();
    }

    /** Disbursement deadlines and planned closings in the next 12 months, plus overdue ones (PRJ-24, PRJ-25, PRJ-28). */
    private function deadlines(Collection $projects): array
    {
        $limit = now()->addYear();
        $items = [];
        foreach ($projects->where('status', '!=', 'cloture') as $project) {
            foreach ($project->agreements->where('is_counterpart', false) as $agreement) {
                foreach (['disbursement_deadline' => 'Date limite de décaissement', 'closing_on' => 'Clôture de la convention'] as $field => $label) {
                    $date = $agreement->{$field};
                    if ($date && $date->lte($limit) && $date->gte(now()->subMonths(3))) {
                        $items[] = ['projectId' => $project->id, 'code' => $project->code, 'title' => $project->title, 'kind' => $label, 'reference' => $agreement->reference, 'date' => $date->toDateString()];
                    }
                }
            }
        }

        return collect($items)->sortBy('date')->values()->take(8)->all();
    }

    /** Workflow steps currently waiting on one of the user's roles (validation queue). */
    private function queue($user, array $roles): array
    {
        return WorkflowInstance::query()->with(['definition.steps'])->where('status', 'en_cours')->get()
            ->filter(fn (WorkflowInstance $instance) => in_array($instance->definition->steps->firstWhere('position', $instance->current_position)?->role_code, $roles, true))
            ->map(function (WorkflowInstance $instance) {
                $mail = Correspondence::query()->find($instance->subject_id);

                return $mail ? ['id' => $mail->id, 'number' => $mail->number, 'subject' => $mail->subject, 'since' => $instance->updated_at->toDateString(), 'circuit' => $instance->definition->name] : null;
            })->filter()->values()->all();
    }

    /** Correspondence imputed to the user and not closed (COU-12). */
    private function mail($user): array
    {
        return Correspondence::query()->whereHas('assignments', fn ($q) => $q->where('user_id', $user->id)->where('active', true))
            ->whereNotIn('status', ['clos', 'valide'])
            ->with(['assignments' => fn ($q) => $q->where('user_id', $user->id)->where('active', true)])
            ->latest()->limit(6)->get()
            ->map(fn ($mail) => ['id' => $mail->id, 'number' => $mail->number, 'subject' => $mail->subject, 'priority' => $mail->priority, 'due' => $mail->assignments->first()?->due_on?->toDateString()])
            ->all();
    }

    /** Data-quality controls for the M&E officer (§ 4.8): completeness checks on each record in scope. */
    private function quality(Collection $projects): array
    {
        $checks = [
            'Sans PTBA de l’année' => fn (Project $p) => ! in_array($p->status, ['en_maturation', 'signe', 'cloture'], true) && ! $p->ptbas->contains('year', now()->year),
            'Sans indicateur de cadre logique' => fn (Project $p) => $p->status !== 'en_maturation' && $p->logicalIndicators->isEmpty(),
            'Sans zone d’intervention' => fn (Project $p) => empty($p->zone_ids),
            'Activités sans taux d’exécution' => fn (Project $p) => $p->ptbas->flatMap->activities->contains(fn ($a) => $a->physical_rate === null),
            'Fiche non validée' => fn (Project $p) => $p->validated_at === null,
        ];

        return collect($checks)->map(fn ($check, $label) => [
            'label' => $label,
            'projects' => $projects->filter($check)->map(fn (Project $p) => ['id' => $p->id, 'code' => $p->code])->values()->all(),
        ])->values()->all();
    }
}
