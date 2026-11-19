<?php

namespace App\Http\Controllers;

use App\Models\Document;
use App\Models\Project;
use App\Models\Report;
use App\Services\Ged;
use App\Services\IndicatorCalculator;
use App\Services\Rates;
use App\Support\Access;
use App\Support\Audit;
use App\Support\Money;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

/** Module 11 — automated reports (CDC § 5.11): templates, generation from live data, review circuit, exports, GED archive. */
class ReportController extends Controller
{
    public const TEMPLATES = [
        'projet' => 'Rapport d’avancement de projet',
        'portefeuille' => 'Synthèse du portefeuille',
        'financier' => 'Exécution financière et physique',
        'trimestriel' => 'Rapport trimestriel de suivi',
        'annuel' => 'Rapport annuel de suivi de l’exécution des projets',
    ];

    public function index(Request $request): Response
    {
        $access = Access::for($request->user());
        $reports = Report::query()->with(['project:id,code', 'author:id,name', 'validator:id,name'])
            ->where(fn ($q) => $q->whereNull('project_id')->orWhereIn('project_id', $access->projects()->select('id')))
            ->latest()->get();

        return Inertia::render('rapports/index', [
            'templates' => self::TEMPLATES,
            'reports' => $reports,
            'projects' => $access->projects()->orderBy('code')->get(['id', 'code', 'title']),
            'can' => ['create' => $access->allows('rapports', 'C'), 'update' => $access->allows('rapports', 'M'), 'validate' => $access->allows('rapports', 'V')],
        ]);
    }

    /** RAP-03 / RAP-04 / RAP-05: generate a report pre-filled with the platform data of the user's scope. */
    public function store(Request $request): RedirectResponse
    {
        $access = Access::for($request->user());
        abort_unless($access->allows('rapports', 'C'), 403);
        $data = $request->validate([
            'template' => ['required', Rule::in(array_keys(self::TEMPLATES))],
            'period' => ['required', 'regex:/^\d{4}(-(0[1-9]|1[0-2]|T[1-4]))?$/'],
            'project_id' => ['nullable', 'required_if:template,projet', 'integer'],
        ]);
        $projects = $access->projects()->with(['agreements.amendments', 'agreements.disbursements', 'ptbas.activities', 'recommendations', 'risks', 'logicalIndicators'])
            ->when($data['template'] === 'projet', fn ($q) => $q->whereKey($data['project_id']))->get();
        abort_if($data['template'] === 'projet' && $projects->isEmpty(), 403);

        $report = Report::query()->create([
            'template' => $data['template'],
            'title' => self::TEMPLATES[$data['template']].($data['template'] === 'projet' ? ' — '.$projects->first()->code : '').' — '.$data['period'],
            'period' => $data['period'],
            'project_id' => $data['template'] === 'projet' ? $projects->first()->id : null,
            'payload' => $this->payload($projects, $data['period']),
            'generated_by' => $request->user()->id,
        ]);
        Audit::write('report.generate', $report, null, ['template' => $report->template]);

        return back();
    }

    /** RAP-06: analysis comments, then submission to the validation circuit. */
    public function submit(Request $request, Report $report): RedirectResponse
    {
        $this->authorizeReport($request, $report, 'C');
        abort_unless(in_array($report->status, ['brouillon', 'rejete'], true), 422);
        $data = $request->validate(['analysis' => ['required', 'string', 'min:20']]);
        $report->update(['analysis' => $data['analysis'], 'status' => 'soumis']);
        Audit::write('report.submit', $report);

        return back();
    }

    /** Validation by DG / Director / Sub-director; rejection needs a reason; a validated report is archived in the GED (RAP-09). */
    public function decide(Request $request, Report $report): RedirectResponse
    {
        $this->authorizeReport($request, $report, 'V');
        abort_unless($report->status === 'soumis', 422);
        $data = $request->validate(['decision' => ['required', 'in:valide,rejete'], 'reason' => ['required_if:decision,rejete', 'nullable', 'string']]);
        $report->update(['status' => $data['decision'], 'decision_reason' => $data['reason'] ?? null, 'validated_by' => $request->user()->id]);
        if ($data['decision'] === 'valide') {
            $report->update(['document_id' => $this->archive($report)->id]);
        }
        Audit::write('report.'.$data['decision'], $report, null, ['reason' => $data['reason'] ?? null]);

        return back();
    }

