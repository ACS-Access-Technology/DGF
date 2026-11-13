<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Alert;
use App\Models\Indicator;
use App\Services\IndicatorCalculator;
use App\Support\Access;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PlatformApiController extends Controller
{
    public function projects(Request $request): JsonResponse
    {
        $projects = Access::for($request->user())->projects()->with(['ministry', 'sector'])->paginate(20);

        return response()->json($projects);
    }

    public function showProject(Request $request, int $project): JsonResponse
    {
        $model = Access::for($request->user())->projects()->with('agreements')->whereKey($project)->firstOrFail();

        return response()->json($model);
    }

    public function indicators(Request $request): JsonResponse
    {
        $period = $request->query('period', now()->format('Y-m'));
        $projects = Access::for($request->user())->projects()->get();
        $rows = $projects->map(fn ($project) => [
            'project_id' => $project->id,
            'code' => $project->code,
            'values' => IndicatorCalculator::forProject($project, $period),
        ]);

        return response()->json([
            'period' => $period,
            'definitions' => Indicator::query()->get(),
            'rows' => $rows,
        ]);
    }

    public function alerts(Request $request): JsonResponse
    {
        $ids = Access::for($request->user())->projects()->pluck('id');

        return response()->json(Alert::query()->whereIn('project_id', $ids->all() ?: [0])->paginate(20));
    }
}
