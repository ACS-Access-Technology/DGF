<?php

namespace App\Http\Controllers;

use App\Models\CounterpartLine;
use App\Models\Exemption;
use App\Support\Access;
use App\Support\Audit;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** Module 7 — tax/customs exemptions and the State counterpart funding (CDC § 5.7). */
class ExemptionController extends Controller
{
    public function index(Request $request): Response
    {
        $access = Access::for($request->user());
        $scope = $access->projects()->select('id');
        $exemptions = Exemption::query()->with(['project:id,code,title', 'reviews.user:id,name'])->withCount(['blockers' => fn ($q) => $q->where('status', 'ouvert')])
            ->whereIn('project_id', $scope)->latest()->get();
        $year = now()->year;
        $lines = CounterpartLine::query()->with('project:id,code,title')->whereIn('project_id', $scope)->where('year', $year)->orderBy('month')->get();

        return Inertia::render('exonerations/index', [
            'exemptions' => $exemptions->map(fn (Exemption $e) => [
                'id' => $e->id, 'reference' => $e->reference, 'nature' => $e->nature, 'administration' => $e->administration,
                'amount' => (float) $e->amount_xof, 'checklist' => $e->checklist, 'status' => $e->status, 'complete' => $e->isComplete(),
                'submitted_on' => $e->submitted_on?->toDateString(), 'decided_on' => $e->decided_on?->toDateString(),
                'elapsed' => $e->submitted_on ? (int) $e->submitted_on->diffInDays($e->decided_on ?? now()) : null,
                'max_days' => $e->max_days, 'late' => $e->isLate(), 'project' => $e->project,
                'reviews' => $e->reviews->map(fn ($r) => ['administration' => $r->administration, 'position' => $r->position, 'status' => $r->status, 'comment' => $r->comment,
                    'acted_at' => $r->acted_at?->toDateString(), 'user' => $r->user?->name])->values(),
                'blockers' => $e->blockers_count,
            ]),
            // EXO-04: average processing delay by administration (decided files).
            'delays' => $exemptions->filter(fn ($e) => $e->decided_on && $e->submitted_on)->groupBy('administration')
                ->map(fn ($g) => round($g->map(fn ($e) => $e->submitted_on->diffInDays($e->decided_on))->avg(), 1)),
            'year' => $year,
            // EXO-05 to EXO-07: monthly needs vs budget vs mobilised, per project, with the gap.
            'counterpart' => $lines->groupBy('project_id')->map(fn ($g) => [
                'project' => $g->first()->project,
                'months' => $g->map(fn (CounterpartLine $l) => ['month' => $l->month, 'need' => (float) $l->need_xof, 'budgeted' => (float) $l->budgeted_xof, 'mobilized' => (float) $l->mobilized_xof])->values(),
                'need' => (float) $g->sum('need_xof'),
                'budgeted' => (float) $g->sum('budgeted_xof'),
                'mobilized' => (float) $g->sum('mobilized_xof'),
            ])->values(),
            // constituting a file (pieces, transmission) belongs to whoever may create one, the UGP included
            'can' => ['create' => $access->allows('exonerations', 'C'), 'update' => $access->allows('exonerations', 'M') || $access->allows('exonerations', 'C'),
                'validate' => ! $access->isExternal() && $access->allows('exonerations', 'V')],
            'options' => [
                'projects' => $access->projects()->with('markets:id,project_id,reference,title')->orderBy('code')->get(['id', 'code', 'title'])
                    ->map(fn ($p) => ['id' => $p->id, 'code' => $p->code, 'title' => $p->title, 'markets' => $p->markets->map->only(['id', 'reference', 'title'])->values()]),
                'administrations' => config('dgf.exemption_administrations'),
                'pieces' => config('dgf.exemption_pieces'),
                'maxDays' => config('dgf.exemption_max_days'),
            ],
        ]);
    }

