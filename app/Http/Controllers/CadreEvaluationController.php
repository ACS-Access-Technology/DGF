<?php

namespace App\Http\Controllers;

use App\Models\CadreEvaluation;
use App\Models\Recommendation;
use App\Models\RoleAssignment;
use App\Services\Ged;
use App\Support\Access;
use App\Support\Audit;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/** Structured assessment of an UGP. Scores are entered, never generated. Finalized rows are kept. */
class CadreEvaluationController extends Controller
{
    public function index(Request $request): Response
    {
        $access = Access::for($request->user());
        abort_if($access->isExternal(), 403);
        $ids = $access->projects()->pluck('id');
        $ugp = $access->hasRole('ugp') && count($access->roleCodes()) === 1;
        $rows = CadreEvaluation::query()->whereIn('project_id', $ids)
            ->when($ugp, fn ($q) => $q->where('status', 'finalisee'))
            ->with(['project:id,code,title', 'evaluator:id,name', 'lines', 'recommendations:id,cadre_evaluation_id,label,status,priority,due_on'])
            ->latest()->get();

        return Inertia::render('reporting/evaluation', [
            'projects' => $this->projects($access),
            'criteria' => config('dgf.cadre_criteria'),
            'scale' => config('dgf.cadre_scale'),
            'canEvaluate' => $this->canEvaluate($access),
            'canRespond' => $ugp,
            'rows' => $rows,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $access = Access::for($request->user());
        abort_unless($this->canEvaluate($access), 403);
        $keys = implode(',', array_keys(config('dgf.cadre_criteria')));
        $scores = implode(',', array_keys(config('dgf.cadre_scale')));
        $data = $request->validate([
            'project_id' => ['required', 'integer'],
            'period' => ['required', 'date_format:Y-m'],
            'cadre_name' => ['nullable', 'string', 'max:255'],
            'members' => ['array'],
            'members.*' => ['string', 'max:255'],
            'final_score' => ['nullable', 'in:'.$scores],
            'observations' => ['nullable', 'string', 'max:5000'],
            'improvements' => ['nullable', 'string', 'max:5000'],
            'finalize' => ['required', 'boolean'],
            'lines' => ['required', 'array'],
            'lines.*.criterion' => ['required', 'in:'.$keys],
            'lines.*.score' => ['nullable', 'in:'.$scores],
            'lines.*.comment' => ['nullable', 'string', 'max:2000'],
            'recommendations' => ['array'],
            'recommendations.*.label' => ['required', 'string', 'max:255'],
            'recommendations.*.criterion' => ['nullable', 'in:'.$keys],
            'recommendations.*.responsible' => ['nullable', 'string', 'max:255'],
            'recommendations.*.due_on' => ['nullable', 'date'],
            'recommendations.*.priority' => ['nullable', Rule::in(['normale', 'haute'])],
            'file' => ['nullable', 'file', 'max:20480'],
        ]);
        $finalize = $request->boolean('finalize');
        if ($finalize && empty($data['final_score'])) {
            throw \Illuminate\Validation\ValidationException::withMessages(['final_score' => 'La note finale est obligatoire pour finaliser.']);
        }
        $project = $access->projects()->with(['ugp:id,label', 'stakeholders'])->whereKey($data['project_id'])->firstOrFail();
        $known = collect($this->membersOf($project))->pluck('name');
        $chosen = collect($data['members'] ?? [])->intersect($known)->values();
        if ($finalize && $chosen->isEmpty() && empty($data['cadre_name'])) {
            throw \Illuminate\Validation\ValidationException::withMessages(['members' => 'Sélectionnez au moins un membre de l’UGP.']);
        }
        $document = $request->hasFile('file')
            ? Ged::store($project, $request->file('file'), $request->user(), ['category' => 'Documents_projets', 'title' => 'Évaluation des cadres – '.$project->code.' – '.$data['period']], 'V1')
            : null;
        $evaluation = CadreEvaluation::query()->create([
            'project_id' => $project->id,
            'period' => $data['period'],
            'cadre_name' => $chosen->isNotEmpty() ? $chosen->join(', ') : ($data['cadre_name'] ?? null),
            'members' => $chosen->all(),
            'final_score' => $data['final_score'] ?? null,
            'ugp_label' => $project->ugp?->label,
            'observations' => $data['observations'] ?? null,
            'improvements' => $data['improvements'] ?? null,
            'status' => $finalize ? 'finalisee' : 'brouillon',
            'document_id' => $document?->id,
            'evaluator_id' => $request->user()->id,
            'finalized_at' => $finalize ? now() : null,
            'is_demo' => (bool) $project->is_demo,
        ]);
        foreach ($data['lines'] as $line) {
            if (empty($line['score']) && empty($line['comment'])) {
                continue;
            }
            $evaluation->lines()->create(['criterion' => $line['criterion'], 'score' => $line['score'] ?? null, 'comment' => $line['comment'] ?? null]);
        }
        foreach ($data['recommendations'] ?? [] as $reco) {
            Recommendation::query()->create([
                'project_id' => $project->id,
                'cadre_evaluation_id' => $evaluation->id,
                'source' => 'Évaluation des cadres'.(! empty($reco['criterion']) ? ' · '.config('dgf.cadre_criteria.'.$reco['criterion']) : ''),
                'label' => $reco['label'],
                'responsible' => $reco['responsible'] ?? $project->ugp?->label,
                'due_on' => $reco['due_on'] ?? null,
                'priority' => $reco['priority'] ?? 'normale',
                'status' => 'non_demarree',
            ]);
        }
        Audit::write('cadre.evaluation', $evaluation, null, ['status' => $evaluation->status, 'document_id' => $document?->id]);

        return back()->with('status', $finalize ? 'Évaluation finalisée.' : 'Brouillon d’évaluation enregistré.');
    }

    public function respond(Request $request, CadreEvaluation $evaluation): RedirectResponse
    {
        $access = Access::for($request->user());
        abort_unless($access->hasRole('ugp') && count($access->roleCodes()) === 1, 403);
        abort_unless($access->projects()->whereKey($evaluation->project_id)->exists() && $evaluation->status === 'finalisee', 403);
        $data = $request->validate(['ugp_response' => ['required', 'string', 'max:5000']]);
        $evaluation->update(['ugp_response' => $data['ugp_response']]);
        Audit::write('cadre.response', $evaluation, null, ['ugp_response' => true]);

        return back();
    }

    /** Projects of the scope, each with the people of its UGP (accounts and people recorded on the sheet). */
    private function projects(Access $access): array
    {
        $projects = $access->projects()->with(['ugp:id,label', 'stakeholders'])->orderBy('code')->get(['id', 'code', 'title', 'ugp_id']);

        return $projects->map(fn ($project) => [
            'id' => $project->id,
            'code' => $project->code,
            'title' => $project->title,
            'ugp' => $project->ugp ? ['label' => $project->ugp->label] : null,
            'members' => $this->membersOf($project),
        ])->all();
    }

    /** @return list<array{name: string, role: string}> */
    private function membersOf($project): array
    {
        $accounts = RoleAssignment::query()->with('user:id,name,function,status')
            ->where('role_code', 'ugp')->where('scope_type', 'project')->where('scope_id', $project->id)->get()
            ->filter(fn (RoleAssignment $a) => $a->user?->status === 'active')
            ->map(fn (RoleAssignment $a) => ['name' => $a->user->name, 'role' => $a->user->function ?: 'Membre de l’UGP']);
        $label = $project->ugp?->label;
        $recorded = $project->stakeholders
            ->filter(fn ($s) => $label && $s->organization && (str_contains($label, $s->organization) || str_contains($s->organization, $label)))
            ->map(fn ($s) => ['name' => $s->name, 'role' => $s->role ?: 'Membre de l’UGP']);

        return $accounts->concat($recorded)->unique('name')->values()->all();
    }

    private function canEvaluate(Access $access): bool
    {
        return ! $access->isExternal() && $access->allows('projets', 'M') && ! ($access->hasRole('ugp') && count($access->roleCodes()) === 1);
    }
}
