<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\ClosureCheck;
use App\Models\CounterpartLine;
use App\Models\Disbursement;
use App\Models\FinancingAgreement;
use App\Models\Market;
use App\Models\MarketBlockage;
use App\Models\Parameter;
use App\Models\PrecedentCondition;
use App\Models\Project;
use App\Models\ProjectStep;
use App\Models\Recommendation;
use App\Models\StatusRequest;
use App\Models\User;
use App\Notifications\DgfNotice;
use App\Services\ExpenditureCircuit;
use App\Services\Ged;
use App\Services\ProjectRules;
use App\Services\Rates;
use App\Services\Steps;
use App\Support\Access;
use App\Support\Audit;
use App\Support\Money;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Transverse screens of the merged project modules (owner decision of 26/11/2026): preparation and start-up,
 * financing and expenditure, procurement execution, deadlines and closure, recommendations. Every list starts from the
 * user's data scope; every action re-checks the matrix right (specifications 01 and 02).
 */
class ProjectModuleController extends Controller
{
    private function scope(Request $request)
    {
        return Access::for($request->user())->projects();
    }

    private function can(Request $request, string $module, string $right): bool
    {
        return Access::for($request->user())->allows($module, $right);
    }

    /* ---------------------------------------------------------------- Suivi des étapes */

    /**
     * Every project of the scope against the seven life-cycle steps (owner request of 30/11/2026): progress of each step,
     * and the open activities by urgency so that the actor in charge is reminded before the delay.
     */
    public function steps(Request $request): Response
    {
        $projects = $this->scope($request)->where('status', '!=', 'cloture')->orderBy('code')->get(['id', 'code', 'title', 'status', 'is_demo']);
        $projects->each(fn (Project $p) => Steps::ensure($p));
        $steps = ProjectStep::query()->whereIn('project_id', $projects->pluck('id'))->orderBy('phase')->orderBy('position')->get()->groupBy('project_id');
        $today = now()->startOfDay();
        $order = ['retard' => 0, 'proche' => 1, 'a_venir' => 2, 'sans' => 3];
        $access = Access::for($request->user());

        return Inertia::render('projets/modules/etapes', [
            'phases' => collect(config('dgf.phases'))->map(fn ($p) => ['key' => $p['key'], 'label' => $p['label']]),
            'actors' => collect(config('dgf.step_actors'))->map(fn ($a) => $a['label']),
            'statuses' => Steps::STATUSES,
            'notice' => Steps::notice(),
            'projects' => $projects->map(function (Project $p) use ($steps, $today) {
                $current = ProjectRules::phaseIndex($p);
                $rows = ($steps[$p->id] ?? collect())->map(fn (ProjectStep $s) => Steps::row($s, $today));

                return [
                    'id' => $p->id, 'code' => $p->code, 'title' => $p->title, 'status' => $p->status, 'current' => $current,
                    'cells' => collect(range(0, 6))->map(fn ($i) => [
                        'total' => $rows->where('phase', $i)->count(),
                        'done' => $rows->where('phase', $i)->where('state', 'fait')->count(),
                        'late' => $rows->where('phase', $i)->where('state', 'retard')->count(),
                        'soon' => $rows->where('phase', $i)->where('state', 'proche')->count(),
                    ]),
                ];
            })->values(),
            'open' => $projects->flatMap(fn (Project $p) => ($steps[$p->id] ?? collect())->filter->isOpen()
                ->map(fn (ProjectStep $s) => Steps::row($s, $today, $access) + ['project' => ['id' => $p->id, 'code' => $p->code, 'title' => $p->title]]))
                // only the activities of the current step and before, or dated ones: later steps are not due yet
                ->filter(fn ($r) => $r['dueOn'] || $r['phase'] <= ProjectRules::phaseIndex($projects->firstWhere('id', $r['project']['id'])))
                // a step already validated can no longer be modified (owner request of 01/12/2026)
                ->sortBy(fn ($r) => [$order[$r['state']] ?? 9, $r['dueOn'] ?? '9999', $r['project']['code']])->values(),
            // planning (actor, deadline, not applicable) stays with the DSEPPP; the actors declare their own activities (Q40)
            'canUpdate' => ! $access->isExternal() && $access->allows('projets', 'M'),
            'canRemind' => ! $access->isExternal(),
        ]);
    }

    public function updateStep(Request $request, ProjectStep $step): RedirectResponse
    {
        $access = Access::for($request->user());
        abort_unless(! $access->isExternal() && $access->allows('projets', 'M') && $this->scope($request)->whereKey($step->project_id)->exists(), 403);
        // owner request of 01/12/2026: a step already validated or past is locked
        abort_if(Steps::isLocked($step), 422, 'Cette étape est déjà validée ou passée : elle ne peut plus être modifiée.');
        abort_if(Steps::isGated($step), 422, 'Cette étape s’ouvre quand la précédente est validée.');
        $data = $request->validate([
            'actor' => ['nullable', 'in:'.implode(',', array_keys(config('dgf.step_actors')))],
            'responsible' => ['nullable', 'string', 'max:255'],
            'due_on' => ['nullable', 'date'],
            'not_applicable' => ['nullable', 'boolean'],
        ]);
        // Q38 / Q40: « done » comes only from a declaration with its proof (completeStep); here, not applicable or back to open
        $notApplicable = (bool) ($data['not_applicable'] ?? false);
        unset($data['not_applicable']);
        if ($notApplicable || $step->status === 'non_applicable') {
            $data['status'] = Steps::statusFor($step, $notApplicable ? null : $step->done_on?->toDateString(), $notApplicable);
        }
        $before = $step->only(array_keys($data));
        $step->update($data);
        Audit::write('step.update', $step, $before, $data);
        if ($step->isOpen() && ($step->wasChanged('due_on') || $step->wasChanged('actor'))) {
            Steps::notifyAssigned($step->fresh('project'));
        }
        ProjectRules::advance($step->project);

        return back();
    }

