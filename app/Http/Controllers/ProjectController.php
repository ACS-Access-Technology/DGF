<?php

namespace App\Http\Controllers;

use App\Models\Activity;
use App\Models\Amendment;
use App\Models\Disbursement;
use App\Models\FinancingAgreement;
use App\Models\LogicalIndicator;
use App\Models\PrecedentCondition;
use App\Models\Programme;
use App\Models\Project;
use App\Models\ProjectReport;
use App\Models\ProjectRisk;
use App\Models\Ptba;
use App\Models\Recommendation;
use App\Models\ReferentialItem;
use App\Models\Stakeholder;
use App\Services\Attention;
use App\Services\Ged;
use App\Services\Portfolio;
use App\Services\ProjectImport;
use App\Services\ProjectRules;
use App\Services\Rates;
use App\Support\Access;
use App\Support\Audit;
use App\Support\Money;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ProjectController extends Controller
{
    public function index(Request $request): Response|StreamedResponse
    {
        $access = Access::for($request->user());
        $rows = Attention::rows($access->projects()->with(Portfolio::WITH)->get(), now()->toDateString())->sortBy('code')->values();
        if ($request->query('export') === 'csv') {
            return $this->csv($rows);
        }
        $active = $rows->where('status', '!=', 'cloture');
        $sum = fn ($key) => $active->reduce(fn ($c, $r) => Money::add($c, (string) $r[$key]), '0');
        $physical = $active->pluck('physical')->filter(fn ($v) => $v !== null);

        return Inertia::render('projets/index', [
            // static mock-up list: state of the project (Q39), its next dated deadline and its donors
            'rows' => $rows->map(fn ($r) => [
                ...collect($r)->except(['items', 'zones'])->all(),
                'donors' => collect($r['donors'])->pluck('label')->filter()->unique()->values()->all(),
                'state' => \App\Services\Overview::state($r),
                'next' => collect($r['items'])->filter(fn ($i) => $i['date'])->sortBy('date')->map(fn ($i) => ['date' => $i['date'], 'label' => $i['title']])->first()
                    ?? ($r['deadline'] ? ['date' => $r['deadline'], 'label' => 'Date limite de décaissement'] : null),
            ])->values(),
            // Portfolio key figures (financing ribbon): closed projects are left out of the amounts.
            'summary' => [
                'projects' => $rows->count(),
                'preparation' => $rows->whereIn('status', [...ProjectRules::PRE_SIGNATURE, 'signe'])->count(),
                'execution' => $rows->whereIn('status', ['en_vigueur', 'en_execution', 'proroge'])->count(),
                'risk' => $rows->filter(fn ($r) => $r['status'] === 'suspendu' || $r['suspensionRisk'])->count(),
                'envelope' => $sum('envelope'),
                'committed' => $sum('committed'),
                'disbursed' => $sum('disbursed'),
                'remaining' => Money::sub($sum('envelope'), $sum('disbursed')),
                'financial' => Money::percent($sum('disbursed'), $sum('envelope')),
                'physical' => $physical->count() ? round($physical->avg(), 1) : null,
                'counterpart' => $sum('counterpartEnvelope'),
            ],
            'canCreate' => $access->allows('projets', 'C'),
        ]);
    }

    public function create(Request $request): Response
    {
        abort_unless(Access::for($request->user())->allows('projets', 'C'), 403);

        return Inertia::render('projets/form', $this->formOptions($request));
    }

    public function store(Request $request): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('projets', 'C'), 403);
        $data = $this->validateProject($request, true);
        $project = Project::query()->create([
            ...collect($data)->except(['agreement'])->all(),
            'is_demo' => false,
        ]);
        $this->createAgreement($project, $data['agreement']);
        ProjectRules::assignManager($project);
        Ged::scaffold($project);
        Audit::write('project.create', $project, null, $project->only(['code', 'title', 'status', 'responsible_user_id']));

        return redirect()->route('projects.show', $project);
    }

    public function show(Request $request, Project $project): Response
    {
        $this->visible($request, $project);
        $project->load([
            'ministry', 'ugp', 'sector', 'programme', 'responsible', 'stakeholders',
            'agreements.donor', 'agreements.amendments', 'agreements.disbursements', 'agreements.conditions',
            'ptbas.activities', 'logicalIndicators', 'recommendations', 'risks', 'closureChecks', 'documents.versions', 'comments.user',
        ]);
        $today = now()->toDateString();
        $summary = Attention::rows(collect([$project]), $today)->first();

        $access = Access::for($request->user());
        $missing = ProjectRules::missingFields($project);

        return Inertia::render('projets/show', [
            'summary' => collect($summary)->except(['zones'])->all(),
            'project' => $project,
            'phases' => ProjectRules::phases($project),
            // follow-up of every activity of the seven steps, with deadlines and reminders (owner request of 30/11/2026)
            'steps' => (function () use ($project, $access) {
                \App\Services\Steps::ensure($project);

                return $project->steps()->where('label', '!=', 'Échanges techniques')->get()->map(fn ($s) => \App\Services\Steps::row($s, null, $access))->values();
            })(),
            'stepActors' => collect(config('dgf.step_actors'))->map(fn ($a) => $a['label']),
            'stepNotice' => \App\Services\Steps::notice(),
            'canRemind' => ! $access->isExternal(),
            // follow-up stays open on a validated sheet: it records progress, not the validated data
            'canUpdateSteps' => ! $access->isExternal() && $access->allows('projets', 'M'),
            'canNegotiate' => $access->allows('projets', 'M') && ! ($access->hasRole('ugp') && count($access->roleCodes()) === 1),
            'canRequestDrawdown' => $access->hasRole('ugp') && count($access->roleCodes()) === 1 && $access->allows('projets', 'M'),
            'canReviewDrawdown' => $access->allows('projets', 'M') && ! ($access->hasRole('ugp') && count($access->roleCodes()) === 1),
            'drawdownRequests' => \App\Models\DisbursementRequest::query()->where('project_id', $project->id)->with('requester:id,name')->latest()->get(),
            'closure' => [
                'opensOn' => ProjectRules::closureOpensOn($project)?->toDateString(),
                'remaining' => ($o = ProjectRules::closureOpensOn($project)) && $o->isFuture() ? ProjectRules::remaining($o) : null,
                'rates' => ProjectRules::closureRates($project),
            ],
            'missingFields' => $missing,
            // maturation file (DT-29): the seven points, the studies and the EIES, with the [P] thresholds of alerts A14 and A19
            'readiness' => ProjectRules::readiness($project),
            // the ministry's field follow-up goes on during execution; editors keep the maturity checklist above
            'fieldKeys' => $access->allows('projets', 'M') ? [] : ProjectRules::fieldPoints($access),
            'readinessStatuses' => ProjectRules::READINESS_STATUSES,
            'maturityLimits' => ['studyYears' => \App\Models\Parameter::number('etude_anciennete_ans'), 'eiesDays' => \App\Models\Parameter::number('eies_attente_jours') ?? 90],
            'ptba' => ProjectRules::ptbaSummary($project),
            'statusRequests' => \App\Models\StatusRequest::query()->where('project_id', $project->id)->with(['requester:id,name', 'decider:id,name'])->latest()->get(),
            'history' => \App\Models\AuditLog::query()->where('auditable_type', Project::class)->where('auditable_id', $project->id)->with('user:id,name')->latest()->limit(10)->get(['id', 'action', 'user_id', 'created_at', 'after']),
            'markets' => $project->markets()->with('noObjections')->orderBy('reference')->get()
                ->map(fn (\App\Models\Market $m) => [...$m->toArray(), 'execution' => $m->execution(\App\Models\Parameter::number('marche_ecart_points'))]),
            'exemptions' => $project->exemptions()->with('reviews.user:id,name')->orderBy('reference')->get(['id', 'reference', 'nature', 'administration', 'amount_xof', 'status', 'submitted_on', 'max_days']),
            'exemptionAdministrations' => config('dgf.exemption_administrations'),
            'canReviewExemption' => ! $access->isExternal() && $access->allows('exonerations', 'V'),
            // ANO of the record with their 21-day clock and who may answer each (MarketController::canAnswer)
            'anos' => \App\Models\NoObjection::query()->whereHas('market', fn ($q) => $q->where('project_id', $project->id))->with('market:id,project_id,reference')->orderBy('requested_on')->get()
                ->map(fn ($a) => [
                    'id' => $a->id, 'market' => $a->market->reference, 'subject' => $a->subject, 'authority' => $a->authority, 'requested' => $a->requested_on->toDateString(),
                    'elapsed' => $a->elapsedDays(), 'target' => $a->target_days ?: 21, 'answered' => $a->answered_on !== null, 'answeredOn' => $a->answered_on?->toDateString(),
                    'decision' => $a->decision, 'canAnswer' => $a->answered_on === null && \App\Http\Controllers\MarketController::canAnswer($access, $a),
                ]),
            'blockers' => $project->blockers()->with('reporter:id,name', 'noObjection:id,subject', 'exemption:id,reference')->latest()->get()
                ->map(fn ($b) => [
                    'id' => $b->id, 'kind' => \App\Models\ProjectBlocker::KINDS[$b->kind], 'target' => $b->noObjection?->subject ?? $b->exemption?->reference, 'description' => $b->description,
                    'status' => $b->status, 'reporter' => $b->reporter?->name, 'since' => $b->created_at->toDateString(), 'resolution' => $b->resolution, 'resolvedAt' => $b->resolved_at?->toDateString(),
                ]),
            'counterpart' => $project->counterpartLines()->where('year', now()->year)->orderBy('month')->get(['month', 'need_xof', 'budgeted_xof', 'mobilized_xof']),
            'expenditures' => \App\Services\ExpenditureCircuit::files(collect([$project->id])),
            'canRequestStatus' => $access->allows('projets', 'M'),
            'statuses' => config('dgf.statuses'),
            'transitions' => config("dgf.transitions.{$project->status}", []),
            'canUpdate' => Access::for($request->user())->allows('projets', 'M') && ! $project->isLocked(),
            'canValidate' => Access::for($request->user())->allows('projets', 'V'),
            'donors' => ReferentialItem::query()->where('type', 'bailleur')->orderBy('label')->get(['id', 'label']),
            'currencies' => ReferentialItem::query()->where('type', 'devise')->orderBy('code')->get(['id', 'code', 'label']),
            'categories' => config('dgf.document_categories'),
        ]);
    }

    /** Declares a suspension, prorogation or cancellation (01 § 4.3); it applies only after validation. */
    public function requestStatus(Request $request, Project $project): RedirectResponse
    {
        $this->visible($request, $project);
        abort_unless(Access::for($request->user())->allows('projets', 'M'), 403);
        $data = $request->validate([
            'kind' => ['required', 'in:suspension,prorogation,annulation'],
            'reason' => ['required', 'string', 'max:2000'],
            'effective_on' => ['required', 'date'],
            'new_deadline' => ['nullable', 'required_if:kind,prorogation', 'date', 'after:effective_on'],
            'document_id' => ['required', Rule::exists('documents', 'id')->where('project_id', $project->id)],
        ]);
        abort_if(\App\Models\StatusRequest::query()->where('project_id', $project->id)->whereNull('decision')->exists(), 422, 'Une demande est déjà en attente de validation.');
        $statusRequest = \App\Models\StatusRequest::query()->create([...$data, 'project_id' => $project->id, 'requested_by' => $request->user()->id]);
        Audit::write('status_request.create', $statusRequest, null, $data);

        return back();
    }

    /** Validators decide; the DG also decides prorogations (hypothesis Q36). */
    public static function canDecide(Access $access, \App\Models\StatusRequest $statusRequest): bool
    {
        return $access->allows('projets', 'V') || ($statusRequest->kind === 'prorogation' && $access->hasRole('dg'));
    }

    /** Reasoned opinion of a DSEPPP validator on a prorogation request (hypothesis Q36). */
    public function opinionStatus(Request $request, \App\Models\StatusRequest $statusRequest): RedirectResponse
    {
        $this->visible($request, $statusRequest->project);
        abort_unless(Access::for($request->user())->allows('projets', 'V'), 403);
        $data = $request->validate(['opinion' => ['required', 'in:favorable,defavorable'], 'note' => ['required', 'string', 'max:2000']]);
        ProjectRules::giveOpinion($statusRequest, $data['opinion'] === 'favorable', $data['note'], $request->user());

        return back();
    }

    public function decideStatus(Request $request, \App\Models\StatusRequest $statusRequest): RedirectResponse
    {
        $this->visible($request, $statusRequest->project);
        abort_unless(self::canDecide(Access::for($request->user()), $statusRequest), 403);
        $data = $request->validate(['decision' => ['required', 'in:validee,rejetee'], 'note' => ['nullable', 'required_if:decision,rejetee', 'string', 'max:2000']]);
        ProjectRules::decideStatusRequest($statusRequest, $data['decision'] === 'validee', $data['note'] ?? null, $request->user());

        return back();
    }

    public function edit(Request $request, Project $project): Response
    {
        $this->visible($request, $project);
        abort_if($project->isLocked(), 403);
        abort_unless(Access::for($request->user())->allows('projets', 'M'), 403);

        return Inertia::render('projets/form', [
            ...$this->formOptions($request),
            'project' => $project,
        ]);
    }

    public function update(Request $request, Project $project): RedirectResponse
    {
        $this->visible($request, $project);
        abort_if($project->isLocked(), 403);
        abort_unless(Access::for($request->user())->allows('projets', 'M'), 403);
        $before = $project->only(['title', 'status', 'ministry_id', 'responsible_user_id']);
        $data = $this->validateProject($request, false);
        $project->update(collect($data)->except(['code', 'agreement'])->all());
        ProjectRules::assignManager($project->fresh());
        Audit::write('project.update', $project, $before, $project->only(['title', 'status', 'ministry_id', 'responsible_user_id']));

        return redirect()->route('projects.show', $project);
    }

    public function destroy(Request $request, Project $project): RedirectResponse
    {
        $this->visible($request, $project);
        abort_unless(Access::for($request->user())->allows('projets', 'S'), 403);
        abort_if($project->validated_at, 403);
        $project->delete();
        Audit::write('project.delete', $project);

        return redirect()->route('projects.index');
    }

    public function transition(Request $request, Project $project): RedirectResponse
    {
        $this->visible($request, $project);
        // owner decision of 30/11/2026 (Q38): the status is computed from the recorded activities, never set by hand
        throw \Illuminate\Validation\ValidationException::withMessages(['status' => 'Le statut d’un projet ne se modifie pas à la main : il suit les activités réalisées de son étape, la mise en vigueur de la convention et les demandes validées.']);
    }

    public function validateRecord(Request $request, Project $project): RedirectResponse
    {
        $this->visible($request, $project);
        abort_unless(Access::for($request->user())->allows('projets', 'V'), 403);
        $missing = ProjectRules::missingFields($project->load(['agreements', 'stakeholders']));
        abort_if($missing !== [], 422, 'Fiche incomplète : '.implode(', ', $missing).'.');
        $project->update(['validated_at' => now(), 'validated_by' => $request->user()->id]);
        Audit::write('project.validate', $project);

        return back();
    }

    public function reopen(Request $request, Project $project): RedirectResponse
    {
        $this->visible($request, $project);
        abort_unless(Access::for($request->user())->allows('projets', 'V'), 403);
        $data = $request->validate(['reason' => ['required', 'string', 'min:5']]);
        $project->update(['validated_at' => null, 'validated_by' => null, 'reopen_reason' => $data['reason']]);
        Audit::write('project.reopen', $project, null, ['reason' => $data['reason']]);

        return back();
    }

    public function storeAgreement(Request $request, Project $project): RedirectResponse
    {
        $this->guardEdit($request, $project);
        $this->createAgreement($project, $request->validate(ProjectRules::agreementRules()));
        Audit::write('agreement.create', $project);

        return back();
    }

    public function storeAmendment(Request $request, FinancingAgreement $agreement): RedirectResponse
    {
        $this->guardEdit($request, $agreement->project);
        $data = $request->validate([
            'kind' => ['required', Rule::in(['avenant', 'reallocation', 'prorogation'])],
            'amount_delta' => ['required', 'numeric'],
            'new_deadline' => ['nullable', 'date'],
            'reason' => ['required', 'string'],
            'signed_on' => ['nullable', 'date'],
        ]);
        $agreement->amendments()->create($data);
        Audit::write('amendment.create', $agreement, null, $data);

        return back();
    }

    public function storeDisbursement(Request $request, FinancingAgreement $agreement): RedirectResponse
    {
        $this->guardEdit($request, $agreement->project);
        abort_if($request->boolean('source_locked'), 403);
        $access = Access::for($request->user());
        abort_if($access->hasRole('ugp') && count($access->roleCodes()) === 1, 403);
        $data = $request->validate([
            'kind' => ['required', Rule::in(['commitment', 'disbursement'])],
            'method' => ['nullable', Rule::in(['paiement_direct', 'avance', 'remboursement'])],
            'amount_original' => ['required', 'numeric', 'gt:0'],
            'happened_on' => ['required', 'date'],
        ]);
        ProjectRules::assertDisbursement($agreement, (string) $data['amount_original'], $data['kind']);
        $rate = Rates::at($agreement->currency_code, $data['happened_on']);
        Disbursement::query()->create([
            ...$data,
            'financing_agreement_id' => $agreement->id,
            'currency_code' => $agreement->currency_code,
            'rate' => $rate['rate'],
            'rate_date' => $rate['date'],
            'amount_xof' => Money::convert((string) $data['amount_original'], $rate['rate']),
            'source' => 'manual',
        ]);
        Audit::write('disbursement.create', $agreement, null, $data);

        return back();
    }

    /** Creates project sheets from a CSV file (template below); each line goes through the form's rules. */
    public function importProjects(Request $request): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('projets', 'C'), 403);
        $request->validate(['file' => ['required', 'file', 'mimes:csv,txt', 'max:2048']]);

        return back()->with('import', ProjectImport::run($request->file('file')->getRealPath()));
    }

    public function importTemplate(Request $request): StreamedResponse
    {
        abort_unless(Access::for($request->user())->allows('projets', 'C'), 403);

        return response()->streamDownload(function () {
            $out = fopen('php://output', 'w');
            fwrite($out, "\u{FEFF}");
            fputcsv($out, array_values(ProjectImport::COLUMNS), ';');
            fclose($out);
        }, 'modele-import-projets.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    public function importDisbursements(Request $request): RedirectResponse
    {
        abort_unless(Access::for($request->user())->allows('projets', 'M'), 403);
        $request->validate(['file' => ['required', 'file', 'mimes:csv,txt']]);
        $handle = fopen($request->file('file')->getRealPath(), 'r');
        $header = fgetcsv($handle);
        $errors = [];
        $line = 1;
        while (($row = fgetcsv($handle)) !== false) {
            $line++;
            $record = array_combine($header, $row);
            $agreement = FinancingAgreement::query()->where('reference', $record['reference'] ?? '')->first();
            if (! $agreement) {
                $errors[] = "Ligne {$line} : convention introuvable.";
                continue;
            }
            try {
                ProjectRules::assertDisbursement($agreement, (string) $record['amount_original'], 'disbursement');
                $rate = Rates::at($agreement->currency_code, $record['happened_on']);
                Disbursement::query()->create([
                    'financing_agreement_id' => $agreement->id,
                    'kind' => 'disbursement',
                    'method' => $record['method'] ?? null,
                    'amount_original' => $record['amount_original'],
                    'currency_code' => $agreement->currency_code,
                    'rate' => $rate['rate'],
                    'rate_date' => $rate['date'],
                    'amount_xof' => Money::convert((string) $record['amount_original'], $rate['rate']),
                    'happened_on' => $record['happened_on'],
                    'source' => 'import',
                    'source_locked' => true,
                ]);
            } catch (\Throwable $exception) {
                $errors[] = "Ligne {$line} : ".$exception->getMessage();
            }
        }
        fclose($handle);

        return back()->with('import', ['created' => [], 'errors' => $errors]);
    }

    public function storeActivity(Request $request, Project $project): RedirectResponse
    {
        $this->guardEdit($request, $project);
        $data = $request->validate([
            'year' => ['required', 'integer'],
            'title' => ['required', 'string'],
            'responsible' => ['nullable', 'string'],
            'due_on' => ['nullable', 'date'],
            'forecast_amount' => ['nullable', 'numeric'],
            'actual_amount' => ['nullable', 'numeric'],
            'physical_rate' => ['nullable', 'numeric', 'between:0,100'],
        ]);
        $ptba = Ptba::query()->firstOrCreate(
            ['project_id' => $project->id, 'year' => $data['year']],
            ['version' => (int) $project->ptbas()->where('year', $data['year'])->max('version') + 1],
        );
        $ptba->activities()->create(collect($data)->except('year')->all());

        return back();
    }

    public function storeSimple(Request $request, Project $project, string $kind): RedirectResponse
    {
        $this->guardEdit($request, $project);
        match ($kind) {
            'stakeholder' => $project->stakeholders()->create($request->validate([
                'name' => ['required', 'string'],
                'role' => ['nullable', 'string'],
                'contact' => ['nullable', 'string'],
                'organization' => ['nullable', 'string'],
            ])),
            'condition' => tap(null, function () use ($request, $project) {
                $data = $request->validate([
                    'financing_agreement_id' => ['required', 'exists:financing_agreements,id'],
                    'kind' => ['required', Rule::in(['condition', 'formality'])],
                    'title' => ['required', 'string'],
                    'responsible' => ['nullable', 'string'],
                    'due_on' => ['nullable', 'date'],
                ]);
                abort_unless($project->agreements()->whereKey($data['financing_agreement_id'])->exists(), 404);
                PrecedentCondition::query()->create($data);
            }),
            'logical' => $project->logicalIndicators()->create($request->validate([
                'name' => ['required', 'string'],
                'baseline' => ['nullable', 'string'],
                'target' => ['nullable', 'numeric'],
                'actual' => ['nullable', 'numeric'],
            ])),
            'recommendation' => $project->recommendations()->create($request->validate([
                'source' => ['required', 'string'],
                'label' => ['required', 'string'],
                'responsible' => ['nullable', 'string'],
                'due_on' => ['nullable', 'date'],
                'status' => ['required', Rule::in(['non_demarree', 'en_cours', 'realisee', 'abandonnee'])],
            ])),
            'risk' => $project->risks()->create($request->validate([
                'nature' => ['required', 'string'],
                'severity' => ['required', Rule::in(['faible', 'moyenne', 'haute'])],
                'responsible' => ['nullable', 'string'],
                'action' => ['nullable', 'string'],
                'due_on' => ['nullable', 'date'],
                'suspension_risk' => ['boolean'],
            ])),
            'report' => $project->reports()->create([
                ...$request->validate([
                    'period' => ['required', 'string'],
                    'body' => ['required', 'string'],
                ]),
                'submitted_by' => $request->user()->id,
            ]),
            default => abort(404),
        };
        Audit::write('project.'.$kind, $project);

        return back();
    }

    public function validateClosure(Request $request, Project $project): RedirectResponse
    {
        $this->visible($request, $project);
        abort_unless(Access::for($request->user())->allows('projets', 'V'), 403);
        $data = $request->validate(['component' => ['required', Rule::in(['operationnel', 'financier', 'administratif'])]]);
        ProjectRules::ensureClosureChecks($project);
        $check = $project->closureChecks()->where('component', $data['component'])->first();
        abort_if(collect($check->checklist ?? [])->contains(fn ($item) => empty($item['done'])), 422, 'Chaque élément du volet doit avoir sa pièce justificative.');
        $check->update(['validated_at' => now(), 'validated_by' => $request->user()->id]);
        Audit::write('closure.validate', $project, null, $data);
        ProjectRules::advance($project);

        return back();
    }

    public function attachCompletion(Request $request, Project $project): RedirectResponse
    {
        $this->visible($request, $project);
        abort_unless(Access::for($request->user())->allows('projets', 'M') || Access::for($request->user())->allows('projets', 'V'), 403);
        $data = $request->validate(['document_id' => ['required', 'exists:documents,id']]);
        abort_unless($project->documents()->whereKey($data['document_id'])->exists(), 422);
        $project->update(['completion_document_id' => $data['document_id'], 'lessons' => $request->input('lessons')]);
        Audit::write('closure.report', $project, null, $data);

        return back();
    }

    private function visible(Request $request, Project $project): void
    {
        abort_unless(Access::for($request->user())->projects()->whereKey($project->id)->exists(), 404);
    }

    private function guardEdit(Request $request, Project $project): void
    {
        $this->visible($request, $project);
        abort_if($project->isLocked(), 403);
        abort_unless(Access::for($request->user())->allows('projets', 'M'), 403);
    }

    private function formOptions(Request $request): array
    {
        return [
            'canAssignManager' => ProjectRules::canAssignManager(Access::for($request->user())),
            'project' => null,
            'statuses' => config('dgf.statuses'),
            'ministries' => ReferentialItem::query()->where('type', 'ministere')->orderBy('label')->get(['id', 'label']),
            'ugps' => ReferentialItem::query()->where('type', 'ugp')->orderBy('label')->get(['id', 'label']),
            'sectors' => ReferentialItem::query()->where('type', 'secteur')->orderBy('label')->get(['id', 'label']),
            'donors' => ReferentialItem::query()->where('type', 'bailleur')->orderBy('label')->get(['id', 'label']),
            'programmes' => Programme::query()->orderBy('name')->get(['id', 'name']),
            'users' => ProjectRules::managers(),
            'currencies' => ReferentialItem::query()->where('type', 'devise')->orderBy('code')->get(['code', 'label']),
        ];
    }

    private function validateProject(Request $request, bool $withAgreement): array
    {
        $request->merge(collect($request->only(['programme_id', 'ugp_id', 'sector_id', 'responsible_user_id']))
            ->map(fn ($value) => $value === '' ? null : $value)
            ->all());
        $data = $request->validate([
            ...ProjectRules::sheetRules($withAgreement),
            'responsible_user_id' => ['nullable', Rule::in(ProjectRules::managers()->pluck('id')->all())],
        ], ['responsible_user_id.in' => 'Le chef de projet doit être un compte « Chef de projet » actif.']);
        // only the DG, the DSEPPP director and the deputy director assign the manager (DT-28); others keep the current one
        if (! ProjectRules::canAssignManager(Access::for($request->user()))) {
            unset($data['responsible_user_id']);
        }

        return $data;
    }

    private function createAgreement(Project $project, array $data): FinancingAgreement
    {
        return $project->agreements()->create([
            ...$data,
            'is_counterpart' => (bool) ($data['is_counterpart'] ?? false),
        ]);
    }

    private function csv($rows): StreamedResponse
    {
        return response()->streamDownload(function () use ($rows) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\u{FEFF}");
            fputcsv($out, ['Code', 'Intitulé', 'Statut', 'Ministère', 'Secteur', 'Enveloppe FCFA', 'Décaissé FCFA', 'Reste FCFA', 'Taux financier %', 'Exécution physique %', 'Date limite', 'Risque de suspension'], ';');
            foreach ($rows as $r) {
                fputcsv($out, [$r['code'], $r['title'], config("dgf.statuses.{$r['status']}"), $r['ministry'], $r['sector'], round((float) $r['envelope']), round((float) $r['disbursed']), round((float) $r['remaining']), $r['rate'], $r['physical'], $r['deadline'], $r['suspensionRisk'] ? 'oui' : 'non'], ';');
            }
            fclose($out);
        }, 'projets.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}
