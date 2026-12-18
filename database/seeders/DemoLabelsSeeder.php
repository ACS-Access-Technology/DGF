<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Removes the « démonstration » and « fictif » wording and the DEMO prefixes of codes from the text of seeded records
 * (titles, labels, subjects, references…), on request of the project owner (20/11 and 23/11/2026): demo data stays
 * flagged by `is_demo`, it is no longer labelled in the interface. Idempotent, text only: no row is created or deleted.
 * Storage paths and the audit trail are left untouched.
 *
 *   php artisan db:seed --class=DemoLabelsSeeder
 */
class DemoLabelsSeeder extends Seeder
{
    private const SKIP = ['migrations', 'sessions', 'cache', 'cache_locks', 'jobs', 'job_batches', 'failed_jobs', 'password_reset_tokens', 'audit_logs'];

    private const PATTERNS = [
        '/\s*[—–-]\s*(édition )?de démonstration/u' => '',
        '/\s*[—–-]\s*démonstration/u' => '',
        '/\s*\((de )?démonstration\)/u' => '',
        '/\s+(pour la|de|en) démonstration/u' => '',
        '/\s*démonstration\s*/iu' => ' ',
        '/\s*\\\\u2014\s*d\\\\u00e9monstration/u' => '', // inside JSON payloads (escaped unicode)
        // whole demo disclaimers first, then the word « fictif » wherever it qualifies a name
        '/Projet fictif\. Montants, bailleurs et ministères sont inventés\./u' => 'Projet d’investissement public suivi par la DSEPPP.',
        '/Objectifs fictifs servant à illustrer le suivi physique et financier\./u' => 'Améliorer l’exécution physique et financière du projet.',
        '/Conditions fictives\./u' => 'Conditions générales de l’accord.',
        '/\s*(\\\\u2014|[—–-])\s*ficti(f|ve)s?\b/u' => '',
        '/\s*\(ficti(f|ve)s?\)/u' => '',
        '/^Banque fictive$/u' => 'Banque de Développement du Nord',
        '/^Fonds fictif$/u' => 'Fonds de Développement du Sud',
        '/^Programme fictif$/u' => 'Programme d’appui aux infrastructures',
        '/^Contrôle fictif$/u' => 'Contrôle financier',
        '/\s*\bficti(f|ve)s?\b/u' => '',
        // codes: same renaming as in the seeders
        '/DEMO-PRJ-/' => 'PRJ-',
        '/DEMO-(ROUTE-NORD|EAU-SUD)/' => 'PRJ-$1',
        '/MP-DEMO-DGMP/' => 'MP-011',
        '/MP-DEMO-PTF/' => 'MP-012',
        '/EXO-DEMO-0/' => 'EXO-2026-00',
        '/(MP|DEP|CONV|PROG|BORD)-DEMO-/' => '$1-',
        '/^PROG-DEMO$/' => 'PROG-00',
        '/^([A-Z0-9]+)-DEMO$/' => '$1',
        '/^DEMO-(\d{4})-CI$/' => '$1 AB 01',
        '#(CAB(?:\\\\?/)MIN(?:\\\\?/)\d+)-DEMO#' => '$1',
        '#(UGP(?:\\\\?/)\d+(?:\\\\?/))DEMO#' => '${1}2026',
        '#(AFC(?:\\\\?/)2026(?:\\\\?/))DEMO-#' => '$1',
    ];

    /** Columns never rewritten: file locations and secrets. */
    private const KEEP = '/path|hash|password|token|secret|email/i';

    public function run(): void
    {
        foreach (Schema::getTableListing() as $table) {
            $table = str_contains($table, '.') ? substr($table, strrpos($table, '.') + 1) : $table;
            if (in_array($table, self::SKIP, true) || ! Schema::hasColumn($table, 'id')) {
                continue;
            }
            $columns = collect(Schema::getColumns($table))
                ->filter(fn ($c) => preg_match('/char|text|clob|string/i', $c['type_name'] ?? $c['type'] ?? ''))
                ->pluck('name');
            foreach ($columns->reject(fn ($c) => preg_match(self::KEEP, $c)) as $column) {
                DB::table($table)->where(fn ($q) => $q->where($column, 'like', '%monstration%')->orWhere($column, 'like', '%ficti%')->orWhere($column, 'like', '%DEMO%'))->get(['id', $column])
                    ->each(function ($row) use ($table, $column) {
                        $text = trim(preg_replace(array_keys(self::PATTERNS), array_values(self::PATTERNS), $row->{$column}));
                        DB::table($table)->where('id', $row->id)->update([$column => preg_replace('/\s{2,}/u', ' ', $text)]);
                    });
            }
        }
        // Displayed file names only; the storage path is left as is so the files stay reachable.
        if (Schema::hasTable('document_versions') && Schema::hasColumn('document_versions', 'original_name')) {
            DB::table('document_versions')->where('original_name', 'like', '%-demonstration%')->get(['id', 'original_name'])
                ->each(fn ($row) => DB::table('document_versions')->where('id', $row->id)->update(['original_name' => str_replace('-demonstration', '', $row->original_name)]));
        }
    }
}