    /** The actor (or the DSEPPP in its place) declares the activity done, the supporting document being mandatory (Q40). */
    public function completeStep(Request $request, ProjectStep $step): RedirectResponse
    {
        abort_if(Steps::isGated($step), 422, 'Cette étape s’ouvre quand la précédente est validée.');
        abort_unless(Steps::canAct($step, Access::for($request->user())), 403);
        $data = $request->validate([
            'done_on' => ['required', 'date', 'before_or_equal:today'],
            'file' => ['required', 'file', 'max:20480', 'mimes:pdf,doc,docx,xls,xlsx,png,jpg,jpeg'],
        ], ['file.required' => 'Joignez le justificatif de l’activité réalisée.']);
        Steps::complete($step, $data['done_on'], $request->file('file'), $request->user());

        return back()->with('success', "« {$step->label} » réalisée : justificatif classé dans la GED du projet.");
    }

    /** PROJECT_BASELINE § 4: « Relancer l'acteur » is the DSEPPP / DGF action. */
    public function remindStep(Request $request, ProjectStep $step): RedirectResponse
    {
        $access = Access::for($request->user());
        abort_unless($access->projects()->whereKey($step->project_id)->exists(), 404);
        abort_if($access->isExternal(), 403);
        abort_unless($step->isOpen(), 422);
        // owner request of 01/12/2026: no reminder on a step already validated or past
        abort_if(Steps::isLocked($step) || Steps::isGated($step), 422);
        $sent = Steps::remind($step);

        return back()->with('success', 'Relance envoyée'.($sent->isNotEmpty() ? ' à '.$sent->pluck('name')->join(', ', ' et ') : '').'.');
    }

    /* ---------------------------------------------------------------- Préparation et démarrage */

    public function maturity(Request $request): Response
    {
        $maxAge = Parameter::number('etude_anciennete_ans');
        $projects = $this->scope($request)->whereIn('status', [...ProjectRules::PRE_SIGNATURE, 'signe'])->with('ministry:id,label')->orderBy('code')->get();

        return Inertia::render('projets/modules/maturite', [
            'editable' => ProjectRules::fieldPoints(Access::for($request->user())),
            'statuses' => ProjectRules::READINESS_STATUSES,
            'maxAge' => $maxAge,
            'rows' => $projects->map(function (Project $p) use ($maxAge) {
                $file = ProjectRules::readiness($p);
                $oldest = collect($file['studies'])->filter()->min();

                return [
                    'id' => $p->id, 'code' => $p->code, 'title' => $p->title, 'status' => $p->status, 'ministry' => $p->ministry?->label,
                    ...$file,
                    'oldest' => $oldest,
                    'outdated' => $maxAge && $oldest && Carbon::parse($oldest)->addYears((int) $maxAge)->isPast(),
                ];
            }),
        ]);
    }

    public function updateMaturity(Request $request, Project $project): RedirectResponse
    {
        abort_unless($this->scope($request)->whereKey($project->id)->exists(), 403);
        $data = $request->validate([
            // the ministry updates the field formalities only (ProjectRules::fieldPoints)
            'key' => ['required', 'in:'.implode(',', ProjectRules::fieldPoints(Access::for($request->user())) ?: ['-'])],
            'responsible' => ['nullable', 'string', 'max:255'],
            'date' => ['nullable', 'date', 'before_or_equal:today'],
            'document_id' => ['nullable', Rule::exists('documents', 'id')->where('project_id', $project->id)],
            'file' => ['nullable', 'file', 'max:20480'],
        ]);
        if ($request->hasFile('file')) {
            $document = Ged::store($project, $request->file('file'), $request->user(), [
                'category' => 'Documents_projets',
                'title' => 'Justificatif – '.($project->maturity['points'][$data['key']]['label'] ?? $data['key']),
            ], 'V1');
            $data['document_id'] = $document->id;
        }
        unset($data['file']);
        // owner request of 02/12/2026: the status is never chosen; a point is validated by its date and its supporting document
        $data['status'] = ! empty($data['date']) && ! empty($data['document_id']) ? 'valide' : (! empty($data['date']) || ! empty($data['responsible']) ? 'en_cours' : 'a_faire');
        if (! empty($data['date']) && empty($data['document_id'])) {
            throw \Illuminate\Validation\ValidationException::withMessages(['file' => 'Un justificatif est obligatoire pour valider ce point.']);
        }
        $m = $project->maturity ?? [];
        $m['points'][$data['key']] = collect($data)->except('key')->all();
        $project->update(['maturity' => $m]);
        Audit::write('project.maturity', $project, null, $data);
        ProjectRules::advance($project);

        return back();
    }

    /** Dates of the studies (APS, APD, DAO) and of the EIES (sent, validated): they drive alerts A14 and A19. */
    public function updateStudies(Request $request, Project $project): RedirectResponse
    {
        abort_unless($this->can($request, 'projets', 'M') && $this->scope($request)->whereKey($project->id)->exists(), 403);
        $date = ['nullable', 'date', 'before_or_equal:today'];
        $data = $request->validate(['aps' => $date, 'apd' => $date, 'dao' => $date, 'eies_sent_on' => $date, 'eies_validated_on' => [...$date, 'after_or_equal:eies_sent_on']]);
        $m = $project->maturity ?? [];
        $m['studies'] = ['aps' => $data['aps'] ?? null, 'apd' => $data['apd'] ?? null, 'dao' => $data['dao'] ?? null];
        $m['eies'] = ['sent_on' => $data['eies_sent_on'] ?? null, 'validated_on' => $data['eies_validated_on'] ?? null];
        $project->update(['maturity' => $m]);
        Audit::write('project.studies', $project, null, $data);

        return back();
    }

