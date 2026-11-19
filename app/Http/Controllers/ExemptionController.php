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
        $exemptions = Exemption::query()->with('project:id,code,title')->whereIn('project_id', $scope)->latest()->get();
        $year = now()->year;
        $lines = CounterpartLine::query()->with('project:id,code,title')->whereIn('project_id', $scope)->where('year', $year)->orderBy('month')->get();

        return Inertia::render('exonerations/index', [
            'exemptions' => $exemptions->map(fn (Exemption $e) => [
                'id' => $e->id, 'reference' => $e->reference, 'nature' => $e->nature, 'administration' => $e->administration,
                'amount' => (float) $e->amount_xof, 'checklist' => $e->checklist, 'status' => $e->status, 'complete' => $e->isComplete(),
                'submitted_on' => $e->submitted_on?->toDateString(), 'decided_on' => $e->decided_on?->toDateString(),
                'elapsed' => $e->submitted_on ? (int) $e->submitted_on->diffInDays($e->decided_on ?? now()) : null,
                'max_days' => $e->max_days, 'late' => $e->isLate(), 'project' => $e->project,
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
            'can' => ['update' => $access->allows('exonerations', 'M'), 'validate' => $access->allows('exonerations', 'V')],
        ]);
    }

    public function toggle(Request $request, Exemption $exemption): RedirectResponse
    {
        $this->authorizeExemption($request, $exemption, 'M');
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
        $this->authorizeExemption($request, $exemption, 'M');
        if (! $exemption->isComplete()) {
            throw ValidationException::withMessages(['checklist' => 'Pièces manquantes : le dossier ne peut pas être transmis.']);
        }
        $exemption->update(['status' => 'instruction', 'submitted_on' => now()->toDateString()]);
        Audit::write('exemption.transmit', $exemption, null, ['reference' => $exemption->reference]);

        return back();
    }

    public function decide(Request $request, Exemption $exemption): RedirectResponse
    {
        $this->authorizeExemption($request, $exemption, 'V');
        abort_unless($exemption->status === 'instruction', 422);
        $data = $request->validate(['status' => ['required', 'in:approuve,rejete']]);
        $exemption->update(['status' => $data['status'], 'decided_on' => now()->toDateString()]);
        Audit::write('exemption.decide', $exemption, null, $data);

        return back();
    }

    private function authorizeExemption(Request $request, Exemption $exemption, string $action): void
    {
        $access = Access::for($request->user());
        abort_unless($access->allows('exonerations', $action), 403);
        abort_unless($access->projects()->whereKey($exemption->project_id)->exists(), 403);
    }
}
