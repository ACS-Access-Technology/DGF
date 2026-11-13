<?php

namespace App\Http\Controllers;

use App\Models\Indicator;
use App\Models\IndicatorValue;
use App\Services\IndicatorCalculator;
use App\Support\Access;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class IndicatorController extends Controller
{
    public function index(Request $request): Response|StreamedResponse
    {
        $period = $request->query('period', now()->format('Y-m'));
        $projects = Access::for($request->user())->projects()
            ->when($request->query('sector_id'), fn ($query, $id) => $query->where('sector_id', $id))
            ->when($request->query('ministry_id'), fn ($query, $id) => $query->where('ministry_id', $id))
            ->when($request->query('status'), fn ($query, $status) => $query->where('status', $status))
            ->get();

        foreach ($projects as $project) {
            IndicatorCalculator::forProject($project, $period);
        }

        $values = IndicatorValue::query()
            ->where('period', $period)
            ->where('scope_type', 'project')
            ->whereIn('scope_id', $projects->pluck('id')->all() ?: [0])
            ->get();

        if ($request->query('export') === 'csv') {
            return response()->streamDownload(function () use ($values, $projects) {
                $out = fopen('php://output', 'w');
                fputcsv($out, ['projet', 'indicateur', 'valeur', 'note']);
                foreach ($values as $value) {
                    $project = $projects->firstWhere('id', $value->scope_id);
                    fputcsv($out, [$project?->code, $value->indicator_id, $value->value, $value->note]);
                }
                fclose($out);
            }, 'indicateurs.csv', ['Content-Type' => 'text/csv']);
        }

        return Inertia::render('indicateurs/index', [
            'indicators' => Indicator::query()->orderBy('code')->get(),
            'values' => $values,
            'projects' => $projects->map->only(['id', 'code', 'title', 'status', 'sector_id', 'ministry_id']),
            'period' => $period,
            'filters' => $request->only(['period', 'sector_id', 'ministry_id', 'status']),
            'statuses' => config('dgf.statuses'),
        ]);
    }
}
