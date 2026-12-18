<?php

namespace Database\Seeders;

use App\Models\Amendment;
use App\Models\CounterpartLine;
use App\Models\Disbursement;
use App\Models\Exemption;
use App\Models\ExpenditureEvent;
use App\Models\FinancingAgreement;
use App\Models\Market;
use App\Models\NoObjection;
use App\Models\Project;
use App\Models\ProjectStep;
use App\Models\StatusRequest;
use App\Models\User;
use App\Services\Rates;
use App\Support\Money;
use Illuminate\Database\Seeder;

/**
 * Owner request of 30/11/2026: realistic data, as few late projects as possible, and the FCFA (XOF) as the only
 * currency. Idempotent: it only moves dates that are already overdue, completes what is missing and converts what is
 * not yet in FCFA; it never touches a rule. After it runs, PRJ-09 (signed, not in force) stays the one late project
 * and PRJ-06 is to be watched, with a prorogation request waiting for the DSEPPP opinion.
 */
class DemoRealismSeeder extends Seeder
{
    public function run(): void
    {
        $this->convertToFcfa();

        // the projects restored for the map (01/12/2026) follow the same realism as the kept ones
        $projects = Project::query()->whereIn('code', [...DemoScopeSeeder::KEEP, ...DemoScopeSeeder::MAP])->get()->keyBy('code');
        if ($projects->isEmpty()) {
            return;
        }
        $today = now()->startOfDay();

        // project steps follow the life cycle (timeline): past stages done, the current one within the year, later ones after
        $projects->each(fn (Project $p) => $this->stepCalendar($p, $today));

        // State counterpart: the year's needs are entered in the budget
        CounterpartLine::query()->whereIn('project_id', $projects->pluck('id'))->whereColumn('budgeted_xof', '<', 'need_xof')
            ->get()->each(fn (CounterpartLine $l) => $l->update(['budgeted_xof' => $l->need_xof]));

        // pending no-objection requests: recent, within their delay
        NoObjection::query()->whereNull('answered_on')->get()->each(function (NoObjection $n) use ($today) {
            if ($n->requested_on && $n->requested_on->copy()->addDays((int) $n->target_days)->lt($today)) {
                $n->update(['requested_on' => $today->copy()->subDays(max(1, (int) floor($n->target_days / 2)))->toDateString()]);
            }
        });

        $this->exemptionActs($projects);
        $this->maturity($projects->get('PRJ-12'));
        $this->closingDisbursements($projects->get('PRJ-01'));
        $this->prorogationRequest($projects->get('PRJ-06'));

        // preconditions: only PRJ-09 (signed, not in force) keeps overdue ones; elsewhere they fall due in the coming weeks
        \App\Models\PrecedentCondition::query()->whereNotIn('status', ['satisfaite', 'non_applicable'])->whereDate('due_on', '<', $today)
            ->whereHas('agreement', fn ($q) => $q->whereIn('project_id', $projects->where('code', '!=', 'PRJ-09')->pluck('id')))->get()
            ->each(fn ($c) => $c->update(['due_on' => $today->copy()->addWeekdays(20 + ($c->id % 6) * 5)->toDateString()]));

        // exemption files under instruction within their delay; risks kept, without a suspension flag
        // the delay runs from the date the current administration holds the file (Alerts, A06): 10 days, within every delay
        Exemption::query()->whereIn('project_id', $projects->pluck('id'))->whereNotIn('status', ['approuve', 'rejete', 'applique', 'arrete'])->get()
            ->filter(fn (Exemption $e) => ($e->held_since ?? $e->submitted_on)?->lt($today->copy()->subDays(10)))
            ->each(fn (Exemption $e) => $e->update(['held_since' => $today->copy()->subDays(10)->toDateString()] + ($e->submitted_on?->lt($today->copy()->subDays(10)) ? ['submitted_on' => $today->copy()->subDays(10)->toDateString()] : [])));
        \App\Models\ProjectRisk::query()->whereIn('project_id', $projects->pluck('id'))->where('suspension_risk', true)->update(['suspension_risk' => false, 'severity' => 'moyenne']);

        // a disbursement deadline within six months without a prorogation request only stays on PRJ-06, which has its request
        FinancingAgreement::query()->whereIn('project_id', $projects->where('code', '!=', 'PRJ-06')->whereIn('status', ['en_vigueur', 'en_execution'])->pluck('id'))
            ->where('is_counterpart', false)->whereDate('disbursement_deadline', '<', $today->copy()->addMonths(7))->get()
            ->each(fn (FinancingAgreement $a) => $a->update(['disbursement_deadline' => $today->copy()->addMonths(14)->startOfMonth()->addDays(9)->toDateString()]));
        $this->testRecord($projects->get('PRJ-01'));
        $this->spreadCatchUps();
        $this->programmes($projects);
        $this->monthlyReports($projects);
        $this->expenditureFiles($projects);
        $this->onSchedule($projects, $today);

        // the EIES is validated by the ANDE (Agence nationale de l'environnement), not by the project unit
        $projects->each(function (Project $p) {
            $m = $p->maturity ?? [];
            if (isset($m['points']['eies']) && ($m['points']['eies']['responsible'] ?? null) !== self::ANDE) {
                $m['points']['eies']['responsible'] = self::ANDE;
                $p->update(['maturity' => $m]);
            }
        });
    }