    /** RAP-08: PDF (print view), Word (HTML document opened by Word), Excel (CSV, UTF-8 with BOM). */
    public function export(Request $request, Report $report, string $format): HttpResponse
    {
        $this->authorizeReport($request, $report, 'L');
        $name = str($report->title)->slug();
        Audit::write('report.export', $report, null, ['format' => $format]);

        return match ($format) {
            'pdf' => response($this->html($report, true)),
            'word' => response($this->html($report, false), 200, ['Content-Type' => 'application/msword', 'Content-Disposition' => "attachment; filename=\"{$name}.doc\""]),
            'excel' => response("\u{FEFF}".$this->csv($report), 200, ['Content-Type' => 'text/csv; charset=UTF-8', 'Content-Disposition' => "attachment; filename=\"{$name}.csv\""]),
            default => abort(404),
        };
    }

    public function payload($projects, string $period): array
    {
        $today = now()->toDateString();
        $month = preg_match('/^\d{4}-\d{2}$/', $period) ? $period : now()->format('Y-m');
        $rows = $projects->map(function (Project $p) use ($today, $month) {
            $envelope = $disbursed = $committed = '0';
            foreach ($p->agreements->where('is_counterpart', false) as $a) {
                $ceiling = Money::add((string) $a->amount_original, (string) $a->amendments->where('kind', 'avenant')->sum('amount_delta'));
                $envelope = Money::add($envelope, Money::convert($ceiling, Rates::at($a->currency_code, $today)['rate']));
                $disbursed = Money::add($disbursed, (string) $a->disbursements->where('kind', 'disbursement')->sum('amount_xof'));
                $committed = Money::add($committed, (string) $a->disbursements->where('kind', 'commitment')->sum('amount_xof'));
            }
            $rates = $p->ptbas->sortByDesc('year')->first()?->activities->pluck('physical_rate')->filter(fn ($v) => $v !== null);
            $indicators = IndicatorCalculator::forProject($p, $month);

            return [
                'code' => $p->code, 'title' => $p->title, 'status' => $p->status,
                'envelope' => (float) $envelope, 'committed' => (float) $committed, 'disbursed' => (float) $disbursed,
                'rate' => Money::percent($disbursed, $envelope), 'physical' => $rates && $rates->count() ? round($rates->avg(), 1) : null,
                'recommendations' => $indicators['IND-07'], 'logframe' => $indicators['IND-08'],
                'risks' => $p->risks->pluck('nature')->values()->all(),
            ];
        })->values();
        $envelope = $rows->sum('envelope');

        return [
            'generated_at' => now()->toIso8601String(),
            'projects' => $rows->all(),
            'totals' => ['projects' => $rows->count(), 'envelope' => $envelope, 'disbursed' => $rows->sum('disbursed'), 'rate' => $envelope > 0 ? round($rows->sum('disbursed') / $envelope * 100, 1) : null],
            'demo' => true,
        ];
    }

    private function html(Report $report, bool $print): string
    {
        return view('reports.document', ['report' => $report, 'print' => $print, 'statuses' => config('dgf.statuses')])->render();
    }

    private function csv(Report $report): string
    {
        $lines = [['Code', 'Projet', 'Statut', 'Enveloppe FCFA', 'Engagé FCFA', 'Décaissé FCFA', 'Taux décaissé %', 'Exécution physique %', 'Recommandations mises en œuvre %']];
        foreach ($report->payload['projects'] as $p) {
            $lines[] = [$p['code'], $p['title'], $p['status'], round($p['envelope']), round($p['committed']), round($p['disbursed']), $p['rate'], $p['physical'], $p['recommendations']];
        }

        return collect($lines)->map(fn ($l) => collect($l)->map(fn ($v) => '"'.str_replace('"', '""', (string) $v).'"')->implode(';'))->implode("\r\n");
    }

    private function archive(Report $report): Document
    {
        $folder = $report->project ? Ged::folder($report->project, 'Documents_strategiques') : 'Rapports_institutionnels';
        $name = str($report->title)->slug().'.html';
        $content = $this->html($report, false);
        Storage::disk('local')->put("ged/$folder/$name", $content);
        $document = Document::query()->create([
            'project_id' => $report->project_id, 'category' => 'Documents_strategiques', 'title' => $report->title, 'folder' => $folder,
            'keywords' => 'rapport, '.$report->template, 'retention_years' => 10, 'scan_status' => 'controle_simule', 'validated_at' => now(), 'is_demo' => $report->is_demo,
        ]);
        $document->versions()->create(['version_label' => 'VF', 'original_name' => $name, 'stored_name' => $name, 'path' => "ged/$folder/$name", 'mime' => 'text/html', 'size' => strlen($content), 'hash' => hash('sha256', $content), 'uploaded_by' => $report->validated_by]);

        return $document;
    }

    private function authorizeReport(Request $request, Report $report, string $action): void
    {
        $access = Access::for($request->user());
        abort_unless($access->allows('rapports', $action), 403);
        abort_unless($report->project_id === null || $access->projects()->whereKey($report->project_id)->exists(), 403);
    }
}
