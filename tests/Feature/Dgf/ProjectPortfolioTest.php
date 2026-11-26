<?php

namespace Tests\Feature\Dgf;

use App\Models\Project;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ProjectPortfolioTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_list_shows_every_project_of_the_scope_and_the_export_matches(): void
    {
        $this->seed(DatabaseSeeder::class);
        $dg = User::query()->where('email', 'dg@dgf.demo')->firstOrFail();
        $as = fn () => $this->actingAs($dg)->withSession(['two_factor_passed' => true]);
        $codes = Project::query()->orderBy('code')->pluck('code')->all();

        $as()->get('/projets')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('projets/index')
            ->where('summary.projects', count($codes))
            ->where('rows', fn ($rows) => collect($rows)->pluck('code')->all() === $codes)
            ->where('summary', fn ($s) => (float) $s['disbursed'] <= (float) $s['envelope']
                // financing ribbon: remaining = envelope − disbursed, exact decimals
                && $s['remaining'] === \App\Support\Money::sub($s['envelope'], $s['disbursed'])
                && $s['preparation'] + $s['execution'] <= $s['projects']
                && ($s['physical'] === null || ($s['physical'] >= 0 && $s['physical'] <= 100))));

        $csv = $as()->get('/projets?export=csv')->streamedContent();
        $this->assertSame(count($codes) + 1, substr_count(trim($csv), "\n") + 1); // header + one line per project
    }

    public function test_projects_are_created_from_a_csv_file_with_the_form_rules(): void
    {
        $this->seed(DatabaseSeeder::class);
        $directeur = User::query()->where('email', 'directeur@dgf.demo')->firstOrFail();
        $ministry = \App\Models\ReferentialItem::query()->where('type', 'ministere')->value('label');
        $donor = \App\Models\ReferentialItem::query()->where('type', 'bailleur')->value('label');
        $header = implode(';', array_values(\App\Services\ProjectImport::COLUMNS));
        $csv = "\u{FEFF}{$header}\n"
            ."PRJ-IMP-1;Pistes agricoles de l’Est;{$ministry};;;;12 000 000 000;15/01/2027;31/12/2031;{$donor};CONV-IMP-1;XOF;12 000 000 000;10/12/2026;;\n"
            ."PRJ-IMP-2;Ministère inconnu;Ministère de nulle part;;;;;;;{$donor};CONV-IMP-2;XOF;1000;;;\n"
            ."PRJ-IMP-3;Montant manquant;{$ministry};;;;;;;{$donor};CONV-IMP-3;XOF;;;;\n";
        $file = UploadedFile::fake()->createWithContent('projets.csv', $csv);

        $this->actingAs($directeur)->withSession(['two_factor_passed' => true])
            ->post('/projets/import', ['file' => $file])->assertRedirect()
            ->assertSessionHas('import', fn ($r) => $r['created'] === ['PRJ-IMP-1'] && count($r['errors']) === 2
                && str_contains($r['errors'][0], 'Ligne 3') && str_contains($r['errors'][0], 'Ministère de nulle part'));

        $project = Project::query()->where('code', 'PRJ-IMP-1')->firstOrFail();
        $this->assertSame('2027-01-15', $project->starts_on->toDateString());
        $agreement = $project->agreements()->firstOrFail();
        $this->assertSame('12000000000.00', (string) $agreement->amount_original);
        $this->assertSame(6, $agreement->conditions()->count()); // signed: the six precedent conditions are created
        $this->assertFalse(Project::query()->where('code', 'PRJ-IMP-3')->exists());

        // a read-only profile cannot import
        $archiviste = User::query()->where('email', 'archiviste@dgf.demo')->firstOrFail();
        $this->actingAs($archiviste)->post('/projets/import', ['file' => UploadedFile::fake()->createWithContent('p.csv', $csv)])->assertForbidden();
    }
}