    private const ANDE = 'Agence nationale de l’environnement (ANDE)';

    /**
     * Owner request of 02/12/2026: 90 % of the projects on time and compliant. Every project but PRJ-09 (signed, not in
     * force: the one late case of the demonstration) has its markets in execution on schedule and its physical progress
     * of the year in line with what it has disbursed.
     */
    private function onSchedule($projects, $today): void
    {
        foreach ($projects->where('code', '!=', 'PRJ-09') as $project) {
            \App\Models\Market::query()->where('project_id', $project->id)->where('stage', 'execution')->get()->each(function (\App\Models\Market $m) {
                $consumed = $m->execution(null)['consumed'];
                if ($consumed !== null && (float) $m->physical_rate < $consumed) {
                    $m->update(['physical_rate' => number_format(min(100, $consumed + 2), 2, '.', '')]);
                }
            });
            $project->load(\App\Services\Portfolio::WITH);
            $rate = (float) (\App\Services\Portfolio::row($project, $today->toDateString())['rate'] ?? 0);
            $ptba = $project->ptbas->sortByDesc('year')->first();
            foreach ($ptba?->activities ?? [] as $i => $activity) {
                // physical progress within a few points of the disbursement rate, activity by activity
                $activity->update(['physical_rate' => number_format(max(0, min(100, $rate + [3, -2, 4, -1, 2][$i % 5])), 2, '.', '')]);
            }
        }
    }

    /**
     * A file in progress sits within the delay of its current step, except one file kept slightly late so the expenditure
     * alert stays visible: the file's dated events move forward together (order kept, never after today).
     */
    private function expenditureFiles($projects): void
    {
        $late = \App\Services\ExpenditureCircuit::files($projects->pluck('id'))->filter(fn ($f) => $f['pending']['late'] ?? false)->values();
        foreach ($late as $i => $file) {
            $keep = $i === 0 ? 1 : -1; // the first stays one working day over its delay, the others one day within
            $shift = $file['pending']['elapsed'] - $file['pending']['target'] - $keep;
            if ($shift <= 0) {
                continue;
            }
            ExpenditureEvent::query()->where('project_id', $file['project']->id)->where('reference', $file['reference'])->get()
                ->each(fn (ExpenditureEvent $e) => $e->update(['happened_at' => $e->happened_at->copy()->addWeekdays($shift)->min(now()->startOfDay())->toDateString()]));
        }
    }

    /**
     * Each year's PTBA plans more than what is actually paid: when the recorded payments of the year exceed the planned
     * amount, the activities' forecasts (and actuals, in the same proportion) are scaled so the year runs at 70 to 85 %.
     */
    private function programmes($projects): void
    {
        // last year too: its placeholder PTBA planned far less than what was paid (IND-01 at 600 % on the year)
        foreach ([(int) now()->format('Y') - 1, (int) now()->format('Y')] as $year) {
            $this->programme($projects, $year);
        }
    }

    private function programme($projects, int $year): void
    {
        foreach ($projects as $project) {
            $ptba = $project->ptbas()->where('year', $year)->with('activities')->first();
            $planned = (float) $ptba?->activities->sum('forecast_amount');
            if (! $ptba || $planned <= 0) {
                continue;
            }
            $paid = (float) \App\Models\Disbursement::query()->where('kind', 'disbursement')->whereYear('happened_on', $year)
                ->whereIn('financing_agreement_id', $project->agreements()->where('is_counterpart', false)->pluck('id'))->sum('amount_xof');
            $target = $paid / (0.70 + ($project->id % 4) * 0.05);
            if ($paid <= $planned * 0.9) {
                continue;
            }
            $factor = $target / $planned;
            foreach ($ptba->activities as $activity) {
                $activity->update([
                    'forecast_amount' => number_format((float) $activity->forecast_amount * $factor, 2, '.', ''),
                    'actual_amount' => number_format((float) $activity->actual_amount * $factor, 2, '.', ''),
                ]);
            }
        }
    }

