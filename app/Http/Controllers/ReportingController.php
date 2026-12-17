<?php

namespace App\Http\Controllers;

use App\Models\Activity;
use App\Models\AuditLog;
use App\Models\Exemption;
use App\Models\Indicator;
use App\Models\Declaration;
use App\Models\MonthlyReport;
use App\Models\NoObjection;
use App\Models\Project;
use App\Models\User;
use App\Notifications\DgfNotice;
use App\Services\Attention;
use App\Services\Blockers;
use App\Services\Ged;
use App\Services\IndicatorCalculator;
use App\Services\Portfolio;
use App\Services\ReportRecipients;
use App\Support\Access;
use App\Support\Audit;
use App\Support\Money;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * « Reporting et exports » (PROJECT_BASELINE § 7): the UGP monthly report, applied to the shared project record, and
 * one-click reports in three templates, computed on the user's scope, with preview and history. The templates are
 * provisional until the official ones are supplied.
 */
class ReportingController extends Controller
{
    public const FORMATS = ['dseppp' => 'Canevas DSEPPP', 'bailleur' => 'Format bailleur', 'ministere' => 'Synthèse ministère'];

    /** Templates offered to each context: the DSEPPP sees the three, the PTF its donor format, the ministry its summary. */
    private const BY_CONTEXT = ['dseppp' => ['dseppp', 'bailleur', 'ministere'], 'ptf' => ['bailleur'], 'ministere' => ['ministere'], 'ugp' => []];

    public function index(Request $request): Response
    {
        $access = Access::for($request->user());
        abort_if($access->hasRole('ptf'), 403);
        $entry = $this->canReport($access);
        $projects = $entry
            ? $access->projects()->with(['ptbas.activities', 'markets.noObjections', 'exemptions', 'ministry', 'agreements.donor', 'monthlyReports' => fn ($q) => $q->with('recipients.user:id,name')->latest('period')])->orderBy('code')->get()
            : collect();

        return Inertia::render('reporting/index', [
            'period' => now()->format('Y-m'),
            'entry' => $projects->map(fn (Project $p) => [
                'id' => $p->id,
                'code' => $p->code,
                'title' => $p->title,
                'ptba' => ($ptba = $p->ptbas->sortByDesc('year')->first()) ? [
                    'year' => $ptba->year,
                    'activities' => $ptba->activities->map->only(['id', 'title', 'responsible', 'due_on', 'forecast_amount', 'actual_amount', 'physical_rate'])->values(),
                ] : null,
                'anos' => $p->markets->flatMap(fn ($m) => $m->noObjections->whereNull('answered_on')->map(fn (NoObjection $a) => [
                    'id' => $a->id, 'label' => "{$m->reference} · {$a->subject}", 'authority' => $a->authority, 'elapsed' => $a->elapsedDays(), 'target' => $a->target_days,
                ]))->values(),
                'exemptions' => $p->exemptions->whereNotIn('status', ['approuve', 'rejete'])->map(fn (Exemption $e) => ['id' => $e->id, 'label' => "{$e->reference} · {$e->administration}"])->values(),
                'last' => ($r = $p->monthlyReports->first()) ? ['period' => $r->period, 'submitted_at' => $r->submitted_at?->toDateString()] : null,
                'recipients' => ReportRecipients::forProject($p)->all(),
                'institutions' => ReportRecipients::INSTITUTIONS,
                'withoutAccount' => ReportRecipients::WITHOUT_ACCOUNT,
                'sent' => ($r = $p->monthlyReports->first()) ? $r->recipients->map(fn ($row) => [
                    'name' => $row->user?->name, 'organization' => $row->organization, 'kind' => $row->kind,
                ])->values() : [],
            ])->values(),
            'dossiers' => Declaration::query()->whereIn('project_id', $access->projects()->select('id'))->with(['project:id,code', 'author:id,name'])->latest()->limit(30)->get(),
            'canDeclare' => $access->hasRole('ugp') || $access->hasRole('ministere') || $access->hasRole('ptf') || (! $access->isExternal() && $access->allows('projets', 'M')),
            'canReview' => ! $access->isExternal() && $access->allows('projets', 'M') && ! ($access->hasRole('ugp') && count($access->roleCodes()) === 1),
            'declarationTypes' => config('dgf.declaration_types'),
            'declareProjects' => $access->projects()->orderBy('code')->get(['id', 'code', 'title']),
            'formats' => collect(self::FORMATS)->only($this->formats($access))->all(),
            'declarations' => in_array('dseppp', $this->formats($access), true) ? $this->declarations($access) : null,
            'history' => AuditLog::query()->where('user_id', $request->user()->id)->where('action', 'report.export')->latest()->limit(10)->get(['id', 'created_at', 'after'])
                ->map(fn ($l) => ['id' => $l->id, 'at' => $l->created_at->toIso8601String(), 'key' => $l->after['format'] ?? null, 'format' => self::FORMATS[$l->after['format'] ?? ''] ?? ($l->after['format'] ?? ''), 'type' => $l->after['type'] ?? 'pdf']),
        ]);
    }