    public function entryIntoForce(Request $request): Response
    {
        $target = Parameter::number('mise_en_vigueur_cible_jours');
        $agreements = FinancingAgreement::query()->where('is_counterpart', false)->whereIn('project_id', $this->scope($request)->select('id'))
            ->with(['project:id,code,title,status', 'donor:id,label', 'conditions'])->get()->sortBy('project.code');
        $today = now()->startOfDay();

        return Inertia::render('projets/modules/mise-en-vigueur', [
            'target' => $target,
            'categories' => collect(ProjectRules::CONDITIONS)->map(fn ($c) => $c[0]),
            'rows' => $agreements->map(fn (FinancingAgreement $a) => [
                'id' => $a->id, 'reference' => $a->reference, 'donor' => $a->donor?->label, 'project' => $a->project,
                'signedOn' => $a->signed_on?->toDateString(), 'effectiveOn' => $a->effective_on?->toDateString(),
                'delay' => $a->signed_on ? $a->signed_on->diffInDays($a->effective_on ?? $today) : null,
                'conditions' => $a->conditions->sortBy('category')->values()->map(fn (PrecedentCondition $c) => [
                    'id' => $c->id, 'category' => $c->category, 'title' => $c->title, 'responsible' => $c->responsible,
                    'dueOn' => $c->due_on?->toDateString(), 'status' => $c->status, 'satisfiedOn' => $c->satisfied_on?->toDateString(),
                    'late' => $c->due_on && $c->due_on->lt($today) && ! in_array($c->status, ['satisfaite', 'levee', 'non_applicable'], true),
                ]),
                'satisfied' => $a->conditions->whereIn('status', ['satisfaite', 'levee', 'non_applicable'])->count(),
            ])->values(),
            'canUpdate' => $this->can($request, 'projets', 'M'),
        ]);
    }

    public function updateCondition(Request $request, PrecedentCondition $condition): RedirectResponse
    {
        $projectId = $condition->agreement?->project_id;
        abort_unless($this->can($request, 'projets', 'M') && $this->scope($request)->whereKey($projectId)->exists(), 403);
        $data = $request->validate([
            'satisfied_on' => ['nullable', 'date', 'before_or_equal:today'],
            'not_applicable' => ['nullable', 'boolean'],
            'responsible' => ['nullable', 'string', 'max:255'],
            'due_on' => ['nullable', 'date'],
        ]);
        // owner request of 02/12/2026: the status follows the data, it is never chosen
        $data['status'] = match (true) {
            (bool) ($data['not_applicable'] ?? false) => 'non_applicable',
            ! empty($data['satisfied_on']) => 'satisfaite',
            ! empty($data['due_on']) => 'en_cours',
            default => 'a_faire',
        };
        unset($data['not_applicable']);
        $locked = in_array($condition->status, ['satisfaite', 'levee'], true);
        if ($locked && $data['status'] !== 'satisfaite') {
            $request->validate(['proof' => ['required', 'file', 'max:'.config('dgf.max_upload_kb')]]);
            $project = $condition->agreement->project;
            $document = \App\Services\Ged::store($project, $request->file('proof'), $request->user(), [
                'category' => 'Documents_projets',
                'title' => 'Justificatif — '.$condition->title,
            ], 'V1');
            $condition->document_id = $document->id;
        }
        $before = $condition->only(['status', 'satisfied_on', 'responsible', 'due_on', 'document_id']);
        $condition->update([
            'status' => $data['status'],
            'satisfied_on' => $data['status'] === 'satisfaite' ? $data['satisfied_on'] : null,
            'responsible' => $data['responsible'] ?? null,
            'due_on' => $data['due_on'] ?? null,
            'document_id' => $condition->document_id,
        ]);
        Audit::write('condition.update', $condition, $before, $data);

        return back();
    }

    /* ---------------------------------------------------------------- Financement et dépense */

    public function expenditure(Request $request): Response
    {
        $roles = Access::for($request->user())->roleCodes();
        $files = ExpenditureCircuit::files($this->scope($request)->pluck('id'))
            // Q38: only the actor holding the step in progress records its passage
            ->map(fn ($f) => [...$f, 'canRecord' => $f['pending'] !== null && array_intersect($roles, ExpenditureCircuit::rolesFor($f['pending']['actor'])) !== []])
            ->sortBy(fn ($f) => [$f['pending']['late'] ?? false ? 0 : 1, $f['status'] === 'en_cours' ? 0 : 1, $f['reference']])->values();
        $paid = $files->where('status', 'paye');

        return Inertia::render('projets/modules/circuit-depense', [
            'files' => $files,
            'counters' => [
                'followed' => $files->count(),
                'late' => $files->filter(fn ($f) => $f['pending']['late'] ?? false)->count(),
                'paidThisMonth' => $paid->filter(fn ($f) => $f['paidOn'] && str_starts_with($f['paidOn'], now()->format('Y-m')))->count(),
                'averageDays' => $paid->count() ? (int) round($paid->avg('totalDays')) : null,
            ],
            'steps' => ['national' => ExpenditureCircuit::steps('national')->values(), 'ptf' => ExpenditureCircuit::steps('ptf')->values()],
            'projects' => $this->scope($request)->orderBy('code')->get(['id', 'code', 'title']),
            'canOpen' => $this->can($request, 'projets', 'M') || Access::for($request->user())->hasRole('acteur_depense'),
        ]);
    }