    /**
     * DemoDonorsSeeder catches an agreement up to 91 % with one payment on the first day of last month: eleven of them in
     * the same month made IND-01 jump to 280 %. Each catch-up is spread in monthly payments (the 20th) from January, or
     * from the month after entry into force, to last month. Same total; the rows left on the 1st are those not yet spread.
     */
    private function spreadCatchUps(): void
    {
        $last = now()->startOfMonth()->subMonth();
        Disbursement::query()->where('kind', 'disbursement')->where('source', 'manual')->where('is_demo', true)
            ->where('amount_xof', '>', 0)->whereRaw("strftime('%d', happened_on) = '01'")->where('happened_on', '>=', now()->startOfYear()->toDateString())
            ->get()->each(function (Disbursement $d) use ($last) {
                $effective = FinancingAgreement::query()->find($d->financing_agreement_id)?->effective_on;
                $first = now()->startOfYear()->max($effective ? $effective->copy()->startOfMonth()->addMonth() : now()->startOfYear())->min($last);
                $months = (int) $first->diffInMonths($last) + 1;
                $part = bcdiv((string) $d->amount_xof, (string) $months, 2);
                $left = (string) $d->amount_xof;
                for ($i = 0; $i < $months; $i++) {
                    $amount = $i === $months - 1 ? $left : $part;
                    $left = bcsub($left, $amount, 2);
                    $date = $first->copy()->addMonths($i)->day(20)->min(now())->toDateString();
                    $row = ['amount_original' => $amount, 'amount_xof' => $amount, 'happened_on' => $date, 'rate_date' => $date];
                    $i === 0 ? $d->update($row) : $d->replicate()->fill($row)->save();
                }
            });
    }

    /** The UGP of the projects in force have sent last month's report, except one still expected. */
    private function monthlyReports($projects): void
    {
        $period = now()->subMonthNoOverflow()->format('Y-m');
        $active = $projects->whereIn('status', ['en_vigueur', 'en_execution', 'proroge', 'en_cloture'])->sortBy('code')->values();
        foreach ($active->slice(0, max(0, $active->count() - 1)) as $i => $project) {
            $ugp = User::query()->whereHas('assignments', fn ($q) => $q->where('role_code', 'ugp')->where('scope_type', 'project')->where('scope_id', $project->id))->first()
                ?? User::query()->where('email', 'chef.projet@dgf.demo')->first();
            \App\Models\MonthlyReport::query()->firstOrCreate(['project_id' => $project->id, 'period' => $period], [
                'difficulties' => 'Aucune difficulté majeure ; activités du mois conformes au programme.',
                'submitted_by' => $ugp?->id, 'submitted_at' => now()->subMonthNoOverflow()->endOfMonth()->addDays(20 + $i)->min(now()), 'is_demo' => true,
            ]);
        }
    }