    /** A new file, in constitution, with the configured pieces to collect (PROJECT_BASELINE § 5 C). */
    public function store(Request $request): RedirectResponse
    {
        $access = Access::for($request->user());
        abort_unless($access->allows('exonerations', 'C'), 403);
        $data = $request->validate([
            'project_id' => ['required', 'integer'],
            'market_id' => ['nullable', 'integer'],
            'nature' => ['required', 'in:douaniere,fiscale'],
            'administration' => ['required', \Illuminate\Validation\Rule::in(config('dgf.exemption_administrations'))],
            'amount_xof' => ['required', 'numeric', 'min:1'],
            'max_days' => ['nullable', 'integer', 'min:1', 'max:365'],
        ]);
        $project = $access->projects()->whereKey($data['project_id'])->firstOrFail();
        if ($data['market_id'] ?? null) {
            abort_unless($project->markets()->whereKey($data['market_id'])->exists(), 422);
        }
        $year = now()->year;
        $next = (int) Exemption::query()->where('reference', 'like', "EXO-{$year}-%")->get(['reference'])
            ->map(fn ($e) => (int) substr($e->reference, -4))->max() + 1;
        $exemption = Exemption::query()->create([
            ...$data, 'reference' => sprintf('EXO-%d-%04d', $year, $next), 'status' => 'constitution', 'is_demo' => false,
            'max_days' => $data['max_days'] ?? config('dgf.exemption_max_days'),
            'checklist' => collect(config('dgf.exemption_pieces'))->map(fn ($label) => ['label' => $label, 'done' => false])->all(),
        ]);
        Audit::write('exemption.create', $exemption, null, ['reference' => $exemption->reference]);

        return back();
    }

    public function toggle(Request $request, Exemption $exemption): RedirectResponse
    {
        $this->authorizeExemption($request, $exemption, ['M', 'C']);
        abort_unless($exemption->status === 'constitution', 422, 'Le dossier est déjà transmis.');
        $index = (int) $request->validate(['index' => ['required', 'integer', 'min:0']])['index'];
        $list = $exemption->checklist;
        abort_unless(isset($list[$index]), 422);
        $list[$index]['done'] = ! ($list[$index]['done'] ?? false);
        $exemption->update(['checklist' => $list]);

        return back();
    }

    /** EXO-03: transmission only with a complete file. */
    public function transmit(Request $request, Exemption $exemption): RedirectResponse
    {
        $this->authorizeExemption($request, $exemption, ['M', 'C']);
        if (! $exemption->isComplete()) {
            throw ValidationException::withMessages(['checklist' => 'Pièces manquantes : le dossier ne peut pas être transmis.']);
        }
        $exemption->update(['status' => 'instruction', 'submitted_on' => now()->toDateString()]);
        Audit::write('exemption.transmit', $exemption, null, ['reference' => $exemption->reference]);
        \App\Services\Exemptions::ensureReviews($exemption);

        return back();
    }

    public function decide(Request $request, Exemption $exemption): RedirectResponse
    {
        $this->authorizeExemption($request, $exemption, 'V');
        abort_unless($exemption->status === 'instruction', 422);
        $data = $request->validate(['status' => ['required', 'in:approuve,rejete']]);
        $exemption->update(['status' => $data['status'], 'decided_on' => now()->toDateString()]);
        Audit::write('exemption.decide', $exemption, null, $data);
        \App\Services\Blockers::liftForExemption($exemption, $request->user());

        return back();
    }

    /** One administration's visa on the shared file (PROJECT_BASELINE § 5 C), recorded by a profile holding « V » on exemptions. */
    public function review(Request $request, Exemption $exemption): RedirectResponse
    {
        $this->authorizeExemption($request, $exemption, 'V');
        abort_unless($exemption->status === 'instruction', 422, 'Le dossier n’est pas en instruction.');
        $data = $request->validate([
            'administration' => ['required', \Illuminate\Validation\Rule::in(config('dgf.exemption_administrations'))],
            'status' => ['required', 'in:vise,complement,rejete'],
            'comment' => ['required_unless:status,vise', 'nullable', 'string', 'max:2000'],
        ]);
        \App\Services\Exemptions::review($exemption, $data['administration'], $data['status'], $data['comment'] ?? null, $request->user());

        return back();
    }

    private function authorizeExemption(Request $request, Exemption $exemption, string|array $actions): void
    {
        $access = Access::for($request->user());
        abort_unless(collect((array) $actions)->contains(fn ($a) => $access->allows('exonerations', $a)), 403);
        abort_unless($access->projects()->whereKey($exemption->project_id)->exists(), 403);
    }
}
