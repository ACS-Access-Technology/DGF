<?php

namespace App\Http\Controllers;

use App\Models\Alert;
use App\Services\Alerts;
use App\Services\Attention;
use App\Services\Portfolio;
use App\Support\Access;
use App\Support\Money;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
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
        // shortcut: alerts are recomputed on page load as no scheduler worker runs yet; move to dgf:alerts once one does.
        Alerts::refresh();
        $access = Access::for($request->user());
        $projects = $access->projects()->with(Portfolio::WITH)->get();
        $rows = Attention::rows($projects, now()->toDateString());
        $roles = $access->roleCodes();
        $profile = match (true) {
            in_array('dg', $roles, true) => 'dg',
            in_array('directeur', $roles, true) => 'directeur',
            in_array('sous_directeur', $roles, true) => 'sous_directeur',
            in_array('chef_projet', $roles, true) => 'chef_projet',
            in_array('suivi_evaluation', $roles, true) => 'suivi',
            in_array('superviseur', $roles, true) => 'superviseur',
            $access->isExternal() => 'externe',
            default => 'standard',
        };

        $active = $rows->whereNotIn('status', ['cloture']);
        $totals = [
            'projects' => $rows->count(),
            'active' => $rows->whereIn('status', ['en_vigueur', 'en_execution', 'proroge', 'suspendu', 'en_cloture'])->count(),
            'envelope' => $this->sum($active, 'envelope'),
            'disbursed' => $this->sum($active, 'disbursed'),
            'committed' => $this->sum($active, 'committed'),
        ];
        $totals['rate'] = Money::percent($totals['disbursed'], $totals['envelope']);
        $physical = $active->pluck('physical')->filter(fn ($v) => $v !== null);
        $totals['physical'] = $physical->count() ? round($physical->avg(), 1) : null;

        return Inertia::render('dashboard', [
            'profile' => $profile,
            'asOf' => now()->format('d/m/Y'),
            'totals' => $totals,
            'monthly' => $this->monthly($projects, now()),
            'deadlines' => $this->deadlines($projects),
            // same definition as the menu badge (HandleInertiaRequests::alertCounts): open = new or acknowledged
            'alertCount' => Alert::query()->whereIn('status', ['nouvelle', 'prise_en_compte'])->whereNotNull('severity')->whereIn('project_id', $projects->pluck('id')->all() ?: [0])->count(),
            'portfolio' => $rows->sortBy('code')->map(fn ($r) => collect($r)->except(['items', 'zones', 'donors'])->all())->values(),
        ]);
    }

    private function sum(Collection $rows, string $key): string
    {
        return $rows->reduce(fn (string $carry, array $row) => Money::add($carry, $row[$key]), '0');
    }

    /** 12 months of disbursements up to the selected period (FCFA at dated rate), excluding the State counterpart. */
    private function monthly(Collection $projects, Carbon $end): array
    {
        $months = collect(range(11, 0))->mapWithKeys(fn ($i) => [$end->copy()->startOfMonth()->subMonths($i)->format('Y-m') => '0']);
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
}