    /**
     * Dates of the life-cycle activities in the order of the stages: the stages before the current one are done, dated
     * between the project start and today; what is left of the current stage falls due before the end of the current year;
     * the later stages are spread from January next year to the project end. Activities already done keep their date.
     */
    private function stepCalendar(Project $project, $today): void
    {
        $current = \App\Services\ProjectRules::phaseIndex($project);
        // a project still before signature started its maturation recently, not years ago
        if (in_array($project->status, \App\Services\ProjectRules::PRE_SIGNATURE, true) && (! $project->starts_on || $project->starts_on->lt($today->copy()->subYears(2)))) {
            $project->update(['starts_on' => $today->copy()->subYear()->startOfMonth()->toDateString()]);
        }
        $start = $project->starts_on ?? $today->copy()->subYears(2);
        $yearEnd = $today->copy()->endOfYear()->startOfDay();
        // after the advance notice [P], so the step raises no « échéance proche » alert, and before the end of the year
        $notice = (int) (\App\Models\Parameter::number('etape_preavis_jours') ?? 15) + 1;
        $nextYear = $today->copy()->addYear()->startOfYear()->addDays(14);
        $end = $project->ends_on && $project->ends_on->gt($nextYear) ? $project->ends_on : $nextYear->copy()->addYears(2);
        // seeded activities only: a date entered in the platform is never moved
        foreach ($project->steps()->where('is_demo', true)->where('status', '!=', 'non_applicable')->get() as $step) {
            $phase = (int) $step->phase;
            if ($phase >= $current && $step->done_on) {
                continue; // already done in the current or a later stage: keeps its date
            }
            if ($phase < $current) {
                // stages 0 to 3 come before the signature (in the 18 months ahead of it), the next ones between signature and today
                $signed = $current >= 4 ? $project->agreements()->whereNotNull('signed_on')->min('signed_on') : null;
                [$from, $to, $index, $count] = $signed === null
                    ? [$start, $today->copy()->subDays(30), $phase, $current]
                    : ($phase < 4
                        ? [\Illuminate\Support\Carbon::parse($signed)->subMonths(18), \Illuminate\Support\Carbon::parse($signed)->subDays(15), $phase, 4]
                        : [\Illuminate\Support\Carbon::parse($signed), $today->copy()->subDays(30), $phase - 4, $current - 4]);
                $done = match (true) {
                    $signed !== null && $phase === 4 => \Illuminate\Support\Carbon::parse($signed)->addDays(90 + $step->position * 20), // entry into force: months after signing
                    $signed !== null && $phase === 5 => $today->copy()->subDays(75 - $step->position * 6),                            // execution: up to the recent weeks
                    default => $from->copy()->addDays((int) ($from->diffInDays($to) * ($index + 1) / max(1, $count)) - 20 + $step->position * 4),
                };
                $done = $done->min($to);
                $step->update(['status' => 'fait', 'done_on' => $done->toDateString(), 'due_on' => $done->toDateString()]);
            } elseif ($phase === $current) {
                $due = $today->copy()->addDays($notice + $step->position * 2)->min($yearEnd);
                $step->update(['status' => 'en_cours', 'due_on' => $due->toDateString()]);
            } else {
                $share = ($phase - $current) / max(1, 7 - $current);
                $due = $nextYear->copy()->addDays((int) ($nextYear->diffInDays($end) * $share) + $step->position * 10)->min($end);
                $step->update(['status' => 'a_faire', 'due_on' => $due->toDateString()]);
            }
        }
    }

    /** Every agreement, amendment and movement in FCFA, at the rate of its own date (the platform keeps one currency). */
    private function convertToFcfa(): void
    {
        FinancingAgreement::query()->where('currency_code', '!=', 'XOF')->get()->each(function (FinancingAgreement $a) {
            // an agreement signed before the first recorded rate takes the earliest one
            $rate = \App\Models\ExchangeRate::query()->where('currency_code', $a->currency_code)->whereDate('effective_on', '<=', ($a->signed_on ?? now())->toDateString())->orderByDesc('effective_on')->value('rate')
                ?? \App\Models\ExchangeRate::query()->where('currency_code', $a->currency_code)->orderBy('effective_on')->value('rate')
                ?? Rates::at($a->currency_code, now()->toDateString())['rate'];
            $rate = (string) $rate;
            foreach (Amendment::query()->where('financing_agreement_id', $a->id)->get() as $amendment) {
                $amendment->update(['amount_delta' => Money::convert((string) $amendment->amount_delta, $rate)]);
            }
            $a->update(['amount_original' => Money::convert((string) $a->amount_original, $rate), 'currency_code' => 'XOF']);
        });
        Disbursement::query()->where('currency_code', '!=', 'XOF')->get()->each(fn (Disbursement $d) => $d->update([
            'amount_original' => $d->amount_xof, 'currency_code' => 'XOF', 'rate' => '1', 'rate_date' => $d->happened_on,
        ]));
    }

    /** A market in execution has its exemption act: the first file is signed, a later one may still be under way. */
    private function exemptionActs($projects): void
    {
        $markets = Market::query()->whereIn('project_id', $projects->pluck('id'))->where('stage', 'execution')->get();
        foreach ($markets as $market) {
            if (Exemption::query()->where('market_id', $market->id)->whereNotNull('act_signed_on')->exists()) {
                continue;
            }
            $approved = Exemption::query()->where('market_id', $market->id)->where('status', 'approuve')->first();
            if ($approved) {
                $approved->update(['act_signed_on' => ($approved->decided_on ?? now()->subMonths(5))->toDateString()]);
                continue;
            }
            $model = Exemption::query()->where('market_id', $market->id)->first();
            Exemption::query()->create([
                'project_id' => $market->project_id, 'market_id' => $market->id,
                'reference' => 'EXO-2025-'.str_pad((string) (40 + $market->id), 4, '0', STR_PAD_LEFT),
                'nature' => $model->nature ?? 'fiscale', 'administration' => $model->administration ?? 'MEFB',
                'amount_xof' => $model?->amount_xof ?? '150000000', 'taxes_xof' => $model?->taxes_xof,
                'checklist' => collect(config('dgf.exemption_pieces'))->map(fn ($label) => ['label' => $label, 'done' => true])->all(),
                'status' => 'approuve', 'submitted_on' => now()->subMonths(8)->toDateString(), 'decided_on' => now()->subMonths(7)->toDateString(),
                'act_signed_on' => now()->subMonths(7)->toDateString(), 'max_days' => $model->max_days ?? 45, 'holder' => 'MEFB', 'is_demo' => true,
            ]);
        }
    }