    public function openFile(Request $request): RedirectResponse
    {
        abort_unless($this->can($request, 'projets', 'M') || Access::for($request->user())->hasRole('acteur_depense'), 403);
        $data = $request->validate([
            'project_id' => ['required', 'integer'], 'reference' => ['required', 'string', 'max:40'], 'object' => ['required', 'string', 'max:255'],
            'amount_xof' => ['required', 'numeric', 'min:1'], 'circuit' => ['required', 'in:national,ptf'], 'date' => ['required', 'date', 'before_or_equal:today'],
        ]);
        abort_unless($this->scope($request)->whereKey($data['project_id'])->exists(), 403);
        ExpenditureCircuit::open($data['project_id'], $data['reference'], $data['object'], (string) $data['amount_xof'], $data['circuit'], $data['date'], $request->user()->id);
        Audit::write('expenditure.open', null, null, $data);

        return back();
    }

    public function recordStep(Request $request): RedirectResponse
    {
        abort_unless($this->can($request, 'projets', 'M') || Access::for($request->user())->hasRole('acteur_depense'), 403);
        $data = $request->validate([
            'project_id' => ['required', 'integer'], 'reference' => ['required', 'string'], 'date' => ['required', 'date', 'before_or_equal:today'],
            'outcome' => ['required', 'in:franchie,differee,rejetee'], 'note' => ['nullable', 'required_unless:outcome,franchie', 'string', 'max:1000'],
        ]);
        abort_unless($this->scope($request)->whereKey($data['project_id'])->exists(), 403);
        ExpenditureCircuit::record($data['reference'], $data['project_id'], $data['date'], $data['outcome'], $data['note'] ?? null, $request->user()->id, Access::for($request->user())->roleCodes());
        Audit::write('expenditure.step', null, null, $data);

        return back();
    }

    /** « Relancer » on a project whose counterpart is short: the officer, the project unit and the ministry are told, with the figures. */
    public function remindCounterpart(Request $request, Project $project): RedirectResponse
    {
        $access = Access::for($request->user());
        abort_unless(! $access->isExternal() && $this->scope($request)->whereKey($project->id)->exists(), 403);
        $year = (int) $request->validate(['year' => ['required', 'integer']])['year'];
        $lines = CounterpartLine::query()->where('project_id', $project->id)->where('year', $year)->get();
        $gap = (float) $lines->sum('need_xof') - (float) $lines->sum('budgeted_xof');
        abort_if($gap <= 0, 422, 'Aucun écart de contrepartie sur ce projet.');
        $recipients = User::query()->where('status', 'active')->whereHas('assignments', fn ($q) => $q
            ->where(fn ($q) => $q->where('scope_type', 'project')->where('scope_id', $project->id))
            ->orWhere(fn ($q) => $q->where('role_code', 'ministere')->where('scope_type', 'ministry')->where('scope_id', $project->ministry_id)))
            ->where('id', '!=', $request->user()->id)->get()->push($project->responsible)->filter()->unique('id');
        $message = sprintf('Contrepartie %d : %s FCFA de besoin non inscrit au budget. Merci d’inscrire ou de mobiliser le montant manquant.', $year, number_format($gap, 0, ',', ' '));
        $recipients->each(fn ($u) => $u->notify(new DgfNotice("Relance contrepartie : {$project->code}", $message, '/exonerations/contrepartie')));
        Audit::write('counterpart.remind', $project, null, ['year' => $year, 'gap' => $gap, 'notified' => $recipients->pluck('name')->values()->all()]);

        return back();
    }

    public function counterpart(Request $request): Response
    {
        $year = (int) ($request->query('annee') ?: now()->year);
        $projects = $this->scope($request)->with('ministry:id,label')->orderBy('code')->get(['id', 'code', 'title', 'ministry_id']);
        $lines = CounterpartLine::query()->whereIn('project_id', $projects->pluck('id'))->where('year', $year)->orderBy('month')->get()->groupBy('project_id');
        $rate = fn ($a, $b) => $b > 0 ? round($a / $b * 100, 1) : null;
        $rows = $projects->map(function (Project $p) use ($lines, $rate) {
            $l = $lines->get($p->id, collect());
            $need = (float) $l->sum('need_xof');
            $budgeted = (float) $l->sum('budgeted_xof');
            $mobilized = (float) $l->sum('mobilized_xof');

            return [
                'id' => $p->id, 'code' => $p->code, 'title' => $p->title, 'ministry' => $p->ministry?->label,
                'need' => $need, 'budgeted' => $budgeted, 'mobilized' => $mobilized, 'gap' => $need - $budgeted, 'gapPct' => $need > 0 ? round(($need - $budgeted) / $need * 100, 1) : null,
                'registrationRate' => $rate($budgeted, $need), 'mobilizationRate' => $rate($mobilized, $budgeted),
                'months' => $l->map(fn ($m) => ['month' => $m->month, 'need' => (float) $m->need_xof, 'budgeted' => (float) $m->budgeted_xof, 'mobilized' => (float) $m->mobilized_xof])->values(),
            ];
        })->filter(fn ($r) => $r['need'] > 0 || $r['budgeted'] > 0)->sortByDesc('gap')->values();

        return Inertia::render('projets/modules/contrepartie', [
            'canRemind' => ! Access::for($request->user())->isExternal(),
            'year' => $year,
            'rows' => $rows,
            'totals' => [
                'need' => $rows->sum('need'), 'budgeted' => $rows->sum('budgeted'), 'mobilized' => $rows->sum('mobilized'),
                'registrationRate' => $rate($rows->sum('budgeted'), $rows->sum('need')), 'mobilizationRate' => $rate($rows->sum('mobilized'), $rows->sum('budgeted')),
                'inGap' => $rows->where('gap', '>', 0)->count(),
            ],
            'projects' => $projects->map->only(['id', 'code', 'title']),
            'canUpdate' => $this->can($request, 'exonerations', 'M') || $this->can($request, 'exonerations', 'C'),
        ]);
    }

