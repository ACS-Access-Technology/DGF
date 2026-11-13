<?php

namespace App\Http\Controllers;

use App\Models\Mission;
use App\Models\Recommendation;
use App\Models\User;
use App\Support\Access;
use App\Support\Audit;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/** Module 8 — missions, mission orders and recommendation follow-up (CDC § 5.8). */
class MissionController extends Controller
{
    public function index(Request $request): Response
    {
        $access = Access::for($request->user());
        $scope = $access->projects()->select('id');
        $missions = Mission::query()->with(['projects:id,code,title', 'participants:id,name', 'requester:id,name'])
            ->where(fn (Builder $q) => $q->whereHas('projects', fn ($p) => $p->whereIn('projects.id', $scope))->orWhereDoesntHave('projects'))
            ->orderByDesc('starts_on')->get();
        $recommendations = Recommendation::query()->with(['project:id,code,title', 'mission:id,object'])->whereIn('project_id', $scope)->orderBy('due_on')->get();
        $total = $recommendations->count();

        return Inertia::render('missions/index', [
            'statuses' => Mission::STATUSES,
            'missions' => $missions->map(fn (Mission $m) => [
                'id' => $m->id, 'order_number' => $m->order_number, 'object' => $m->object, 'kind' => $m->kind, 'location' => $m->location,
                'starts_on' => $m->starts_on->toDateString(), 'ends_on' => $m->ends_on->toDateString(), 'status' => $m->status,
                'budget' => (float) $m->budget_xof, 'actual' => $m->actual_cost_xof === null ? null : (float) $m->actual_cost_xof,
                'report' => $m->report, 'projects' => $m->projects, 'participants' => $m->participants->pluck('name'), 'requester' => $m->requester?->name,
            ]),
            'recommendations' => $recommendations->map(fn (Recommendation $r) => [
                'id' => $r->id, 'label' => $r->label, 'source' => $r->source, 'responsible' => $r->responsible, 'priority' => $r->priority,
                'due_on' => $r->due_on?->toDateString(), 'status' => $r->status, 'evidence' => $r->evidence,
                'late' => $r->due_on !== null && $r->due_on->isPast() && ! in_array($r->status, ['realisee', 'abandonnee'], true),
                'project' => $r->project, 'mission' => $r->mission?->object,
            ]),
            // Indicator 7 / MIS-09: recommendations implemented / recommendations made.
            'rate' => $total ? round($recommendations->where('status', 'realisee')->count() / $total * 100, 1) : null,
            'projects' => $access->projects()->orderBy('code')->get(['id', 'code', 'title']),
            'users' => User::query()->where('status', 'active')->whereHas('assignments', fn ($q) => $q->whereNotIn('role_code', ['ugp', 'acteur_depense', 'dgmp', 'ministere', 'ptf']))->orderBy('name')->get(['id', 'name']),
            'can' => ['create' => $access->allows('missions', 'C'), 'update' => $access->allows('missions', 'M'), 'validate' => $access->allows('missions', 'V')],
        ]);
    }

    /** MIS-01: mission request. */
    public function store(Request $request): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('missions', 'C'), 403);
        $data = $request->validate([
            'object' => ['required', 'string', 'max:255'],
            'kind' => ['required', Rule::in(['appui', 'supervision', 'revue', 'terrain'])],
            'location' => ['required', 'string', 'max:255'],
            'starts_on' => ['required', 'date'],
            'ends_on' => ['required', 'date', 'after_or_equal:starts_on'],
            'budget_xof' => ['required', 'numeric', 'min:0'],
            'project_ids' => ['array'],
            'project_ids.*' => ['integer', Rule::exists('projects', 'id')],
            'participant_ids' => ['array'],
            'participant_ids.*' => ['integer', Rule::exists('users', 'id')],
        ]);
        $mission = Mission::query()->create([...collect($data)->except(['project_ids', 'participant_ids'])->all(), 'status' => 'planifiee', 'requested_by' => $request->user()->id]);
        $allowed = Access::for($request->user())->projects()->whereIn('id', $data['project_ids'] ?? [])->pluck('id');
        $mission->projects()->sync($allowed);
        $mission->participants()->sync($data['participant_ids'] ?? []);
        Audit::write('mission.create', $mission, null, ['object' => $mission->object]);

        return back();
    }

    /** MIS-02: generate the mission order and submit it for electronic validation. */
    public function submit(Request $request, Mission $mission): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('missions', 'C'), 403);
        abort_unless($mission->status === 'planifiee', 422, 'Seule une mission planifiée peut être soumise.');
        $sequence = Mission::query()->whereNotNull('order_number')->where('order_number', 'like', 'OM-'.now()->year.'-%')->count() + 1;
        $mission->update(['status' => 'soumise', 'order_number' => $mission->order_number ?? sprintf('OM-%d-%04d', now()->year, $sequence)]);
        Audit::write('mission.submit', $mission, null, ['order' => $mission->order_number]);

        return back();
    }

    /** Validation by DG / Director / Sub-director (matrix § 4.14, module 8 « V »); return requires a reason. */
    public function decide(Request $request, Mission $mission): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('missions', 'V'), 403);
        abort_unless($mission->status === 'soumise', 422);
        $data = $request->validate(['decision' => ['required', 'in:valider,retourner'], 'reason' => ['required_if:decision,retourner', 'nullable', 'string']]);
        $mission->update($data['decision'] === 'valider' ? ['status' => 'validee', 'validated_by' => $request->user()->id] : ['status' => 'planifiee']);
        Audit::write('mission.'.$data['decision'], $mission, null, ['reason' => $data['reason'] ?? null]);

        return back();
    }

    /** MIS-03 / MIS-04: report filed and actual cost recorded when the mission is completed. */
    public function complete(Request $request, Mission $mission): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('missions', 'M'), 403);
        abort_unless(in_array($mission->status, ['validee', 'en_cours'], true), 422, 'Une mission doit être validée avant d’être clôturée.');
        $data = $request->validate(['report' => ['required', 'string', 'min:20'], 'actual_cost_xof' => ['required', 'numeric', 'min:0']]);
        $mission->update([...$data, 'status' => 'realisee']);
        Audit::write('mission.complete', $mission, null, ['cost' => $data['actual_cost_xof']]);

        return back();
    }

    /** MIS-07: implementation status with evidence. */
    public function recommendation(Request $request, Recommendation $recommendation): RedirectResponse
    {
        $access = Access::for($request->user());
        abort_unless($access->allows('missions', 'M') || $access->allows('projets', 'M'), 403);
        abort_unless($access->projects()->whereKey($recommendation->project_id)->exists(), 403);
        $data = $request->validate(['status' => ['required', 'in:non_demarree,en_cours,realisee,abandonnee'], 'evidence' => ['required_if:status,realisee', 'nullable', 'string']]);
        $before = $recommendation->only(['status', 'evidence']);
        $recommendation->update($data);
        Audit::write('recommendation.update', $recommendation, $before, $data);

        return back();
    }
}
