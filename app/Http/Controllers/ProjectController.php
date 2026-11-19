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
use App\Services\Ged;
use App\Services\Portfolio;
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
        $today = now()->toDateString();
        // shortcut: figures computed in PHP for every filtered project (CDC § 3.4 sizes the portfolio at ~300 projects); pre-aggregate if it grows beyond.
        $rows = $this->filtered($request)->with(Portfolio::WITH)->get()->map(fn (Project $p) => Portfolio::row($p, $today));
        $sort = in_array($request->query('sort'), ['code', 'title', 'envelope', 'rate', 'physical', 'deadline', 'remaining'], true) ? $request->query('sort') : 'code';
        $desc = $request->query('dir') === 'desc';
        $sorted = $rows->sortBy(fn ($r) => in_array($sort, ['code', 'title', 'deadline'], true) ? ($r[$sort] ?? '9999') : (float) ($r[$sort] ?? -1), SORT_REGULAR, $desc)->values();
        if ($request->query('export') === 'csv') {
            return $this->csv($sorted);
        }
        $page = max(1, (int) $request->query('page', 1));
        $per = 12;
        $active = $rows->where('status', '!=', 'cloture');
        $sum = fn ($set, $key) => $set->reduce(fn ($c, $r) => Money::add($c, (string) $r[$key]), '0');
        $envelope = $sum($active, 'envelope');
        $disbursed = $sum($active, 'disbursed');
        $physical = $active->pluck('physical')->filter(fn ($v) => $v !== null);
        $access = Access::for($request->user());

        return Inertia::render('projets/index', [
            'rows' => $sorted->forPage($page, $per)->values(),
            'pagination' => ['page' => $page, 'pages' => max(1, (int) ceil($sorted->count() / $per)), 'total' => $sorted->count()],
            'summary' => [
                'projects' => $rows->count(),
                'preparation' => $rows->whereIn('status', ['en_maturation', 'signe'])->count(),
                'execution' => $rows->whereIn('status', ['en_vigueur', 'en_execution', 'proroge'])->count(),
                'risk' => $rows->filter(fn ($r) => $r['status'] === 'suspendu' || $r['suspensionRisk'])->count(),
                'envelope' => $envelope, 'disbursed' => $disbursed, 'remaining' => Money::sub($envelope, $disbursed),
                'committed' => $sum($active, 'committed'),
                'financial' => Money::percent($disbursed, $envelope),
                'physical' => $physical->count() ? round($physical->avg(), 1) : null,
                'byStatus' => $rows->countBy('status'),
                'bySector' => $rows->groupBy(fn ($r) => $r['sector'] ?? 'Non renseigné')->map(fn ($g, $k) => ['label' => $k, 'count' => $g->count(), 'envelope' => (float) $sum($g, 'envelope'), 'disbursed' => (float) $sum($g, 'disbursed')])->sortByDesc('envelope')->values(),
                'byDonor' => $rows->flatMap(fn ($r) => $r['donors'])->groupBy('label')->map(fn ($g, $k) => ['label' => $k, 'envelope' => (float) $g->reduce(fn ($c, $d) => Money::add($c, (string) $d['envelope']), '0'), 'disbursed' => (float) $g->reduce(fn ($c, $d) => Money::add($c, (string) $d['disbursed']), '0')])->sortByDesc('envelope')->values(),
                'counterpart' => (float) $sum($active, 'counterpartEnvelope'),
                'attention' => $rows->filter(fn ($r) => $r['status'] === 'suspendu' || $r['suspensionRisk'] || $r['highRisks'] > 0)->sortBy(fn ($r) => (float) ($r['rate'] ?? 0))->values()->take(5),
                'deadlines' => $rows->filter(fn ($r) => $r['deadline'] && $r['deadline'] <= now()->addYear()->toDateString() && $r['status'] !== 'cloture')->sortBy('deadline')->values()->take(5),
            ],
            'filters' => $request->only(['q', 'status', 'sector_id', 'ministry_id', 'donor_id', 'programme_id', 'responsible_user_id', 'zone_id', 'year', 'sort', 'dir', 'view']),
            'options' => [
                'statuses' => config('dgf.statuses'),
                'sectors' => ReferentialItem::query()->where('type', 'secteur')->orderBy('label')->get(['id', 'label']),
                'ministries' => ReferentialItem::query()->where('type', 'ministere')->orderBy('label')->get(['id', 'label']),
                'donors' => ReferentialItem::query()->where('type', 'bailleur')->orderBy('label')->get(['id', 'label']),
                'zones' => ReferentialItem::query()->where('type', 'zone')->orderBy('label')->get(['id', 'label']),
                'programmes' => \App\Models\Programme::query()->orderBy('name')->get(['id', 'name']),
                'managers' => \App\Models\User::query()->whereIn('id', $access->projects()->select('responsible_user_id'))->orderBy('name')->get(['id', 'name']),
            ],
            'canCreate' => $access->allows('projets', 'C'),
        ]);
    }

    public function create(Request $request): Response
    {
        abort_unless(Access::for($request->user())->allows('projets', 'C'), 403);

        return Inertia::render('projets/form', $this->formOptions());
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
        Ged::scaffold($project);
        Audit::write('project.create', $project, null, $project->only(['code', 'title', 'status']));

        return redirect()->route('projects.show', $project);
    }

    public function show(Request $request, Project $project): Response
    {
        $this->visible($request, $project);
        $project->load([
            'ministry', 'ugp', 'sector', 'programme', 'responsible', 'stakeholders',
            'agreements.donor', 'agreements.amendments', 'agreements.disbursements', 'agreements.conditions',
            'ptbas.activities', 'logicalIndicators', 'recommendations', 'risks', 'closureChecks', 'reports', 'documents.versions', 'comments.user',
        ]);

        return Inertia::render('projets/show', [
            'project' => $project,
            'statuses' => config('dgf.statuses'),
            'transitions' => config("dgf.transitions.{$project->status}", []),
            'canUpdate' => Access::for($request->user())->allows('projets', 'M') && ! $project->isLocked(),
            'canValidate' => Access::for($request->user())->allows('projets', 'V'),
            'donors' => ReferentialItem::query()->where('type', 'bailleur')->orderBy('label')->get(['id', 'label']),
            'currencies' => ReferentialItem::query()->where('type', 'devise')->orderBy('code')->get(['id', 'code', 'label']),
            'categories' => config('dgf.document_categories'),
            'variance' => $this->variance($project),
        ]);
    }

    public function edit(Request $request, Project $project): Response
    {
        $this->visible($request, $project);
        abort_if($project->isLocked(), 403);
        abort_unless(Access::for($request->user())->allows('projets', 'M'), 403);

        return Inertia::render('projets/form', [
            ...$this->formOptions(),
            'project' => $project,
        ]);
    }

    public function update(Request $request, Project $project): RedirectResponse
    {
        $this->visible($request, $project);
        abort_if($project->isLocked(), 403);
        abort_unless(Access::for($request->user())->allows('projets', 'M'), 403);
        $before = $project->only(['title', 'status', 'ministry_id']);
        $data = $this->validateProject($request, false);
        $project->update(collect($data)->except(['code', 'agreement'])->all());
        Audit::write('project.update', $project, $before, $project->only(['title', 'status', 'ministry_id']));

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
        $data = $request->validate(['status' => ['required', Rule::in(array_keys(config('dgf.statuses')))]]);
        ProjectRules::transition($project, $data['status'], Access::for($request->user()));

        return back();
    }

    public function validateRecord(Request $request, Project $project): RedirectResponse
    {
        $this->visible($request, $project);
        abort_unless(Access::for($request->user())->allows('projets', 'V'), 403);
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
        $this->createAgreement($project, $request->validate($this->agreementRules()));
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

        return back()->with('import_errors', $errors);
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
        $project->closureChecks()->where('component', $data['component'])->update([
            'validated_at' => now(),
            'validated_by' => $request->user()->id,
        ]);
        Audit::write('closure.validate', $project, null, $data);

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

    private function filtered(Request $request)
    {
        return Access::for($request->user())->projects()
            ->when($request->query('q'), fn ($query, $q) => $query->where(fn ($inner) => $inner->where('title', 'like', "%{$q}%")->orWhere('code', 'like', "%{$q}%")))
            ->when($request->query('status'), fn ($query, $status) => $query->where('status', $status))
            ->when($request->query('sector_id'), fn ($query, $id) => $query->where('sector_id', $id))
            ->when($request->query('ministry_id'), fn ($query, $id) => $query->where('ministry_id', $id))
            ->when($request->query('programme_id'), fn ($query, $id) => $query->where('programme_id', $id))
            ->when($request->query('responsible_user_id'), fn ($query, $id) => $query->where('responsible_user_id', $id))
            ->when($request->query('donor_id'), fn ($query, $id) => $query->whereHas('agreements', fn ($a) => $a->where('donor_id', $id)))
            ->when($request->query('zone_id'), fn ($query, $id) => $query->whereJsonContains('zone_ids', (int) $id))
            ->when($request->query('year'), fn ($query, $year) => $query->whereYear('starts_on', (int) $year));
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

    private function formOptions(): array
    {
        return [
            'project' => null,
            'statuses' => config('dgf.statuses'),
            'ministries' => ReferentialItem::query()->where('type', 'ministere')->orderBy('label')->get(['id', 'label']),
            'ugps' => ReferentialItem::query()->where('type', 'ugp')->orderBy('label')->get(['id', 'label']),
            'sectors' => ReferentialItem::query()->where('type', 'secteur')->orderBy('label')->get(['id', 'label']),
            'donors' => ReferentialItem::query()->where('type', 'bailleur')->orderBy('label')->get(['id', 'label']),
            'programmes' => Programme::query()->orderBy('name')->get(['id', 'name']),
            'users' => \App\Models\User::query()->orderBy('name')->get(['id', 'name']),
            'currencies' => ReferentialItem::query()->where('type', 'devise')->orderBy('code')->get(['code', 'label']),
        ];
    }

    private function validateProject(Request $request, bool $withAgreement): array
    {
        $request->merge(collect($request->only(['programme_id', 'ugp_id', 'sector_id', 'responsible_user_id']))
            ->map(fn ($value) => $value === '' ? null : $value)
            ->all());
        return $request->validate([
            'code' => [$withAgreement ? 'required' : 'prohibited', 'string', 'max:40', 'unique:projects,code'],
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'objectives' => ['nullable', 'string'],
            'programme_id' => ['nullable', 'exists:programmes,id'],
            'ministry_id' => ['required', 'exists:referential_items,id'],
            'ugp_id' => ['nullable', 'exists:referential_items,id'],
            'sector_id' => ['nullable', 'exists:referential_items,id'],
            'total_cost_xof' => ['nullable', 'numeric'],
            'starts_on' => ['nullable', 'date'],
            'ends_on' => ['nullable', 'date'],
            'responsible_user_id' => ['nullable', 'exists:users,id'],
            'priority' => ['nullable', 'string'],
            'agreement' => [$withAgreement ? 'required' : 'prohibited', 'array'],
            ...($withAgreement ? $this->prefixedAgreementRules() : []),
        ]);
    }

    private function prefixedAgreementRules(): array
    {
        $rules = [];
        foreach ($this->agreementRules() as $key => $rule) {
            $rules['agreement.'.$key] = $rule;
        }

        return $rules;
    }

    private function agreementRules(): array
    {
        return [
            'donor_id' => ['required', 'exists:referential_items,id'],
            'reference' => ['required', 'string'],
            'financing_type' => ['nullable', 'string'],
            'currency_code' => ['required', 'string', 'size:3'],
            'amount_original' => ['required', 'numeric', 'gt:0'],
            'signed_on' => ['nullable', 'date'],
            'effective_on' => ['nullable', 'date'],
            'disbursement_deadline' => ['nullable', 'date'],
            'closing_on' => ['nullable', 'date'],
            'financial_conditions' => ['nullable', 'string'],
            'is_counterpart' => ['boolean'],
        ];
    }

    private function createAgreement(Project $project, array $data): FinancingAgreement
    {
        return $project->agreements()->create([
            ...$data,
            'is_counterpart' => (bool) ($data['is_counterpart'] ?? false),
        ]);
    }

    private function variance(Project $project): array
    {
        $forecast = '0';
        $actual = '0';
        foreach ($project->ptbas as $ptba) {
            foreach ($ptba->activities as $activity) {
                $forecast = Money::add($forecast, (string) $activity->forecast_amount);
                $actual = Money::add($actual, (string) $activity->actual_amount);
            }
        }

        return ['forecast' => $forecast, 'actual' => $actual, 'gap' => Money::sub($actual, $forecast)];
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