    public function saveCounterpart(Request $request): RedirectResponse
    {
        abort_unless($this->can($request, 'exonerations', 'M') || $this->can($request, 'exonerations', 'C'), 403);
        $data = $request->validate([
            'project_id' => ['required', 'integer'], 'year' => ['required', 'integer', 'min:2000', 'max:2100'], 'month' => ['required', 'integer', 'between:1,12'],
            'need_xof' => ['required', 'numeric', 'min:0'], 'budgeted_xof' => ['required', 'numeric', 'min:0'], 'mobilized_xof' => ['required', 'numeric', 'min:0'],
        ]);
        abort_unless($this->scope($request)->whereKey($data['project_id'])->exists(), 403);
        $line = CounterpartLine::query()->updateOrCreate(['project_id' => $data['project_id'], 'year' => $data['year'], 'month' => $data['month']], $data);
        Audit::write('counterpart.save', $line, null, $data);

        return back();
    }

    /* ---------------------------------------------------------------- Marchés : suivi de l'exécution */

    public function marketExecution(Request $request): Response
    {
        $access = Access::for($request->user());
        $threshold = Parameter::number('marche_ecart_points');
        $markets = Market::query()->whereIn('project_id', $this->scope($request)->select('id'))
            ->with(['project:id,code,title', 'blockages' => fn ($q) => $q->with(['reporter:id,name', 'document:id,title'])->latest(), 'visits' => fn ($q) => $q->with('recommendations:id,mission_id,label')->latest('starts_on')])
            ->where(fn ($q) => $q->where('stage', 'execution')->orWhereNotNull('service_order_on'))->get();

        return Inertia::render('projets/modules/suivi-marches', [
            'threshold' => $threshold,
            // most late first (largest delay / works gap), markets without figures last
            'rows' => $markets->map(fn (Market $m) => [
                'id' => $m->id, 'reference' => $m->reference, 'title' => $m->title, 'project' => $m->project, 'contractor' => $m->contractor,
                ...$m->execution($threshold),
                'serviceOrderOn' => $m->service_order_on?->toDateString(), 'contractDays' => $m->contract_days,
                'amendments' => ['count' => $m->amendments_count, 'amount' => $m->amendments_xof !== null ? (float) $m->amendments_xof : null, 'reason' => $m->amendment_reason],
                'reserves' => $m->reserves, 'reservesLiftedOn' => $m->reserves_lifted_on?->toDateString(),
                'localSme' => $m->local_sme, 'advance' => $m->advance_received, 'guarantees' => $m->guarantees_received, 'paid' => $m->paid_xof !== null ? (float) $m->paid_xof : null,
                'blockages' => $m->blockages->map(fn ($b) => [
                    'id' => $b->id, 'kind' => $b->kind, 'description' => $b->description, 'status' => $b->status, 'resolution' => $b->resolution,
                    'reporter' => $b->reporter?->name, 'reportedOn' => $b->created_at->toDateString(), 'document' => $b->document,
                ]),
                'visits' => $m->visits->map(fn ($v) => [
                    'id' => $v->id, 'object' => $v->object, 'startsOn' => $v->starts_on->toDateString(), 'status' => $v->status, 'dseppp' => $v->dseppp_associated,
                    'report' => $v->report, 'photos' => $v->photos ?? [], 'recommendations' => $v->recommendations->pluck('label'),
                ]),
            ])->sortByDesc(fn ($r) => $r['gap'] ?? -INF)->values(),
            'kinds' => MarketBlockage::KINDS,
            'canUpdate' => $access->allows('marches', 'M'),
            'canReport' => $access->hasRole('ugp'),
            'canLift' => ! $access->isExternal() && $access->allows('projets', 'M'),
            'canVisit' => $access->hasRole('ugp') || $access->allows('missions', 'C'),
        ]);
    }

    public function updateMarketExecution(Request $request, Market $market): RedirectResponse
    {
        abort_unless($this->can($request, 'marches', 'M') && $this->scope($request)->whereKey($market->project_id)->exists(), 403);
        $data = $request->validate([
            'service_order_on' => ['nullable', 'date'], 'contract_days' => ['nullable', 'integer', 'min:1'], 'physical_rate' => ['nullable', 'numeric', 'between:0,100'],
            'paid_xof' => ['nullable', 'numeric', 'min:0'], 'amendments_count' => ['nullable', 'integer', 'min:0'], 'amendments_xof' => ['nullable', 'numeric'],
            'amendment_reason' => ['nullable', 'string', 'max:255'], 'reserves' => ['nullable', 'string'], 'reserves_lifted_on' => ['nullable', 'date'],
            'local_sme' => ['boolean'], 'advance_received' => ['boolean'], 'guarantees_received' => ['boolean'],
        ]);
        $before = $market->only(array_keys($data));
        $market->update([...$data, 'amendments_count' => $data['amendments_count'] ?? 0]);
        Audit::write('market.execution', $market, $before, $data);

        return back();
    }

    /* ---------------------------------------------------------------- Échéances et clôture */

