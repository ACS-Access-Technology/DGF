<?php

namespace App\Http\Controllers;

use App\Models\Alert;
use App\Models\Project;
use App\Services\Alerts;
use App\Services\IndicatorCalculator;
use App\Services\Rates;
use App\Support\Access;
use App\Support\Money;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request): Response
    {
        Alerts::refresh();
        $access = Access::for($request->user());
        $projects = $access->projects()->with(['sector', 'ministry', 'agreements.disbursements', 'agreements.amendments', 'risks'])->get();
        $period = now()->format('Y-m');
        $byStatus = $projects->groupBy('status')->map->count();
        $disbursed = '0';
        $ceiling = '0';
        $bars = [];
        foreach ($projects as $project) {
            $projectDisbursed = '0';
            foreach ($project->agreements as $agreement) {
                if ($agreement->is_counterpart) {
                    continue;
                }
                $rate = Rates::at($agreement->currency_code, now()->toDateString())['rate'];
                $ceiling = Money::add($ceiling, Money::convert($agreement->ceiling(), $rate));
                $sum = (string) $agreement->disbursements->where('kind', 'disbursement')->sum('amount_xof');
                $disbursed = Money::add($disbursed, $sum);
                $projectDisbursed = Money::add($projectDisbursed, $sum);
            }
            $bars[] = [
                'code' => $project->code,
                'title' => $project->title,
                'amount' => $projectDisbursed,
                'label' => Money::format($projectDisbursed),
                'id' => $project->id,
            ];
            IndicatorCalculator::forProject($project, $period);
        }

        $roles = $access->roleCodes();
        $profile = match (true) {
            in_array('dg', $roles, true) => 'dg',
            in_array('directeur', $roles, true) => 'directeur',
            in_array('sous_directeur', $roles, true) => 'sous_directeur',
            in_array('chef_projet', $roles, true) => 'chef_projet',
            in_array('suivi_evaluation', $roles, true) => 'suivi',
            default => 'standard',
        };

        return Inertia::render('dashboard', [
            'profile' => $profile,
            'period' => $period,
            'byStatus' => $byStatus,
            'disbursed' => Money::format($disbursed),
            'remaining' => Money::format(Money::sub($ceiling, $disbursed)),
            'bars' => $bars,
            'alerts' => Alert::query()->with('project:id,code')->where('status', 'nouvelle')->whereIn('project_id', $projects->pluck('id')->all() ?: [0])->latest()->limit(8)->get(),
            'atRisk' => $projects->filter(fn (Project $project) => $project->risks->contains('suspension_risk', true) || Alert::query()->where('project_id', $project->id)->where('code', 'suspension')->where('status', 'nouvelle')->exists())->values(),
            'projects' => $projects->map(fn (Project $project) => [
                'id' => $project->id,
                'code' => $project->code,
                'title' => $project->title,
                'status' => $project->status,
                'sector' => $project->sector?->label,
            ]),
            'demo' => $projects->contains('is_demo', true),
        ]);
    }
}
