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

        $projects = Project::query()->whereIn('code', DemoScopeSeeder::KEEP)->get()->keyBy('code');
        if ($projects->isEmpty()) {
            return;
        }
        $today = now()->startOfDay();

        // project steps: an activity not done yet gets a due date 3 to 11 weeks ahead instead of an overdue one
        ProjectStep::query()->whereIn('project_id', $projects->pluck('id'))->whereNull('done_on')
            ->whereDate('due_on', '<', $today->copy()->addDays(20))->get()
            ->each(fn (ProjectStep $s) => $s->update(['due_on' => $today->copy()->addWeekdays(15 + ($s->id % 9) * 5)->toDateString()]));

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
        $this->testRecord($projects->get('PRJ-01'));
        $this->programmes($projects);
        $this->monthlyReports($projects);
        $this->expenditureFiles($projects);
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
        $year = (int) now()->format('Y');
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