    public function deadlines(Request $request): Response
    {
        $today = now()->startOfDay();
        $agreements = FinancingAgreement::query()->where('is_counterpart', false)->whereNotNull('disbursement_deadline')
            ->whereIn('project_id', $this->scope($request)->where('status', '!=', 'cloture')->select('id'))
            ->with(['project:id,code,title,status', 'donor:id,label', 'disbursements', 'amendments'])->get()->sortBy('disbursement_deadline');
        $requests = StatusRequest::query()->whereIn('project_id', $this->scope($request)->select('id'))->with(['project:id,code,title', 'requester:id,name', 'decider:id,name', 'opinionGiver:id,name'])->latest()->get();
        $access = Access::for($request->user());
        $me = $request->user()->id;

        return Inertia::render('projets/modules/echeances', [
            'rows' => $agreements->map(function (FinancingAgreement $a) use ($today) {
                $months = $today->diffInMonths($a->disbursement_deadline, false);
                $rate = (float) (Money::percent($a->disbursedOriginal(), $a->ceiling()) ?? 0);

                return [
                    'id' => $a->id, 'reference' => $a->reference, 'donor' => $a->donor?->label, 'project' => $a->project,
                    'deadline' => $a->disbursement_deadline->toDateString(), 'months' => round($months, 1),
                    'tone' => $months > 12 ? 'vert' : ($months >= 6 ? 'orange' : 'rouge'),
                    'disbursedRate' => round($rate, 1), 'remainingRate' => round(100 - $rate, 1),
                    'prorogations' => $a->amendments->where('kind', 'prorogation')->count(),
                ];
            })->values(),
            'requests' => $requests->map(fn (StatusRequest $r) => [
                'id' => $r->id, 'kind' => $r->kind, 'reason' => $r->reason, 'effectiveOn' => $r->effective_on->toDateString(), 'newDeadline' => $r->new_deadline?->toDateString(),
                'project' => $r->project, 'requester' => $r->requester?->name, 'decision' => $r->decision, 'decisionNote' => $r->decision_note,
                'decider' => $r->decider?->name, 'decidedAt' => $r->decided_at?->toDateString(), 'createdAt' => $r->created_at->toDateString(), 'documentId' => $r->document_id,
                'opinion' => $r->opinion, 'opinionNote' => $r->opinion_note, 'opinionBy' => $r->opinionGiver?->name, 'opinionAt' => $r->opinion_at?->toDateString(),
                'canOpinion' => $r->kind === 'prorogation' && $r->decision === null && $r->opinion === null && $r->requested_by !== $me && $access->allows('projets', 'V'),
                'canDecide' => $r->decision === null && $r->requested_by !== $me && ProjectController::canDecide($access, $r)
                    && ($r->kind !== 'prorogation' || ($r->opinion !== null && $r->opinion_by !== $me)),
            ]),
            'canValidate' => $this->can($request, 'projets', 'V'),
        ]);
    }

    public function closure(Request $request): Response
    {
        // Every signed project: closure open (12 months [P] before the deadline, or in closure) with its components, the others with the time left.
        $projects = $this->scope($request)->whereNotIn('status', ProjectRules::PRE_SIGNATURE)->with(['closureChecks', 'agreements'])->orderBy('code')->get();
        $isOpen = fn (Project $p) => in_array($p->status, ['en_cloture', 'cloture'], true) || (($o = ProjectRules::closureOpensOn($p)) && $o->isPast());
        $projects->filter($isOpen)->each(fn (Project $p) => ProjectRules::ensureClosureChecks($p));

        return Inertia::render('projets/modules/cloture', [
            'components' => collect(ProjectRules::CLOSURE)->map(fn ($c) => $c[0]),
            'rows' => $projects->sortBy(fn (Project $p) => [$isOpen($p) ? 0 : 1, ProjectRules::closureOpensOn($p)?->toDateString() ?? '9999'])->values()->map(fn (Project $p) => [
                'id' => $p->id, 'code' => $p->code, 'title' => $p->title, 'status' => $p->status, 'endsOn' => $p->ends_on?->toDateString(),
                'deadline' => $p->agreements->where('is_counterpart', false)->min('disbursement_deadline')?->toDateString(),
                'completionReport' => (bool) $p->completion_document_id,
                'open' => $isOpen($p),
                'opensOn' => ProjectRules::closureOpensOn($p)?->toDateString(),
                'remaining' => ($o = ProjectRules::closureOpensOn($p)) && $o->isFuture() ? ProjectRules::remaining($o) : null,
                'rates' => ProjectRules::closureRates($p),
                'checks' => $p->closureChecks()->get()->sortBy(fn (ClosureCheck $c) => array_search($c->component, array_keys(ProjectRules::CLOSURE), true))->values()->map(fn (ClosureCheck $c) => [
                    'id' => $c->id, 'component' => $c->component, 'checklist' => $c->checklist ?? [], 'responsible' => $c->responsible, 'validatedAt' => $c->validated_at?->toDateString(),
                ]),
            ]),
            'canUpdate' => $this->can($request, 'projets', 'M'),
            'canValidate' => $this->can($request, 'projets', 'V'),
        ]);
    }

    public function updateClosureItem(Request $request, ClosureCheck $check): RedirectResponse
    {
        abort_unless($this->can($request, 'projets', 'M') && $this->scope($request)->whereKey($check->project_id)->exists(), 403);
        abort_if($check->validated_at, 422, 'Volet déjà validé.');
        // Q38: an item is never ticked by hand; it is done once its supporting document is filed in the project GED
        $data = $request->validate(['index' => ['required', 'integer', 'min:0'], 'file' => ['required', 'file', 'max:20480']]);
        $list = $check->checklist ?? [];
        abort_unless(isset($list[$data['index']]), 422);
        $label = $list[$data['index']]['label'];
        $document = Ged::store(Project::query()->findOrFail($check->project_id), $request->file('file'), $request->user(), ['category' => 'Documents_projets', 'title' => 'Clôture – '.$label], 'V1');
        $list[$data['index']] = [...$list[$data['index']], 'done' => true, 'document_id' => $document->id];
        $check->update(['checklist' => $list]);
        Audit::write('closure.item', $check, null, ['index' => $data['index'], 'document_id' => $document->id]);

        return back();
    }

