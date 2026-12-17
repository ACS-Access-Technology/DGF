<?php

namespace Database\Seeders;

use App\Models\Activity;
use App\Models\MonthlyReport;
use App\Models\Project;
use App\Models\Ptba;
use App\Support\Money;
use Illuminate\Database\Seeder;

/** Simulated 2025 and 2026 figures, tied to the existing projects. Never presented as official DGF data. */
class DemoYearsSeeder extends Seeder
{
    public function run(): void
    {
        // a project not yet in force has no annual work programme (owner request of 02/12/2026)
        Project::query()->whereNotIn('status', [...\App\Services\ProjectRules::PRE_SIGNATURE, 'signe'])->with(['agreements.disbursements', 'ptbas.activities'])->orderBy('code')->each(function (Project $project) {
            // a named person of the unit, as everywhere else (« function – unit (name) »), not the unit alone
            $owner = DemoStartSeeder::OWNERS[$project->code][0] ?? $project->ugp?->label;
            foreach ([2025, 2026] as $year) {
                $ptba = $project->ptbas->firstWhere('year', $year);
                if (! $ptba) {
                    $ptba = Ptba::query()->create(['project_id' => $project->id, 'year' => $year, 'version' => 1, 'status' => 'valide']);
                    $project->ptbas->push($ptba);
                }
                if ($ptba->activities->isEmpty()) {
                    // 2025 is closed (100 %). 2026 stays open, with deadlines still ahead of December 2026, so the portfolio is not marked late.
                    foreach ($year === 2025 ? [[6, '100.00', '250000000'], [9, '100.00', '250000000']] : [[12, '45.00', '110000000']] as [$month, $rate, $actual]) {
                        $ptba->activities()->create([
                            'title' => "Données simulées — lot {$month}/{$year}",
                            'responsible' => $owner,
                            'due_on' => $year === 2025 ? sprintf('2025-%02d-28', $month) : '2026-12-20',
                            'forecast_amount' => '250000000',
                            'actual_amount' => $actual,
                            'physical_rate' => $rate,
                        ]);
                    }
                }
                $ptba->activities->each(function (Activity $activity) use ($year, $owner) {
                    if (! str_starts_with($activity->title, 'Données simulées')) {
                        return;
                    }
                    $activity->update(['responsible' => $owner] + ($year === 2025
                        ? ['physical_rate' => '100.00', 'actual_amount' => $activity->forecast_amount]
                        : ['due_on' => '2026-12-20']));
                });
                MonthlyReport::query()->firstOrCreate(
                    ['project_id' => $project->id, 'period' => $year === 2025 ? '2025-06' : '2026-03'],
                    ['difficulties' => 'Données simulées.', 'submitted_at' => sprintf('%d-%s-02 08:00:00', $year, $year === 2025 ? '07' : '04'), 'is_demo' => true],
                );
            }

            $agreement = $project->agreements->first(fn ($a) => ! $a->is_counterpart && $a->currency_code === 'XOF');
            if (! $agreement) {
                return;
            }
            $paid = $agreement->disbursedOriginal();
            foreach (['2025-06-15', '2026-03-15'] as $date) {
                $year = (int) substr($date, 0, 4);
                $already = $agreement->disbursements->contains(fn ($d) => $d->kind === 'disbursement' && $d->happened_on && $d->happened_on->year === $year);
                $open = $agreement->effective_on === null || $agreement->effective_on->toDateString() <= $date;
                if ($already || ! $open || bccomp(Money::sub($agreement->ceiling(), $paid), '1000000', 2) < 0) {
                    continue;
                }
                $agreement->disbursements()->create([
                    'kind' => 'disbursement', 'method' => 'paiement_direct', 'amount_original' => '1000000',
                    'currency_code' => 'XOF', 'rate' => '1', 'rate_date' => $date, 'amount_xof' => '1000000',
                    'happened_on' => $date, 'source' => 'manual', 'is_demo' => true,
                ]);
                $paid = Money::add($paid, '1000000');
            }
        });
    }
}
