<?php

namespace Database\Seeders;

use App\Models\FinancingAgreement;
use App\Models\Project;
use App\Models\ReferentialItem;
use App\Support\Money;
use Illuminate\Database\Seeder;

/**
 * More funding partners, with the Islamic Development Bank (BID) named as such and present on several projects.
 * Amounts stay inside each agreement: one commitment, one disbursement strictly below the ceiling, in FCFA.
 * Idempotent. Runs after DemoLabelsSeeder so the BID label is not rewritten.
 */
class DemoDonorsSeeder extends Seeder
{
    public function run(): void
    {
        $donors = [
            'BID' => 'Banque islamique de développement',
            'BAD' => 'Banque africaine de développement',
            'BM' => 'Banque mondiale',
            'AFD' => 'Agence française de développement',
            'BOAD' => 'Banque ouest-africaine de développement',
        ];
        foreach ($donors as $code => $label) {
            ReferentialItem::query()->updateOrCreate(
                ['type' => 'bailleur', 'code' => $code],
                ['label' => $label, 'valid_from' => '2020-01-01', 'is_demo' => true],
            );
        }

        // [project, donor, ceiling FCFA, disbursed share]. The share is the part already paid, always under the ceiling.
        $links = [
            ['PRJ-01', 'BID', '8500000000.00', 0.22],
            ['PRJ-04', 'BID', '6200000000.00', 0.18],
            ['PRJ-06', 'BID', '4100000000.00', 0.35],
            ['PRJ-08', 'BAD', '7000000000.00', 0.20],
            ['PRJ-09', 'BID', '6000000000.00', 0.0],
            ['PRJ-09', 'AFD', '3500000000.00', 0.0],
            ['PRJ-10', 'BOAD', '2400000000.00', 0.91],
            ['PRJ-12', 'BID', '4500000000.00', 0.0],
            ['PRJ-12', 'BAD', '2800000000.00', 0.0],
            ['PRJ-13', 'BID', '2800000000.00', 0.08],
            ['PRJ-14', 'BOAD', '2100000000.00', 0.30],
            ['PRJ-02', 'BM', '5000000000.00', 0.20],
            ['PRJ-03', 'AFD', '4500000000.00', 0.40],
            ['PRJ-05', 'BOAD', '3200000000.00', 0.25],
            ['PRJ-16', 'BAD', '3800000000.00', 0.15],
        ];

        foreach ($links as [$code, $donor, $amount, $share]) {
            $project = Project::withTrashed()->where('code', $code)->first();
            $donorId = ReferentialItem::query()->where('type', 'bailleur')->where('code', $donor)->value('id');
            if (! $project || ! $donorId) {
                continue;
            }
            if ($existing = $project->agreements()->where('donor_id', $donorId)->first()) {
                $this->alignConditions($existing, $project);
                $this->keepDeadlineQuiet($existing);
                continue;
            }
            $main = $project->agreements()->where('is_counterpart', false)->orderBy('signed_on')->first();
            $agreement = FinancingAgreement::query()->create([
                'project_id' => $project->id,
                'donor_id' => $donorId,
                'reference' => 'CONV-'.$donor.'-'.substr($code, 4),
                'financing_type' => 'cofinancement',
                'currency_code' => 'XOF',
                'amount_original' => $amount,
                'signed_on' => $main?->signed_on,
                'effective_on' => $main?->effective_on,
                'disbursement_deadline' => $main?->disbursement_deadline,
                'closing_on' => $main?->closing_on,
                'financial_conditions' => 'Cofinancement en franc CFA, même calendrier que la convention principale.',
                'is_counterpart' => false,
                'is_demo' => true,
            ]);
            $this->movements($agreement, $this->shareBeforeDeadline($agreement, $share));
            $this->alignConditions($agreement, $project);
            $this->refreshCost($project);
        }
    }

    /** A cofinancing follows the conditions already cleared on the main agreement, so it does not reopen them. */
    private function alignConditions(FinancingAgreement $agreement, Project $project): void
    {
        $previous = $project->agreements()->whereKeyNot($agreement->id)->where('is_counterpart', false)->with('conditions')->first();
        foreach ($agreement->conditions()->get() as $condition) {
            $twin = $previous?->conditions->firstWhere('category', $condition->category);
            if ($twin && ($condition->status !== $twin->status || (string) $condition->due_on !== (string) $twin->due_on)) {
                $condition->update(['status' => $twin->status, 'due_on' => $twin->due_on]);
            }
        }
    }

    /** A passed disbursement deadline with more than 10 % left opens a critical prorogation alert. A cofinancing stays at 91 % so it does not. */
    private function shareBeforeDeadline(FinancingAgreement $agreement, float $share): float
    {
        $deadline = $agreement->disbursement_deadline;

        return $share > 0 && $deadline && $deadline->lte(now()->addMonths(6)) ? max($share, 0.91) : $share;
    }

    private function keepDeadlineQuiet(FinancingAgreement $agreement): void
    {
        $share = $this->shareBeforeDeadline($agreement, 0.91);
        if ($share < 0.91 || ! $agreement->effective_on || $agreement->effective_on->isFuture()) {
            return;
        }
        $target = number_format((float) $agreement->amount_original * 0.91, 2, '.', '');
        $paid = $agreement->disbursedOriginal();
        if (bccomp($paid, $target, 2) >= 0 || bccomp($target, $agreement->ceiling(), 2) > 0) {
            return;
        }
        $gap = number_format((float) $target - (float) $paid, 2, '.', '');
        $date = now()->startOfMonth()->subMonth()->toDateString();
        $agreement->disbursements()->create([
            'kind' => 'disbursement', 'method' => 'paiement_direct', 'amount_original' => $gap,
            'currency_code' => 'XOF', 'rate' => '1', 'rate_date' => $date,
            'amount_xof' => $gap, 'happened_on' => $date, 'source' => 'manual', 'is_demo' => true,
        ]);
    }

    /** One commitment and one disbursement. The disbursement stays under the ceiling. */
    private function movements(FinancingAgreement $agreement, float $share): void
    {
        if ($share <= 0 || ! $agreement->effective_on || $agreement->effective_on->isFuture()) {
            return;
        }
        $date = $agreement->effective_on->copy()->addMonths(4)->min(now()->startOfMonth());
        if ($date->isFuture()) {
            $date = now()->startOfMonth();
        }
        $paid = number_format((float) $agreement->amount_original * $share, 2, '.', '');
        $committed = number_format((float) $agreement->amount_original * min(0.9, $share + 0.15), 2, '.', '');
        foreach (['commitment' => $committed, 'disbursement' => $paid] as $kind => $value) {
            $agreement->disbursements()->create([
                'kind' => $kind,
                'method' => 'paiement_direct',
                'amount_original' => $value,
                'currency_code' => 'XOF',
                'rate' => '1',
                'rate_date' => $date->toDateString(),
                'amount_xof' => $value,
                'happened_on' => $date->toDateString(),
                'source' => 'manual',
                'is_demo' => true,
            ]);
        }
    }

    /** The project cost is the sum of its agreements, in FCFA, at the rate of each signature. */
    private function refreshCost(Project $project): void
    {
        $cost = '0';
        foreach ($project->agreements()->get() as $agreement) {
            $rate = $agreement->currency_code === 'XOF' ? '1' : (\App\Services\Rates::at($agreement->currency_code, ($agreement->signed_on ?? now())->toDateString())['rate']);
            $cost = Money::add($cost, Money::convert((string) $agreement->amount_original, $rate));
        }
        $project->update(['total_cost_xof' => $cost]);
    }
}