    /* ---------------------------------------------------------------- Recommandations */

    public function recommendations(Request $request): Response
    {
        $today = now()->toDateString();
        $recos = Recommendation::query()->whereIn('project_id', $this->scope($request)->select('id'))->with('project:id,code,title')->orderBy('due_on')->get();
        $total = $recos->whereNotIn('status', ['abandonnee'])->count();
        $logs = AuditLog::query()->where('auditable_type', Recommendation::class)->whereIn('auditable_id', $recos->pluck('id')->all() ?: [0])
            ->with('user:id,name')->oldest()->get()->groupBy('auditable_id');
        $statuses = ['non_demarree' => 'Non démarrée', 'en_cours' => 'En cours', 'realisee' => 'Réalisée', 'abandonnee' => 'Abandonnée'];

        return Inertia::render('projets/modules/recommandations', [
            'rows' => $recos->map(fn (Recommendation $r) => [
                'id' => $r->id, 'reference' => $r->reference ?? Recommendation::referenceFor($r), 'priority' => $r->priority,
                'history' => collect([['at' => $r->created_at?->toDateString(), 'label' => 'Recommandation enregistrée ('.($r->source ?? 'source non renseignée').')']])
                    ->merge(($logs[$r->id] ?? collect())->map(fn ($l) => ['at' => $l->created_at->toDateString(), 'label' => trim(
                        ($statuses[$l->after['status'] ?? ''] ?? 'Mise à jour').' par '.($l->user?->name ?? 'le système').(! empty($l->after['evidence']) ? ' : '.$l->after['evidence'] : ''),
                    )]))->values(),
                'project' => $r->project, 'source' => $r->source, 'label' => $r->label, 'responsible' => $r->responsible,
                'dueOn' => $r->due_on?->toDateString(), 'status' => $r->status, 'evidence' => $r->evidence,
                'late' => $r->due_on && $r->due_on->toDateString() < $today && ! in_array($r->status, ['realisee', 'abandonnee'], true),
            ]),
            'rate' => $total ? round($recos->where('status', 'realisee')->count() / $total * 100, 1) : null,
            'canUpdate' => $this->can($request, 'projets', 'M'),
        ]);
    }

    public function updateRecommendation(Request $request, Recommendation $recommendation): RedirectResponse
    {
        abort_unless($this->can($request, 'projets', 'M') && $this->scope($request)->whereKey($recommendation->project_id)->exists(), 403);
        $data = $request->validate([
            'status' => ['required', 'in:non_demarree,en_cours,realisee,abandonnee'],
            'evidence' => ['nullable', 'required_if:status,realisee', 'required_if:status,abandonnee', 'string', 'max:1000'],
            // no diluted responsibility: an open recommendation always names its owner (PROJECT_BASELINE § 6)
            'responsible' => ['required_if:status,non_demarree', 'required_if:status,en_cours', 'nullable', 'string', 'max:255'], 'due_on' => ['nullable', 'date'],
        ]);
        $before = $recommendation->only(array_keys($data));
        $recommendation->update($data);
        Audit::write('recommendation.update', $recommendation, $before, $data);

        return back();
    }

    /** An account that is only an UGP: it prepares the internal request and never addresses the funding partner. */
    private function ugpOnly(Request $request): bool
    {
        $access = Access::for($request->user());

        return $access->hasRole('ugp') && count($access->roleCodes()) === 1;
    }

    /** Negotiation of the financing conditions, recorded on the project and tied to one of its agreements. */
    public function updateNegotiation(Request $request, Project $project): RedirectResponse
    {
        abort_unless($this->can($request, 'projets', 'M') && $this->scope($request)->whereKey($project->id)->exists() && ! $this->ugpOnly($request), 403);
        $data = $request->validate([
            'agreement_id' => ['required', Rule::exists('financing_agreements', 'id')->where('project_id', $project->id)],
            'rate_kind' => ['nullable', Rule::in(['fixe', 'variable'])],
            'rate' => ['nullable', 'string', 'max:80'],
            'maturity_years' => ['nullable', 'string', 'max:40'],
            'grace_years' => ['nullable', 'string', 'max:40'],
            'fees' => ['nullable', 'string', 'max:2000'],
            'currency' => ['nullable', 'string', 'max:20'],
            'hedge' => ['nullable', 'string', 'max:2000'],
            'counterpart' => ['nullable', 'string', 'max:2000'],
            'status' => ['required', Rule::in(['en_cours', 'convenue', 'reportee'])],
            'comment' => ['nullable', 'string', 'max:2000'],
            'file' => ['nullable', 'file', 'max:20480'],
        ]);
        $m = $project->maturity ?? [];
        $previous = $m['negotiation']['status'] ?? null;
        if ($previous !== null && $previous !== $data['status'] && ! $request->hasFile('file') && empty($m['negotiation']['document_id'])) {
            throw \Illuminate\Validation\ValidationException::withMessages(['file' => 'Un justificatif est obligatoire pour changer le statut de la négociation.']);
        }
        if ($request->hasFile('file')) {
            $document = Ged::store($project, $request->file('file'), $request->user(), [
                'category' => 'Documents_projets',
                'title' => 'Négociation des conditions – '.$project->code,
            ], 'V1');
            $data['document_id'] = $document->id;
        }
        unset($data['file']);
        $entry = [...$data, 'by' => $request->user()->name, 'at' => now()->toIso8601String()];
        $m['negotiation'] = $entry;
        $m['negotiation_history'] = [...($m['negotiation_history'] ?? []), $entry];
        $project->update(['maturity' => $m]);
        Audit::write('project.negotiation', $project, ['status' => $previous], $entry);

        return back();
    }

