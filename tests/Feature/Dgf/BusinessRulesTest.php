<?php

namespace Tests\Feature\Dgf;

use App\Models\ExchangeRate;
use App\Models\FinancingAgreement;
use App\Models\Indicator;
use App\Models\LogicalIndicator;
use App\Models\PrecedentCondition;
use App\Models\Project;
use App\Models\Ptba;
use App\Models\Recommendation;
use App\Models\ReferentialItem;
use App\Models\User;
use App\Services\IndicatorCalculator;
use App\Services\ProjectRules;
use App\Support\Access;
use App\Support\Money;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BusinessRulesTest extends TestCase
{
    use RefreshDatabase;

    public function test_disbursement_cannot_exceed_the_agreement_without_an_amendment(): void
    {
        [$project, $agreement] = $this->agreement('1000.00');
        $agreement->disbursements()->create($this->movement($agreement, '400.00', 'disbursement'));

        $this->expectException(\Illuminate\Validation\ValidationException::class);
        ProjectRules::assertDisbursement($agreement->fresh(), '700.00', 'disbursement');
    }

    public function test_an_amendment_raises_the_disbursement_ceiling(): void
    {
        [$project, $agreement] = $this->agreement('1000.00');
        $agreement->amendments()->create(['kind' => 'avenant', 'amount_delta' => '200.00', 'reason' => 'Avenant fictif']);
        $agreement->disbursements()->create($this->movement($agreement, '400.00', 'disbursement'));

        ProjectRules::assertDisbursement($agreement->fresh(), '700.00', 'disbursement');
        $this->assertSame('1200.00', number_format((float) $agreement->fresh()->ceiling(), 2, '.', ''));
    }

    public function test_closure_requires_three_components_and_a_completion_report(): void
    {
        [$project] = $this->agreement('1000.00');
        $project->update(['status' => 'en_cloture']);
        $director = $this->user('directeur');

        $this->expectException(\Illuminate\Validation\ValidationException::class);
        ProjectRules::transition($project->fresh(), 'cloture', Access::for($director));
    }

    public function test_validated_project_reopens_only_for_a_validator(): void
    {
        [$project] = $this->agreement('1000.00');
        $director = $this->user('directeur');
        $admin = $this->user('admin');
        $project->update(['validated_at' => now(), 'validated_by' => $director->id]);

        $this->actingAs($admin)->withSession(['two_factor_passed' => true])
            ->post("/projets/{$project->id}/reouvrir", ['reason' => 'Motif de test suffisant'])
            ->assertForbidden();

        $this->actingAs($director)->withSession(['two_factor_passed' => true])
            ->post("/projets/{$project->id}/reouvrir", ['reason' => 'Motif de test suffisant'])
            ->assertRedirect();

        $this->assertNull($project->fresh()->validated_at);
    }

    public function test_external_profiles_only_see_their_scope(): void
    {
        [$north] = $this->agreement('1000.00', 'NORD', 'ROUTE', 'BID');
        [$south] = $this->agreement('1000.00', 'SUD', 'EAU', 'FND');
        $ugp = $this->user('ugp', 'project', $north->id);
        $ptf = $this->user('ptf', 'donor', $north->agreements()->first()->donor_id);
        $ministry = $this->user('ministere', 'sector', $south->sector_id);

        $this->assertTrue(Access::for($ugp)->projects()->whereKey($north->id)->exists());
        $this->assertFalse(Access::for($ugp)->projects()->whereKey($south->id)->exists());
        $this->assertTrue(Access::for($ptf)->projects()->whereKey($north->id)->exists());
        $this->assertFalse(Access::for($ptf)->projects()->whereKey($south->id)->exists());
        $this->assertTrue(Access::for($ministry)->projects()->whereKey($south->id)->exists());
        $this->assertFalse(Access::for($ministry)->projects()->whereKey($north->id)->exists());

        $this->actingAs($ugp)->get("/projets/{$south->id}")->assertNotFound();
    }

    public function test_indicator_formulas_match_the_specification(): void
    {
        [$project, $agreement] = $this->agreement('1000.00');
        $agreement->amendments()->create(['kind' => 'avenant', 'amount_delta' => '200.00', 'reason' => 'Avenant fictif']);
        $period = now()->format('Y-m');
        $agreement->disbursements()->create($this->movement($agreement, '400.00', 'disbursement'));
        $agreement->disbursements()->create($this->movement($agreement, '100.00', 'commitment'));
        $ptba = Ptba::query()->create(['project_id' => $project->id, 'year' => now()->year, 'version' => 1]);
        // PTBA amounts are in FCFA. The annual PTBA is prorated to the period: 3 935 742 / 12 = 327 978,50 FCFA = 500 EUR this month.
        $ptba->activities()->create(['title' => 'Activité', 'forecast_amount' => '3935742.00']);
        LogicalIndicator::query()->create(['project_id' => $project->id, 'name' => 'Atteint', 'target' => 10, 'actual' => 10]);
        LogicalIndicator::query()->create(['project_id' => $project->id, 'name' => 'Partiel', 'target' => 4, 'actual' => 1]);
        Recommendation::query()->create(['project_id' => $project->id, 'source' => 'PTF', 'label' => 'Faite', 'status' => 'realisee']);
        Recommendation::query()->create(['project_id' => $project->id, 'source' => 'PTF', 'label' => 'Ouverte', 'status' => 'non_demarree']);
        foreach ([
            ['IND-01', true], ['IND-02', true], ['IND-03', true], ['IND-04', true], ['IND-05', true],
            ['IND-06', false], ['IND-07', true], ['IND-08', true], ['IND-09', true], ['IND-10', false],
        ] as [$code, $calculable]) {
            Indicator::query()->create([
                'code' => $code,
                'label' => $code,
                'dimension' => 'Test',
                'definition' => $code,
                'formula' => $code,
                'unit' => '%',
                'source' => 'test',
                'calculable' => $calculable,
            ]);
        }

        $values = IndicatorCalculator::forProject($project->fresh(), $period);
        $days = (int) Carbon::parse('2024-01-01')->diffInDays(Carbon::parse('2024-04-10'));

        $this->assertSame('80.00', $values['IND-01']);
        $this->assertSame('8.33', $values['IND-02']);
        $this->assertSame('33.33', $values['IND-03']);
        $this->assertSame('262382.80', $values['IND-04']);
        $this->assertSame('524765.60', $values['IND-05']);
        $this->assertNull($values['IND-06']);
        $this->assertSame('50.00', $values['IND-07']);
        $this->assertSame('50.00', $values['IND-08']);
        $this->assertSame((string) $days, $values['IND-09']);
        $this->assertNull($values['IND-10']);
    }

    public function test_indicators_compare_multi_currency_agreements_in_fcfa(): void
    {
        [$project, $euro] = $this->agreement('1000.00');
        $franc = FinancingAgreement::query()->create([
            'project_id' => $project->id,
            'donor_id' => $euro->donor_id,
            'reference' => 'C-XOF',
            'currency_code' => 'XOF',
            'amount_original' => '344043.00',
        ]);
        $euro->disbursements()->create($this->movement($euro, '500.00', 'disbursement'));
        $franc->disbursements()->create([
            'kind' => 'disbursement', 'amount_original' => '344043.00', 'currency_code' => 'XOF', 'rate' => '1',
            'rate_date' => now()->toDateString(), 'amount_xof' => '344043.00', 'happened_on' => now()->startOfMonth()->toDateString(),
        ]);
        foreach (['IND-03', 'IND-04', 'IND-05'] as $code) {
            Indicator::query()->create(['code' => $code, 'label' => $code, 'dimension' => 'Test', 'definition' => $code, 'formula' => $code, 'unit' => '%', 'source' => 'test']);
        }

        $values = IndicatorCalculator::forProject($project->fresh(), now()->format('Y-m'));

        // 1 000 EUR = 655 957 FCFA; ceiling 1 000 000 FCFA; disbursed 327 978,50 + 344 043 = 672 021,50 FCFA.
        $this->assertSame('672021.50', $values['IND-04']);
        $this->assertSame('327978.50', $values['IND-05']);
        $this->assertSame('67.20', $values['IND-03']);
    }

    private function agreement(string $amount, string $code = 'DEMO', string $sector = 'ROUTE', string $donor = 'BID'): array
    {
        $ministry = ReferentialItem::query()->create(['type' => 'ministere', 'code' => 'MIN-'.$code, 'label' => 'Ministère fictif']);
        $sectorItem = ReferentialItem::query()->create(['type' => 'secteur', 'code' => $sector.'-'.$code, 'label' => 'Secteur fictif']);
        $donorItem = ReferentialItem::query()->create(['type' => 'bailleur', 'code' => $donor.'-'.$code, 'label' => 'Bailleur fictif']);
        $project = Project::query()->create([
            'code' => 'P-'.$code,
            'title' => 'Projet fictif '.$code,
            'ministry_id' => $ministry->id,
            'sector_id' => $sectorItem->id,
            'status' => 'en_execution',
        ]);
        $agreement = FinancingAgreement::query()->create([
            'project_id' => $project->id,
            'donor_id' => $donorItem->id,
            'reference' => 'C-'.$code,
            'currency_code' => 'EUR',
            'amount_original' => $amount,
            'signed_on' => '2024-01-01',
            'effective_on' => '2024-04-10',
        ]);
        ExchangeRate::query()->firstOrCreate(
            ['currency_code' => 'EUR', 'effective_on' => '2026-01-01'],
            ['rate' => '655.957000'],
        );

        return [$project, $agreement];
    }

    private function movement(FinancingAgreement $agreement, string $amount, string $kind): array
    {
        return [
            'kind' => $kind,
            'amount_original' => $amount,
            'currency_code' => 'EUR',
            'rate' => '655.957000',
            'rate_date' => '2026-01-01',
            'amount_xof' => Money::convert($amount, '655.957000'),
            'happened_on' => now()->startOfMonth()->toDateString(),
        ];
    }

    private function user(string $role, string $scope = 'global', ?int $scopeId = null): User
    {
        $user = User::factory()->create();
        if (config("dgf.roles.$role.two_factor")) {
            $user->forceFill([
                'two_factor_secret' => 'JBSWY3DPEHPK3PXP',
                'two_factor_confirmed_at' => now(),
            ])->save();
        }
        $user->assignments()->create([
            'role_code' => $role,
            'scope_type' => $scope,
            'scope_id' => $scopeId,
        ]);

        return $user;
    }
}