    /** Project in maturation: a recent preliminary study and an EIES sent six weeks ago. */
    private function maturity(?Project $project): void
    {
        if (! $project) {
            return;
        }
        $m = $project->maturity ?? [];
        $old = now()->subYears(3)->toDateString();
        foreach (['aps', 'apd', 'dao'] as $key) {
            if (! empty($m['studies'][$key]) && $m['studies'][$key] < $old) {
                $m['studies'][$key] = now()->subMonths(14)->toDateString();
            }
        }
        if (! empty($m['eies']['sent_on']) && empty($m['eies']['validated_on']) && $m['eies']['sent_on'] < now()->subDays(60)->toDateString()) {
            $m['eies']['sent_on'] = now()->subDays(42)->toDateString();
        }
        $project->update(['maturity' => $m]);
    }

    /** Project in closure: its last payments bring the donor financing to 94 % before the deadline. */
    private function closingDisbursements(?Project $project): void
    {
        $agreement = $project?->agreements()->where('is_counterpart', false)->first();
        if (! $agreement || $agreement->disbursements()->where('source', 'reliquat de clôture')->exists()) {
            return;
        }
        $done = (string) $agreement->disbursements()->where('kind', 'disbursement')->sum('amount_xof');
        $gap = (float) Money::sub(Money::convert((string) $agreement->amount_original, '0.94'), $done);
        if ($gap <= 0) {
            return;
        }
        foreach ([3 => 0.45, 2 => 0.35, 1 => 0.20] as $monthsAgo => $share) {
            $amount = number_format($gap * $share, 2, '.', '');
            $agreement->disbursements()->create([
                'kind' => 'disbursement', 'method' => 'paiement_direct', 'amount_original' => $amount, 'currency_code' => 'XOF', 'rate' => '1',
                'rate_date' => now()->subMonths($monthsAgo)->toDateString(), 'amount_xof' => $amount, 'happened_on' => now()->subMonths($monthsAgo)->day(18)->toDateString(),
                'source' => 'reliquat de clôture', 'is_demo' => true,
            ]);
        }
    }

    /** Deadline close with funds left: the officer has filed a prorogation, waiting for the DSEPPP opinion. */
    private function prorogationRequest(?Project $project): void
    {
        $agreement = $project?->agreements()->where('is_counterpart', false)->whereNotNull('disbursement_deadline')->first();
        $officer = User::query()->where('email', 'chef.projet@dgf.demo')->first();
        if (! $agreement || ! $officer || StatusRequest::query()->where('project_id', $project->id)->where('kind', 'prorogation')->exists()) {
            return;
        }
        StatusRequest::query()->create([
            'project_id' => $project->id, 'kind' => 'prorogation', 'requested_by' => $officer->id,
            'reason' => 'Marché des stations de traitement attribué avec cinq mois de retard après un recours ; il reste la fourniture et la pose des équipements. Accord de principe du bailleur donné en mission.',
            'effective_on' => $agreement->disbursement_deadline->toDateString(), 'new_deadline' => $agreement->disbursement_deadline->copy()->addYear()->toDateString(),
        ]);
    }

    /** A test entry left on PRJ-01 (« Eos saepe… », dated 2014) becomes a realistic file of the current year. */
    private function testRecord(?Project $project): void
    {
        if (! $project) {
            return;
        }
        $events = ExpenditureEvent::query()->where('project_id', $project->id)->where('reference', 'like', 'Eos saepe%')->orderBy('id')->get();
        foreach ($events as $i => $event) {
            $event->update([
                'reference' => 'DEP-2026-017', 'object' => 'Décompte n° 2 de la mission de contrôle des travaux', 'amount_xof' => '48300000',
                'happened_at' => $i === 0 ? now()->subWeekdays(14)->toDateString() : $event->happened_at,
                'note' => $event->note && preg_match('/[a-z]{4,} [a-z]{4,} [a-z]{4,}/', $event->note) && ! preg_match('/[éèàç]/u', $event->note) ? null : $event->note,
            ]);
        }
    }
}