    /** Pieces of a DRF (owner request of 01/12/2026). The request itself is not a disbursement. */
    private const DRF_PIECES = [
        'lettre' => 'Lettre de demande',
        'plan' => 'Plan de décaissement',
        'formulaires' => 'Formulaires du bailleur',
    ];

    /** Internal DRF from the UGP to the DGF. Filing it never records a disbursement. */
    public function storeDrawdownRequest(Request $request, Project $project): RedirectResponse
    {
        abort_unless($this->ugpOnly($request) && $this->can($request, 'projets', 'M') && $this->scope($request)->whereKey($project->id)->exists(), 403);
        $data = $request->validate([
            'financing_agreement_id' => ['required', Rule::exists('financing_agreements', 'id')->where('project_id', $project->id)],
            'amount_original' => ['required', 'numeric', 'gt:0'],
            'purpose' => ['required', 'string', 'max:255'],
            'period' => ['nullable', 'string', 'max:40'],
            'comment' => ['nullable', 'string', 'max:2000'],
            'lettre' => ['required', 'file', 'max:20480'],
            'plan' => ['required', 'file', 'max:20480'],
            'formulaires' => ['required', 'file', 'max:20480'],
        ]);
        $agreement = FinancingAgreement::query()->findOrFail($data['financing_agreement_id']);
        $attachments = [];
        foreach (self::DRF_PIECES as $key => $label) {
            $document = Ged::store($project, $request->file($key), $request->user(), [
                'category' => 'Documents_financiers',
                'title' => 'DRF – '.$label.' – '.$project->code,
            ], 'V1');
            $attachments[] = ['piece' => $key, 'label' => $label, 'document_id' => $document->id];
        }
        $row = \App\Models\DisbursementRequest::query()->create([
            'project_id' => $project->id,
            'financing_agreement_id' => $agreement->id,
            'requested_by' => $request->user()->id,
            'document_id' => $attachments[0]['document_id'],
            'attachments' => $attachments,
            'amount_original' => $data['amount_original'],
            'currency_code' => $agreement->currency_code,
            'purpose' => $data['purpose'],
            'period' => $data['period'] ?? null,
            'comment' => $data['comment'] ?? null,
            'status' => 'soumise',
            'is_demo' => (bool) $project->is_demo,
        ]);
        Audit::write('drawdown.request', $row, null, ['status' => 'soumise']);

        return back();
    }

    /** DGF validates the DRF, then releases the funds to the UGP. The UGP can only resubmit a returned file. */
    public function transitionDrawdownRequest(Request $request, \App\Models\DisbursementRequest $drawdown): RedirectResponse
    {
        abort_unless($this->scope($request)->whereKey($drawdown->project_id)->exists(), 403);
        $data = $request->validate([
            'status' => ['required', Rule::in(['soumise', 'complement', 'validee', 'rejetee', 'envoyee'])],
            'comment' => ['required_if:status,rejetee', 'nullable', 'string', 'max:2000'],
        ]);
        $ugp = $this->ugpOnly($request);
        abort_if($ugp && $data['status'] !== 'soumise', 403);
        $allowed = $ugp
            ? ['complement' => ['soumise'], 'a_corriger' => ['soumise']]
            : ['soumise' => ['validee', 'complement', 'rejetee'], 'examen' => ['validee', 'complement', 'rejetee'], 'validee' => ['envoyee']];
        abort_unless(in_array($data['status'], $allowed[$drawdown->status] ?? [], true), 422);
        abort_unless($this->can($request, 'projets', 'M'), 403);
        $project = Project::query()->findOrFail($drawdown->project_id);
        $before = $drawdown->only(['status', 'comment', 'disbursement_id']);
        $update = [
            'status' => $data['status'],
            'comment' => $data['comment'] ?? $drawdown->comment,
            'decided_by' => $ugp ? $drawdown->decided_by : $request->user()->id,
            'decided_at' => $ugp ? $drawdown->decided_at : now(),
        ];
        if ($data['status'] === 'envoyee') {
            $agreement = FinancingAgreement::query()->findOrFail($drawdown->financing_agreement_id);
            ProjectRules::assertDisbursement($agreement, (string) $drawdown->amount_original, 'disbursement');
            $happened = now()->toDateString();
            $rate = Rates::at($agreement->currency_code, $happened);
            $movement = Disbursement::query()->create([
                'financing_agreement_id' => $agreement->id,
                'kind' => 'disbursement',
                'method' => 'paiement_direct',
                'amount_original' => $drawdown->amount_original,
                'currency_code' => $agreement->currency_code,
                'rate' => $rate['rate'],
                'rate_date' => $rate['date'],
                'amount_xof' => Money::convert((string) $drawdown->amount_original, $rate['rate']),
                'happened_on' => $happened,
                'source' => 'drf',
                'is_demo' => (bool) $project->is_demo,
            ]);
            $update['disbursement_id'] = $movement->id;
            $drawdown->requester?->notify(new DgfNotice(
                'Fonds envoyés',
                'La DGF a débloqué '.$drawdown->amount_original.' '.$drawdown->currency_code.' pour '.$project->code.' et les a envoyés à l’UGP.',
                '/projets/'.$project->id.'#finances',
            ));
        }
        $drawdown->update($update);
        Audit::write('drawdown.transition', $drawdown, $before, ['status' => $data['status']]);

        return back();
    }
}
