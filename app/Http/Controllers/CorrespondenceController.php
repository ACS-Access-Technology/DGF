<?php

namespace App\Http\Controllers;

use App\Models\Correspondence;
use App\Models\ReferentialItem;
use App\Models\User;
use App\Models\WorkflowInstance;
use App\Notifications\DgfNotice;
use App\Services\Workflows;
use App\Support\Access;
use App\Support\Audit;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class CorrespondenceController extends Controller
{
    public function index(Request $request): Response
    {
        $projects = Access::for($request->user())->projects()->pluck('id');
        $mails = Correspondence::query()
            ->with(['project', 'assignments.user'])
            ->where(function ($query) use ($projects) {
                $query->whereIn('project_id', $projects)->orWhereNull('project_id');
            })
            ->when($request->query('q'), fn ($query, $q) => $query->where('subject', 'like', "%{$q}%")->orWhere('number', 'like', "%{$q}%"))
            ->when($request->query('status'), fn ($query, $status) => $query->where('status', $status))
            ->when($request->query('direction'), fn ($query, $direction) => $query->where('direction', $direction))
            ->latest()
            ->paginate(20)
            ->withQueryString();

        return Inertia::render('courriers/index', [
            'mails' => $mails,
            'filters' => $request->only(['q', 'status', 'direction']),
            'canCreate' => Access::for($request->user())->allows('courriers', 'C'),
            'stats' => [
                'attente' => Correspondence::query()->whereIn('status', ['enregistre', 'impute'])->count(),
                'circuit' => Correspondence::query()->where('status', 'en_circuit')->count(),
                'clos' => Correspondence::query()->whereIn('status', ['valide', 'clos'])->count(),
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('courriers', 'C'), 403);
        $data = $request->validate([
            'direction' => ['required', 'in:entrant,sortant,interne'],
            'sender' => ['nullable', 'string'],
            'subject' => ['required', 'string'],
            'project_id' => ['nullable', 'exists:projects,id'],
            'priority' => ['required', 'in:normale,urgente'],
            'confidentiality' => ['required', 'in:standard,confidentiel'],
            'body' => ['nullable', 'string'],
            'type_id' => ['nullable', 'exists:referential_items,id'],
            'refs' => ['nullable', 'array'],
        ]);
        if ($data['project_id']) {
            abort_unless(Access::for($request->user())->projects()->whereKey($data['project_id'])->exists(), 404);
        }
        $mail = Correspondence::query()->create([
            ...$data,
            'number' => $this->number($data['direction']),
            'acknowledged_at' => $data['direction'] === 'entrant' ? now() : null,
        ]);
        if ($data['direction'] === 'sortant') {
            Workflows::start($mail);
        }
        Audit::write('correspondence.create', $mail, null, ['number' => $mail->number]);

        return redirect()->route('correspondences.show', $mail);
    }

    public function show(Request $request, Correspondence $correspondence): Response
    {
        $this->visible($request, $correspondence);
        $correspondence->load(['project', 'assignments.user', 'workflow.definition.steps', 'workflow.actions.user', 'comments.user', 'type']);

        $access = Access::for($request->user());
        $step = $correspondence->workflow?->definition?->steps?->firstWhere('position', $correspondence->workflow->current_position);
        $canAct = $correspondence->workflow?->status === 'en_cours'
            && $step
            && in_array($step->role_code, $access->roleCodes(), true)
            && $access->allows('courriers', 'V');

        return Inertia::render('courriers/show', [
            'mail' => $correspondence,
            'users' => User::query()->where('status', 'active')->orderBy('name')->get(['id', 'name']),
            'types' => ReferentialItem::query()->where('type', 'type_courrier')->get(['id', 'label']),
            'projects' => $access->projects()->orderBy('code')->get(['id', 'code', 'title']),
            'canUpdate' => $access->allows('courriers', 'M'),
            'canValidate' => $canAct,
            'waitingFor' => $correspondence->workflow?->status === 'en_cours' && ! $canAct
                ? config('dgf.roles.'.$step?->role_code.'.name')
                : null,
        ]);
    }

    public function assign(Request $request, Correspondence $correspondence): RedirectResponse
    {
        $this->visible($request, $correspondence);
        abort_unless(Access::for($request->user())->allows('courriers', 'M'), 403);
        $data = $request->validate([
            'user_id' => ['required', 'exists:users,id'],
            'instruction' => ['nullable', 'string'],
            'due_on' => ['nullable', 'date'],
        ]);
        $correspondence->assignments()->update(['active' => false]);
        $correspondence->assignments()->create([...$data, 'active' => true]);
        $correspondence->update(['status' => 'impute']);
        User::query()->find($data['user_id'])?->notify(new DgfNotice('Imputation', 'Un courrier vous a été imputé.', '/courriers/'.$correspondence->id));
        Audit::write('correspondence.assign', $correspondence, null, $data);

        return back();
    }

    public function act(Request $request, WorkflowInstance $workflow): RedirectResponse
    {
        $data = $request->validate([
            'action' => ['required', 'in:valider,rejeter,retourner,reaffecter'],
            'reason' => ['nullable', 'string'],
            'reassigned_to' => ['nullable', 'exists:users,id'],
        ]);
        Workflows::act($workflow, $request->user(), $data['action'], $data['reason'] ?? null, $data['reassigned_to'] ?? null);

        return back();
    }

    public function send(Request $request, Correspondence $correspondence): RedirectResponse
    {
        $this->visible($request, $correspondence);
        abort_unless($correspondence->status === 'valide', 422);
        $correspondence->update(['status' => 'clos', 'sent_at' => now()]);
        Audit::write('correspondence.send', $correspondence);

        return back();
    }

    private function visible(Request $request, Correspondence $mail): void
    {
        if ($mail->project_id) {
            abort_unless(Access::for($request->user())->projects()->whereKey($mail->project_id)->exists(), 404);
        }
    }

    private function number(string $direction): string
    {
        $prefix = match ($direction) {
            'entrant' => 'E',
            'sortant' => 'S',
            default => 'I',
        };
        $year = now()->year;
        $sequence = Correspondence::withTrashed()->where('number', 'like', "COU-{$prefix}-{$year}-%")->count() + 1;

        return sprintf('COU-%s-%d-%05d', $prefix, $year, $sequence);
    }
}