    /**
     * UGP monthly report: PTBA actuals and physical rates, difficulties, an optional attachment and an optional blocker on a
     * pending ANO or an exemption file, applied together to the shared project record (one transaction, audited).
     */
    public function submit(Request $request): RedirectResponse
    {
        $access = Access::for($request->user());
        abort_unless($this->canReport($access), 403);
        $data = $request->validate([
            'project_id' => ['required', 'integer'],
            'period' => ['required', 'date_format:Y-m'],
            'activities' => ['array'],
            'activities.*.id' => ['required', 'integer'],
            'activities.*.physical_rate' => ['nullable', 'numeric', 'between:0,100'],
            'activities.*.actual_amount' => ['nullable', 'numeric', 'min:0'],
            'difficulties' => ['nullable', 'string', 'max:5000'],
            'blocker_kind' => ['nullable', Rule::in(['ano', 'exoneration'])],
            'blocker_target' => ['required_with:blocker_kind', 'nullable', 'integer'],
            'blocker_description' => ['required_with:blocker_kind', 'nullable', 'string', 'min:10', 'max:2000'],
            'file' => ['nullable', 'file', 'max:'.config('dgf.max_upload_kb'), 'mimes:'.implode(',', config('dgf.allowed_mimes'))],
        ]);
        $project = $access->projects()->whereKey($data['project_id'])->firstOrFail();
        $chosen = $request->validate([
            'recipients' => ['required', 'array', 'min:1'],
            'recipients.*.user_id' => ['nullable', 'required_without:recipients.*.institution', 'integer', 'distinct'],
            // an institution without account is recorded on the report, always in copy: the principal recipient is a person who receives it
            'recipients.*.institution' => ['nullable', Rule::in(ReportRecipients::WITHOUT_ACCOUNT), 'distinct'],
            'recipients.*.kind' => ['required', Rule::in(['principal', 'copie'])],
        ]);
        $allowed = ReportRecipients::forProject($project)->keyBy('id');
        $institutions = collect($chosen['recipients'])->filter(fn ($row) => empty($row['user_id']) && ! empty($row['institution']))->map(fn ($row) => [...$row, 'kind' => 'copie']);
        $recipients = collect($chosen['recipients'])->filter(fn ($row) => ! empty($row['user_id']) && $allowed->has($row['user_id']));
        if ($recipients->count() + $institutions->count() !== count($chosen['recipients']) || $recipients->where('kind', 'principal')->isEmpty()) {
            throw \Illuminate\Validation\ValidationException::withMessages(['recipients' => 'Choisissez un destinataire principal parmi les comptes liés à ce projet.']);
        }
        $ano = ($data['blocker_kind'] ?? null) === 'ano'
            ? NoObjection::query()->whereKey($data['blocker_target'])->whereNull('answered_on')->whereHas('market', fn ($q) => $q->where('project_id', $project->id))->firstOrFail()
            : null;
        $exemption = ($data['blocker_kind'] ?? null) === 'exoneration' ? $project->exemptions()->whereKey($data['blocker_target'])->firstOrFail() : null;

        $report = DB::transaction(function () use ($data, $project, $request, $recipients, $allowed, $institutions) {
            $activities = Activity::query()->with('ptba')->whereIn('id', collect($data['activities'] ?? [])->pluck('id'))->get()->keyBy('id');
            foreach ($data['activities'] ?? [] as $row) {
                $activity = $activities->get($row['id']);
                abort_unless($activity && $activity->ptba->project_id === $project->id, 404);
                // only actuals are written: the validated PTBA fixes the plan (titles, forecasts), not its execution
                $before = $activity->only(['physical_rate', 'actual_amount']);
                $activity->fill(['physical_rate' => $row['physical_rate'], 'actual_amount' => $row['actual_amount'] ?? 0]);
                if ($activity->isDirty()) {
                    $activity->save();
                    Audit::write('ptba.progress', $activity, $before, $activity->only(['physical_rate', 'actual_amount']));
                }
            }
            $document = $request->hasFile('file')
                ? Ged::store($project, $request->file('file'), $request->user(), ['category' => 'Documents_projets', 'title' => "Rapport mensuel {$data['period']} – {$project->code}"], 'V1')
                : null;
            $report = MonthlyReport::query()->updateOrCreate(['project_id' => $project->id, 'period' => $data['period']], [
                'difficulties' => $data['difficulties'] ?? null, 'submitted_by' => $request->user()->id, 'submitted_at' => now(), 'is_demo' => (bool) $project->is_demo,
                ...($document ? ['document_id' => $document->id] : []),
            ]);
            $report->recipients()->delete();
            foreach ($recipients as $row) {
                $person = $allowed[$row['user_id']];
                $report->recipients()->create(['user_id' => $person['id'], 'kind' => $row['kind'], 'organization' => $person['organization'], 'institution' => $person['institution']]);
            }
            foreach ($institutions as $row) {
                $report->recipients()->create(['user_id' => null, 'kind' => 'copie', 'organization' => ReportRecipients::INSTITUTIONS[$row['institution']], 'institution' => $row['institution']]);
            }
            Audit::write('report.monthly', $report, null, ['period' => $data['period'], 'activities' => count($data['activities'] ?? []), 'recipients' => $recipients->pluck('user_id')->all(), 'institutions' => $institutions->pluck('institution')->values()->all()]);

            return $report;
        });

        foreach ($recipients as $row) {
            $person = User::query()->find($row['user_id']);
            $person?->notify(new DgfNotice(
                $row['kind'] === 'principal' ? 'Rapport mensuel à traiter' : 'Rapport mensuel en copie',
                "{$project->code} · {$data['period']} · ".($row['kind'] === 'principal' ? 'destinataire principal' : 'copie').'.',
                "/projets/{$project->id}",
            ));
        }

        if ($ano || $exemption) {
            Blockers::report($project, $ano ? 'ano' : 'exoneration', $ano, $exemption, $data['blocker_description'], $request->user(), $report->id, $report->document_id);
        }

        return back()->with('status', 'Rapport mensuel enregistré : la fiche projet est à jour pour tous les acteurs.');
    }

