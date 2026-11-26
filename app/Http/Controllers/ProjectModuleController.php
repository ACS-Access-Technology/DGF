<?php

namespace App\Http\Controllers;

use App\Models\ClosureCheck;
use App\Models\CounterpartLine;
use App\Models\FinancingAgreement;
use App\Models\Market;
use App\Models\Parameter;
use App\Models\PrecedentCondition;
use App\Models\Project;
use App\Models\Recommendation;
use App\Models\StatusRequest;
use App\Services\ExpenditureCircuit;
use App\Services\ProjectRules;
use App\Support\Access;
use App\Support\Audit;
use App\Support\Money;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Transverse screens of the merged project modules (owner decision of 26/11/2026): preparation and start-up,
 * financing and expenditure, procurement execution, deadlines and closure, recommendations. Every list starts from the
 * user's data scope; every action re-checks the matrix right (specifications 01 and 02).
 */
class ProjectModuleController extends Controller
{
    public const MATURITY = [
        'aps' => 'Études APS validées', 'apd' => 'Études APD validées', 'dao' => 'Dossier d’appel d’offres validé', 'eies' => 'EIES validée',
        'par' => 'Plan de réinstallation chiffré', 'emprises' => 'Emprises identifiées', 'fonds' => 'Accès au fonds d’études (si demandé)',
    ];

    private function scope(Request $request)
    {
        return Access::for($request->user())->projects();
    }

    private function can(Request $request, string $module, string $right): bool
    {
        return Access::for($request->user())->allows($module, $right);
    }

    /* ---------------------------------------------------------------- Préparation et démarrage */

    public function maturity(Request $request): Response
    {
        $maxAge = Parameter::number('etude_anciennete_ans');
        $projects = $this->scope($request)->whereIn('status', ['en_maturation', 'signe'])->with('ministry:id,label')->orderBy('code')->get();

        return Inertia::render('projets/modules/maturite', [
            'items' => self::MATURITY,
            'maxAge' => $maxAge,
            'rows' => $projects->map(function (Project $p) use ($maxAge) {
                $m = $p->maturity ?? [];
                $dates = collect($m)->pluck('date')->filter();
                $oldest = $dates->min();

                return [
                    'id' => $p->id, 'code' => $p->code, 'title' => $p->title, 'status' => $p->status, 'ministry' => $p->ministry?->label,
                    'maturity' => collect(self::MATURITY)->mapWithKeys(fn ($l, $k) => [$k => ['done' => (bool) ($m[$k]['done'] ?? false), 'date' => $m[$k]['date'] ?? null, 'note' => $m[$k]['note'] ?? null]]),
                    'done' => collect($m)->where('done', true)->count(),
                    'oldest' => $oldest,
                    'outdated' => $maxAge && $oldest && Carbon::parse($oldest)->addYears((int) $maxAge)->isPast(),
                ];
            }),
            'canUpdate' => $this->can($request, 'projets', 'M'),
        ]);
    }

