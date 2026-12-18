<?php

namespace App\Http\Controllers;

use App\Models\Market;
use App\Models\NoObjection;
use App\Support\Access;
use App\Support\Audit;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** Module 6 — procurement plans, procedures step by step, no-objection opinions (CDC § 5.6). */
class MarketController extends Controller
{
    public function index(Request $request): Response
    {
        $access = Access::for($request->user());
        $markets = Market::query()->with(['project:id,code,title', 'noObjections'])
            ->whereIn('project_id', $access->projects()->select('id'))
            ->orderBy('project_id')->get();
        $stages = array_keys(Market::STAGES);

        // PPM-05: average delay (actual − planned, in days) per stage, to expose bottlenecks.
        $delays = collect($stages)->mapWithKeys(function ($stage) use ($markets) {
            $gaps = $markets->map(function (Market $m) use ($stage) {
                $planned = $m->planned[$stage] ?? null;
                $actual = $m->actual[$stage] ?? null;

                return $planned && $actual ? (int) round((strtotime($actual) - strtotime($planned)) / 86400) : null;
            })->filter(fn ($v) => $v !== null);

            return [$stage => $gaps->count() ? round($gaps->avg(), 1) : null];
        });
        $anos = $markets->flatMap->noObjections;

        return Inertia::render('marches/index', [
            'stages' => Market::STAGES,
            'markets' => $markets->map(fn (Market $m) => [
                'id' => $m->id,
                'reference' => $m->reference,
                'title' => $m->title,
                'procedure' => $m->procedure,
                'method' => $m->method,
                'estimated' => (float) $m->estimated_xof,
                'contract' => $m->contract_xof === null ? null : (float) $m->contract_xof,
                'contractor' => $m->contractor,
                'approval' => $m->approvalAuthority(),
                'stage' => $m->stage,
                'planned' => $m->planned ?? [],
                'actual' => $m->actual ?? [],
                'physical' => $m->physical_rate,
                'blockage' => $m->blockage,
                'project' => $m->project,
                'anos' => $m->noObjections->map(fn (NoObjection $a) => [
                    'id' => $a->id, 'authority' => $a->authority, 'subject' => $a->subject, 'requested_on' => $a->requested_on->toDateString(),
                    'answered_on' => $a->answered_on?->toDateString(), 'decision' => $a->decision, 'elapsed' => $a->elapsedDays(), 'target' => $a->target_days, 'late' => $a->isLate(),
                    'canAnswer' => $a->answered_on === null && self::canAnswer($access, $a->setRelation('market', $m)),
                ]),
            ]),
            'delays' => $delays,
            'anoStats' => [
                'pending' => $anos->whereNull('answered_on')->count(),
                'late' => $anos->filter->isLate()->count(),
                'byAuthority' => $anos->groupBy('authority')->map(fn ($group) => round($group->map->elapsedDays()->avg(), 1)),
            ],
            'can' => ['create' => $access->allows('marches', 'C'), 'update' => $access->allows('marches', 'M'), 'validate' => $access->allows('marches', 'V')],
        ]);
    }

    /** PPM-03: record the actual date of the current stage and move to the next one. */
    public function advance(Request $request, Market $market): RedirectResponse
    {
        $this->authorizeMarket($request, $market, 'M');
        $stages = array_keys(Market::STAGES);
        $index = array_search($market->stage, $stages, true);
        abort_if($index === false || $index === count($stages) - 1, 422, 'Le marché est déjà en exécution.');
        $data = $request->validate(['date' => ['required', 'date', 'before_or_equal:today']]);
        $actual = $market->actual ?? [];
        $actual[$market->stage] = $data['date'];
        $before = $market->stage;
        $market->update(['actual' => $actual, 'stage' => $stages[$index + 1]]);
        Audit::write('market.advance', $market, ['stage' => $before], ['stage' => $market->stage]);

        return back();
    }

    /** PPM-04: request a no-objection opinion from the DGMP or the partner. */
    public function requestAno(Request $request, Market $market): RedirectResponse
    {
        $this->authorizeMarket($request, $market, 'M');
        $data = $request->validate(['authority' => ['required', 'in:DGMP,PTF'], 'subject' => ['required', 'string', 'max:255'], 'target_days' => ['nullable', 'integer', 'min:1', 'max:120']]);
        $ano = $market->noObjections()->create([...$data, 'requested_on' => now()->toDateString(), 'target_days' => $data['target_days'] ?? 21]);
        Audit::write('ano.request', $ano, null, $data);

        return back();
    }

    public function answerAno(Request $request, NoObjection $ano): RedirectResponse
    {
        abort_unless(self::canAnswer(Access::for($request->user()), $ano), 403);
        abort_if($ano->answered_on !== null, 422, 'Cet avis a déjà reçu une réponse.');
        $data = $request->validate(['decision' => ['required', 'in:favorable,defavorable,reserve']]);
        $ano->update(['decision' => $data['decision'], 'answered_on' => now()->toDateString()]);
        Audit::write('ano.answer', $ano, null, $data);
        \App\Services\Blockers::liftForAno($ano, $request->user());

        return back();
    }

    /**
     * Who answers an ANO (PROJECT_BASELINE § 5 D): the PTF for its own ANO on a project it finances, the DGMP for a national
     * ANO on its projects, or an internal profile holding « V » on procurement who transcribes the answer.
     */
    public static function canAnswer(Access $access, NoObjection $ano): bool
    {
        if (! $access->projects()->whereKey($ano->market->project_id)->exists()) {
            return false;
        }
        $roles = $access->roleCodes();

        return ($ano->authority === 'PTF' && in_array('ptf', $roles, true))
            || ($ano->authority === 'DGMP' && in_array('dgmp', $roles, true))
            || (! $access->isExternal() && $access->allows('marches', 'V'));
    }

    private function authorizeMarket(Request $request, Market $market, string $action): void
    {
        $access = Access::for($request->user());
        abort_unless($access->allows('marches', $action), 403);
        abort_unless($access->projects()->whereKey($market->project_id)->exists(), 403);
    }
}