    /** A template as CSV (opens in Excel), as a printable page (PDF from the browser) or as an in-page preview (not logged). */
    public function export(Request $request, string $format): StreamedResponse|\Illuminate\Http\Response
    {
        $access = Access::for($request->user());
        abort_if($access->hasRole('ptf'), 403);
        abort_unless(in_array($format, $this->formats($access), true), 404);
        $type = in_array($request->query('type'), ['csv', 'apercu'], true) ? $request->query('type') : 'pdf';
        $projects = $access->projects()->with(Portfolio::WITH)->orderBy('code')->get();
        $rows = Attention::rows($projects, now()->toDateString());
        $groups = $this->groups($rows, $format);
        if ($type !== 'apercu') {
            Audit::write('report.export', null, null, ['format' => $format, 'type' => $type]);
        }
        $indicators = $format === 'dseppp' ? $this->indicators($projects, $rows) : [];

        if ($type === 'csv') {
            return response()->streamDownload(function () use ($groups, $format, $indicators) {
                $out = fopen('php://output', 'w');
                fwrite($out, "\xEF\xBB\xBF"); // BOM: Excel reads the accents
                foreach ($indicators as $i) {
                    fputcsv($out, ['indicateur', $i['code'], $i['label'], $i['value']], ';');
                }
                fputcsv($out, [self::GROUP[$format], 'code', 'projet', 'statut', 'financement_fcfa', 'decaisse_fcfa', 'taux_decaissement', 'execution_physique', 'date_limite', 'alertes'], ';');
                foreach ($groups as $label => $items) {
                    foreach ($items as $r) {
                        fputcsv($out, [$label, $r['code'], $r['title'], config("dgf.statuses.{$r['status']}"), $r['envelope'], $r['disbursed'], $r['rate'], $r['physical'], $r['deadline'], implode(' | ', $r['reasons'])], ';');
                    }
                }
                fclose($out);
            }, "rapport-{$format}-".now()->format('Y-m-d').'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
        }

        $view = view('reports.scoped', [
            'title' => self::FORMATS[$format],
            'groupLabel' => self::GROUP[$format],
            'groups' => $groups,
            'indicators' => $indicators,
            'preview' => $type === 'apercu',
            'asOf' => now()->format('d/m/Y'),
            'statuses' => config('dgf.statuses'),
        ]);
        if (! $request->boolean('telecharger')) {
            return response($view->render());
        }

        // AD-31: the same page rendered as a PDF file; no remote fetch, the logo is read from public/ only
        $pdf = new \Dompdf\Dompdf(['isRemoteEnabled' => false, 'chroot' => public_path(), 'defaultMediaType' => 'print', 'defaultFont' => 'DejaVu Sans']);
        $pdf->loadHtml($view->with('logo', public_path('brand/dgf.png'))->render(), 'UTF-8');
        $pdf->setPaper('A4', 'landscape');
        $pdf->render();

        return response($pdf->output(), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="rapport-'.$format.'-'.now()->format('Y-m-d').'.pdf"',
        ]);
    }