    public function updateMaturity(Request $request, Project $project): RedirectResponse
    {
        abort_unless($this->can($request, 'projets', 'M') && $this->scope($request)->whereKey($project->id)->exists(), 403);
        $data = $request->validate(['key' => ['required', 'in:'.implode(',', array_keys(self::MATURITY))], 'done' => ['required', 'boolean'], 'date' => ['nullable', 'date', 'before_or_equal:today']]);
        $m = $project->maturity ?? [];
        // the pending note (« En attente de validation à l’ANDE ») is kept until the item is validated
        $m[$data['key']] = ['done' => $data['done'], 'date' => $data['date'] ?? ($m[$data['key']]['date'] ?? null), 'note' => $data['done'] ? null : ($m[$data['key']]['note'] ?? null)];
        $project->update(['maturity' => $m]);
        Audit::write('project.maturity', $project, null, $data);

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
            'status' => ['required', 'in:a_faire,en_cours,satisfaite,non_applicable'],
            'satisfied_on' => ['nullable', 'required_if:status,satisfaite', 'date', 'before_or_equal:today'],
            'responsible' => ['nullable', 'string', 'max:255'],
            'due_on' => ['nullable', 'date'],
        ]);
        $before = $condition->only(array_keys($data));
        $condition->update([...$data, 'satisfied_on' => $data['status'] === 'satisfaite' ? $data['satisfied_on'] : null]);
        Audit::write('condition.update', $condition, $before, $data);

        return back();
    }

    /* ---------------------------------------------------------------- Financement et dépense */

    public function expenditure(Request $request): Response
    {
        $files = ExpenditureCircuit::files($this->scope($request)->pluck('id'))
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
        ExpenditureCircuit::record($data['reference'], $data['project_id'], $data['date'], $data['outcome'], $data['note'] ?? null, $request->user()->id);
        Audit::write('expenditure.step', null, null, $data);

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
        $today = now()->startOfDay();
        $gapThreshold = Parameter::number('marche_ecart_points');
        $markets = Market::query()->whereIn('project_id', $this->scope($request)->select('id'))->with('project:id,code,title')
            ->where(fn ($q) => $q->where('stage', 'execution')->orWhereNotNull('service_order_on'))->orderBy('reference')->get();

        return Inertia::render('projets/modules/suivi-marches', [
            'threshold' => $gapThreshold,
            'rows' => $markets->map(function (Market $m) use ($today, $gapThreshold) {
                $consumed = $m->service_order_on && $m->contract_days ? round(min(100, $m->service_order_on->diffInDays($today) / $m->contract_days * 100), 1) : null;
                $amount = (float) ($m->contract_xof ?: $m->estimated_xof);
                $financial = $amount > 0 && $m->paid_xof !== null ? round((float) $m->paid_xof / $amount * 100, 1) : null;
                $physical = $m->physical_rate !== null ? (float) $m->physical_rate : null;

                return [
                    'id' => $m->id, 'reference' => $m->reference, 'title' => $m->title, 'project' => $m->project, 'contractor' => $m->contractor, 'amount' => $amount,
                    'serviceOrderOn' => $m->service_order_on?->toDateString(), 'contractDays' => $m->contract_days,
                    'endOn' => $m->service_order_on && $m->contract_days ? $m->service_order_on->copy()->addDays($m->contract_days)->toDateString() : null,
                    'consumed' => $consumed, 'physical' => $physical, 'financial' => $financial,
                    'late' => $consumed !== null && $physical !== null && $gapThreshold !== null && $consumed - $physical > $gapThreshold,
                    'amendments' => ['count' => $m->amendments_count, 'amount' => $m->amendments_xof !== null ? (float) $m->amendments_xof : null, 'reason' => $m->amendment_reason],
                    'reserves' => $m->reserves, 'reservesLiftedOn' => $m->reserves_lifted_on?->toDateString(),
                    'localSme' => $m->local_sme, 'advance' => $m->advance_received, 'guarantees' => $m->guarantees_received, 'paid' => $m->paid_xof !== null ? (float) $m->paid_xof : null,
                ];
            }),
            'canUpdate' => $this->can($request, 'marches', 'M'),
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
        $requests = StatusRequest::query()->whereIn('project_id', $this->scope($request)->select('id'))->with(['project:id,code,title', 'requester:id,name', 'decider:id,name'])->latest()->get();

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
                'canDecide' => $r->decision === null && $r->requested_by !== $request->user()->id,
            ]),
            'canValidate' => $this->can($request, 'projets', 'V'),
        ]);
    }

    public function closure(Request $request): Response
    {
        // Every signed project: closure open (12 months [P] before the deadline, or in closure) with its components, the others with the time left.
        $projects = $this->scope($request)->whereNotIn('status', ['en_maturation'])->with(['closureChecks', 'agreements'])->orderBy('code')->get();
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
        $data = $request->validate(['index' => ['nullable', 'integer', 'min:0'], 'done' => ['nullable', 'boolean'], 'responsible' => ['nullable', 'string', 'max:255']]);
        $list = $check->checklist ?? [];
        if (isset($data['index'], $list[$data['index']])) {
            $list[$data['index']]['done'] = (bool) $data['done'];
        }
        $check->update(['checklist' => $list, 'responsible' => $data['responsible'] ?? $check->responsible]);
        Audit::write('closure.item', $check, null, $data);

        return back();
    }

    /* ---------------------------------------------------------------- Recommandations */

    public function recommendations(Request $request): Response
    {
        $today = now()->toDateString();
        $recos = Recommendation::query()->whereIn('project_id', $this->scope($request)->select('id'))->with('project:id,code,title')->orderBy('due_on')->get();
        $total = $recos->whereNotIn('status', ['abandonnee'])->count();

        return Inertia::render('projets/modules/recommandations', [
            'rows' => $recos->map(fn (Recommendation $r) => [
                'id' => $r->id, 'project' => $r->project, 'source' => $r->source, 'label' => $r->label, 'responsible' => $r->responsible,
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
            'responsible' => ['nullable', 'string', 'max:255'], 'due_on' => ['nullable', 'date'],
        ]);
        $before = $recommendation->only(array_keys($data));
        $recommendation->update($data);
        Audit::write('recommendation.update', $recommendation, $before, $data);

        return back();
    }
}
