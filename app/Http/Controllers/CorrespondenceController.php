<?php

namespace App\Http\Controllers;

use App\Models\Correspondence;
use App\Models\CorrespondenceAssignment;
use App\Models\ReferentialItem;
use App\Models\User;
use App\Models\WorkflowInstance;
use App\Services\Mailroom;
use App\Services\Workflows;
use App\Support\Access;
use App\Support\Audit;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/** Module 3 — courriers (CDC § 5.3). Rules live in App\Services\Mailroom. */
class CorrespondenceController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $access = Access::for($user);
        $scope = Mailroom::visible($user);
        $register = in_array($request->query('register'), ['entrant', 'sortant', 'interne', 'moi'], true) ? $request->query('register') : 'entrant';
        $today = now()->toDateString();

        $mails = (clone $scope)->with(['project:id,code', 'type:id,label', 'related:id,number', 'assignments' => fn ($q) => $q->where('active', true)->with('user:id,name')])
            ->when($register === 'moi', fn ($q) => $q->whereHas('assignments', fn ($a) => $a->where('user_id', $user->id)->where('active', true)->whereNull('done_at')))
            ->when($register !== 'moi', fn ($q) => $q->where('direction', $register))
            ->when($request->query('q'), fn ($q, $s) => $q->where(fn ($w) => $w->where('subject', 'like', "%$s%")->orWhere('number', 'like', "%$s%")->orWhere('sender', 'like', "%$s%")->orWhere('recipient', 'like', "%$s%")))
            ->when($request->query('status'), fn ($q, $s) => $q->where('status', $s))
            ->when($request->query('priority'), fn ($q, $s) => $q->where('priority', $s))
            ->when($request->query('project_id'), fn ($q, $id) => $q->where('project_id', $id))
            ->when($request->boolean('late'), fn ($q) => $q->whereHas('assignments', fn ($a) => $a->where('active', true)->whereNull('done_at')->whereDate('due_on', '<', $today)))
            ->latest('id')->paginate(15)->withQueryString()
            ->through(fn (Correspondence $m) => [
                'id' => $m->id, 'number' => $m->number, 'direction' => $m->direction, 'subject' => $m->subject,
                'party' => $m->direction === 'sortant' ? $m->recipient : $m->sender, 'project' => $m->project?->code, 'type' => $m->type?->label,
                'priority' => $m->priority, 'confidential' => $m->confidentiality === 'confidentiel', 'status' => $m->status,
                'date' => ($m->received_on ?? $m->created_at)->toDateString(), 'related' => $m->related?->number,
                'assignees' => $m->assignments->map(fn ($l) => ['name' => $l->user?->name, 'due' => $l->due_on?->toDateString(), 'done' => (bool) $l->done_at])->values(),
                'late' => $m->assignments->contains(fn ($l) => ! $l->done_at && $l->due_on && $l->due_on->toDateString() < $today),
            ]);

        return Inertia::render('courriers/index', [
            'register' => $register,
            'mails' => $mails,
            'dashboard' => Mailroom::dashboard($scope),
            'mine' => (clone $scope)->whereHas('assignments', fn ($a) => $a->where('user_id', $user->id)->where('active', true)->whereNull('done_at'))->count(),
            'filters' => $request->only(['q', 'status', 'priority', 'project_id', 'late']),
            'canCreate' => $access->allows('courriers', 'C'),
            'options' => $this->options($request),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('courriers', 'C'), 403);
        $c = config('dgf.correspondence');
        $data = $request->validate([
            'direction' => ['required', 'in:entrant,sortant,interne'],
            'type_id' => ['nullable', Rule::exists('referential_items', 'id')->where('type', 'type_courrier')],
            'sender' => ['nullable', 'required_if:direction,entrant', 'string', 'max:255'],
            'recipient' => ['nullable', 'required_if:direction,sortant', 'string', 'max:255'],
            'received_on' => ['nullable', 'date', 'before_or_equal:today'],
            'subject' => ['required', 'string', 'max:255'],
            'project_id' => ['nullable', 'exists:projects,id'],
            'related_id' => ['nullable', 'exists:correspondences,id'],
            'folder' => ['nullable', 'string', 'max:255'],
            'priority' => ['required', Rule::in(array_keys($c['priorities']))],
            'confidentiality' => ['required', Rule::in(array_keys($c['confidentiality']))],
            'template' => ['nullable', Rule::in(array_keys($c['templates']))],
            'body' => ['nullable', 'string'],
            'refs' => ['nullable', 'array:'.implode(',', array_keys($c['refs']))],
            'refs.*' => ['nullable', 'string', 'max:120'],
        ]);
        if ($data['project_id'] ?? null) {
            abort_unless(Access::for($request->user())->projects()->whereKey($data['project_id'])->exists(), 404);
        }
        if ($data['related_id'] ?? null) {
            abort_unless(Mailroom::visible($request->user())->whereKey($data['related_id'])->exists(), 404);
        }
        $incoming = $data['direction'] === 'entrant';
        $mail = Correspondence::query()->create([
            ...$data,
            'refs' => array_filter($data['refs'] ?? []) ?: null,
            'body' => ($data['body'] ?? null) ?: (isset($data['template']) ? $c['templates'][$data['template']]['body'] : null),
            'received_on' => $incoming ? ($data['received_on'] ?? now()->toDateString()) : null,
            'number' => Mailroom::number($data['direction']),
            'acknowledged_at' => $incoming ? now() : null,
            'created_by' => $request->user()->id,
        ]);
        if (! $incoming) {
            Workflows::start($mail); // outgoing mail and internal notes go through the visa circuit (COU-08, COU-09)
        }
        Audit::write('correspondence.create', $mail, null, ['number' => $mail->number]);

        return redirect()->route('correspondences.show', $mail)->with('success', "Courrier {$mail->number} enregistré.");
    }

    public function show(Request $request, Correspondence $correspondence): Response
    {
        $this->visible($request, $correspondence);
        $user = $request->user();
        $access = Access::for($user);
        $correspondence->load(['project:id,code,title', 'type:id,label', 'creator:id,name', 'related:id,number,subject,direction', 'replies:id,number,subject,direction,related_id',
            'assignments' => fn ($q) => $q->with(['user:id,name', 'assigner:id,name'])->orderBy('id'),
            'workflow.definition.steps', 'workflow.actions.user:id,name', 'comments.user:id,name']);

        $step = $correspondence->workflow?->definition?->steps?->firstWhere('position', $correspondence->workflow->current_position);
        $canAct = $correspondence->workflow?->status === 'en_cours' && $step && in_array($step->role_code, $access->roleCodes(), true) && $access->allows('courriers', 'V');

        return Inertia::render('courriers/show', [
            'mail' => $correspondence,
            'steps' => $correspondence->workflow?->definition?->steps->map(fn ($s) => ['position' => $s->position, 'role' => config('dgf.roles.'.$s->role_code.'.name', $s->role_code), 'days' => $s->target_days])->values(),
            'users' => User::query()->where('status', 'active')->orderBy('name')->get(['id', 'name']),
            'structures' => CorrespondenceAssignment::query()->whereNotNull('structure')->distinct()->orderBy('structure')->pluck('structure'),
            'canAssign' => $access->allows('courriers', 'M'),
            'canSend' => $correspondence->status === 'valide' && ($access->allows('courriers', 'C') || $access->allows('courriers', 'M')),
            'canValidate' => $canAct,
            'myLines' => $correspondence->assignments->where('user_id', $user->id)->where('active', true)->whereNull('done_at')->pluck('id')->values(),
            'waitingFor' => $correspondence->workflow?->status === 'en_cours' && ! $canAct ? config('dgf.roles.'.$step?->role_code.'.name') : null,
            'labels' => config('dgf.correspondence'),
        ]);
    }

    public function assign(Request $request, Correspondence $correspondence): RedirectResponse
    {
        $this->visible($request, $correspondence);
        abort_unless(Access::for($request->user())->allows('courriers', 'M'), 403);
        $data = $request->validate([
            'user_ids' => ['required', 'array', 'min:1'],
            'user_ids.*' => ['integer', Rule::exists('users', 'id')->where('status', 'active')],
            'structure' => ['nullable', 'string', 'max:120'],
            'instruction' => ['nullable', 'string', 'max:2000'],
            'due_on' => ['nullable', 'date', 'after_or_equal:today'],
        ]);
        Mailroom::assign($correspondence, $request->user(), $data['user_ids'], $data['structure'] ?? null, $data['instruction'] ?? null, $data['due_on'] ?? null);

        return back()->with('success', 'Imputation enregistrée.');
    }

    public function reassign(Request $request, CorrespondenceAssignment $assignment): RedirectResponse
    {
        $this->visible($request, $assignment->correspondence);
        abort_unless(Access::for($request->user())->allows('courriers', 'M'), 403);
        $data = $request->validate([
            'user_id' => ['required', 'integer', Rule::exists('users', 'id')->where('status', 'active')],
            'reason' => ['required', 'string', 'max:1000'],
        ]);
        Mailroom::reassign($assignment, $request->user(), (int) $data['user_id'], $data['reason']);

        return back()->with('success', 'Courrier réaffecté ; l’historique est conservé.');
    }

    public function complete(Request $request, CorrespondenceAssignment $assignment): RedirectResponse
    {
        $this->visible($request, $assignment->correspondence);
        abort_unless($assignment->user_id === $request->user()->id || Access::for($request->user())->allows('courriers', 'M'), 403);
        $data = $request->validate(['note' => ['nullable', 'string', 'max:2000']]);
        Mailroom::complete($assignment, $request->user(), $data['note'] ?? null);

        return back()->with('success', 'Traitement enregistré.');
    }

    public function act(Request $request, WorkflowInstance $workflow): RedirectResponse
    {
        $data = $request->validate([
            'action' => ['required', 'in:valider,rejeter,retourner'],
            'reason' => ['nullable', 'string'],
        ]);
        Workflows::act($workflow, $request->user(), $data['action'], $data['reason'] ?? null);

        return back();
    }

    public function send(Request $request, Correspondence $correspondence): RedirectResponse
    {
        $this->visible($request, $correspondence);
        $access = Access::for($request->user());
        abort_unless($access->allows('courriers', 'C') || $access->allows('courriers', 'M'), 403);
        $data = $request->validate([
            'dispatch_mode' => ['required', Rule::in(array_keys(config('dgf.correspondence.dispatch_modes')))],
            'dispatch_reference' => ['nullable', 'string', 'max:120'],
            'recipient' => ['nullable', 'string', 'max:255'],
        ]);
        Mailroom::send($correspondence, $data['dispatch_mode'], $data['dispatch_reference'] ?? null, $data['recipient'] ?? null);

        return back()->with('success', 'Envoi enregistré.');
    }

    /** COU-01: printable acknowledgment of receipt of an incoming mail. */
    public function receipt(Request $request, Correspondence $correspondence)
    {
        $this->visible($request, $correspondence);
        abort_unless($correspondence->direction === 'entrant', 404);

        return view('correspondence.receipt', ['mail' => $correspondence->load('type'), 'refs' => config('dgf.correspondence.refs')]);
    }

    private function visible(Request $request, Correspondence $mail): void
    {
        abort_unless(Mailroom::visible($request->user())->whereKey($mail->id)->exists(), 404);
    }

    private function options(Request $request): array
    {
        $c = config('dgf.correspondence');

        return [
            'statuses' => $c['statuses'], 'priorities' => $c['priorities'], 'confidentiality' => $c['confidentiality'], 'refs' => $c['refs'],
            'templates' => collect($c['templates'])->map(fn ($t) => $t['label']),
            'types' => ReferentialItem::query()->where('type', 'type_courrier')->orderBy('label')->get(['id', 'label']),
            'projects' => Access::for($request->user())->projects()->orderBy('code')->get(['id', 'code']),
            'related' => Mailroom::visible($request->user())->latest('id')->limit(60)->get(['id', 'number', 'subject']),
        ];
    }
}