    private const GROUP = ['dseppp' => 'Statut', 'bailleur' => 'Bailleur', 'ministere' => 'Ministère'];

    /** The UGP context reports on its own projects. */
    /**
     * Follow-up of the UGP monthly reports (static mock-up « Suivi de l'équipe »): for the month just closed, which
     * projects of the scope that are in force or in execution have reported, and when. No deadline is applied (Q37).
     */
    private function declarations(Access $access): array
    {
        $period = now()->subMonthNoOverflow()->format('Y-m');
        $projects = $access->projects()->whereIn('status', ['en_vigueur', 'en_execution', 'proroge', 'suspendu'])
            ->with(['monthlyReports' => fn ($q) => $q->latest('period')])->orderBy('code')->get(['id', 'code', 'title', 'status']);

        return [
            'period' => $period,
            'rows' => $projects->map(function (Project $p) use ($period) {
                $report = $p->monthlyReports->firstWhere('period', $period);
                $last = $p->monthlyReports->first();

                return [
                    'id' => $p->id, 'code' => $p->code, 'title' => $p->title,
                    'receivedAt' => $report?->submitted_at?->toDateString(),
                    'lastPeriod' => $last?->period,
                ];
            })->values()->all(),
        ];
    }

    private function canReport(Access $access): bool
    {
        return $access->hasRole('ugp') && $access->allows('projets', 'M');
    }

    private function formats(Access $access): array
    {
        $context = $access->activeContext() ?? collect($access->contexts())->first() ?? ($access->isExternal() ? 'ugp' : 'dseppp');

        return self::BY_CONTEXT[$context] ?? [];
    }

    /** The ten common indicators of the portfolio for the current month (method not settled: shown as such). */
    private function indicators(Collection $projects, Collection $rows): array
    {
        [$start, $end] = IndicatorCalculator::bounds(now()->format('Y-m'));
        $values = IndicatorCalculator::consolidated($projects, $rows->keyBy('id'), $start, $end);

        return Indicator::query()->whereIn('code', array_keys(array_diff_key($values, ['context' => 1])))->where('code', '!=', 'IND-08')->orderBy('code')->get(['code', 'label', 'unit'])
            ->map(fn ($i) => ['code' => $i->code, 'label' => $i->label, 'value' => match (true) {
                $values[$i->code] === null => 'Méthode à préciser ou donnée absente',
                $i->unit === 'devise' => number_format((float) $values[$i->code], 0, ',', ' ').' FCFA',
                $i->unit === 'jours' => $values[$i->code].' j',
                default => number_format((float) $values[$i->code], 1, ',', ' ').' %',
            }])->all();
    }

    /** Portfolio rows by status (DSEPPP), by donor (a project financed by two donors appears under both, with that donor's share) or by ministry. */
    private function groups(Collection $rows, string $format): Collection
    {
        return match ($format) {
            'dseppp' => $rows->groupBy(fn ($r) => config("dgf.statuses.{$r['status']}", $r['status'])),
            'ministere' => $rows->groupBy(fn ($r) => $r['ministry'] ?? 'Non renseigné')->sortKeys(),
            default => $rows->flatMap(fn ($r) => collect($r['donors'])->map(fn ($d) => [
                ...$r,
                'group' => $d['label'] ?? 'Non renseigné',
                'envelope' => $d['envelope'],
                'disbursed' => $d['disbursed'],
                'rate' => Money::percent($d['disbursed'], $d['envelope']),
            ]))->groupBy('group')->sortKeys(),
        };
    }
}
