<?php

namespace App\Services;

use App\Models\Programme;
use App\Models\Project;
use App\Models\ReferentialItem;
use App\Support\Audit;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

/**
 * Creates project sheets from a CSV file (one line = one project and its initial agreement), with the same rules as the form.
 * Labels are matched to the referentials by label or code; amounts accept spaces and a decimal comma; dates DD/MM/YYYY or YYYY-MM-DD.
 */
class ProjectImport
{
    /** Template columns, in order. */
    public const COLUMNS = [
        'code' => 'Code', 'intitule' => 'Intitulé', 'ministere' => 'Ministère de tutelle', 'secteur' => 'Secteur', 'ugp' => 'UGP',
        'programme' => 'Programme', 'cout_total_fcfa' => 'Coût total FCFA', 'debut' => 'Début', 'fin' => 'Fin', 'bailleur' => 'Bailleur',
        'reference_convention' => 'Référence de la convention', 'devise' => 'Devise', 'montant_convention' => 'Montant de la convention',
        'date_signature' => 'Date de signature', 'date_mise_en_vigueur' => 'Date de mise en vigueur', 'date_limite_decaissement' => 'Date limite de décaissement',
    ];

    /** @return array{created: list<string>, errors: list<string>} */
    public static function run(string $path): array
    {
        $created = $errors = [];
        foreach (self::read($path) as $line => $record) {
            $label = $record['code'] ?: 'sans code';
            [$data, $unknown] = self::payload($record);
            $validator = Validator::make($data, ProjectRules::sheetRules(true));
            if ($unknown || $validator->fails()) {
                $errors[] = "Ligne {$line} ({$label}) : ".implode(' ', [...$unknown, ...$validator->errors()->all()]);

                continue;
            }
            DB::transaction(function () use ($validator, &$created) {
                $valid = $validator->validated();
                $project = Project::query()->create([...collect($valid)->except('agreement')->all(), 'is_demo' => false]);
                $project->agreements()->create([...$valid['agreement'], 'is_counterpart' => false]);
                Ged::scaffold($project);
                Audit::write('project.import', $project, null, $project->only(['code', 'title', 'status']));
                $created[] = $project->code;
            });
        }

        return ['created' => $created, 'errors' => $errors];
    }

    /** Lines keyed by their number in the file (header = line 1); the separator is the one Excel used (; , or tab). */
    private static function read(string $path): array
    {
        $content = preg_replace('/^\xEF\xBB\xBF/', '', (string) file_get_contents($path));
        $lines = preg_split('/\r\n|\n|\r/', $content);
        $header = array_shift($lines) ?? '';
        $separator = collect([';', ',', "\t"])->sortByDesc(fn ($s) => substr_count($header, $s))->first();
        $keys = array_map(fn ($h) => self::key($h), str_getcsv($header, $separator));
        $records = [];
        foreach ($lines as $i => $line) {
            if (trim(str_replace($separator, '', $line)) === '') {
                continue;
            }
            $values = array_map('trim', str_getcsv($line, $separator));
            $records[$i + 2] = array_merge(array_fill_keys(array_keys(self::COLUMNS), ''), array_combine($keys, array_pad(array_slice($values, 0, count($keys)), count($keys), '')));
        }

        return $records;
    }

    /** Header cell → column key: accepts the template label (« Coût total FCFA ») or the key itself (cout_total_fcfa). */
    private static function key(string $header): string
    {
        $slug = Str::of($header)->ascii()->lower()->replaceMatches('/[^a-z0-9]+/', '_')->trim('_')->toString();
        $byLabel = collect(self::COLUMNS)->mapWithKeys(fn ($label, $key) => [Str::of($label)->ascii()->lower()->replaceMatches('/[^a-z0-9]+/', '_')->trim('_')->toString() => $key]);

        return $byLabel[$slug] ?? $slug;
    }

    /** @return array{0: array, 1: list<string>} the form payload and the labels not found in the referentials */
    private static function payload(array $r): array
    {
        $unknown = [];
        $ref = function (string $type, string $value, string $what) use (&$unknown) {
            if ($value === '') {
                return null;
            }
            $id = ReferentialItem::query()->where('type', $type)
                ->where(fn ($q) => $q->whereRaw('lower(label) = ?', [Str::lower($value)])->orWhereRaw('lower(code) = ?', [Str::lower($value)]))->value('id');
            if (! $id) {
                $unknown[] = "{$what} « {$value} » introuvable dans les référentiels.";
            }

            return $id;
        };
        $programme = $r['programme'] === '' ? null : Programme::query()->whereRaw('lower(name) = ?', [Str::lower($r['programme'])])->value('id');
        if ($r['programme'] !== '' && ! $programme) {
            $unknown[] = "Programme « {$r['programme']} » introuvable.";
        }

        return [[
            'code' => $r['code'],
            'title' => $r['intitule'],
            'ministry_id' => $ref('ministere', $r['ministere'], 'Ministère'),
            'sector_id' => $ref('secteur', $r['secteur'], 'Secteur'),
            'ugp_id' => $ref('ugp', $r['ugp'], 'UGP'),
            'programme_id' => $programme,
            'total_cost_xof' => self::amount($r['cout_total_fcfa']),
            'starts_on' => self::date($r['debut']),
            'ends_on' => self::date($r['fin']),
            'agreement' => [
                'donor_id' => $ref('bailleur', $r['bailleur'], 'Bailleur'),
                'reference' => $r['reference_convention'],
                'currency_code' => Str::upper($r['devise'] ?: 'XOF'), // refused by agreementRules unless XOF
                'amount_original' => self::amount($r['montant_convention']),
                'signed_on' => self::date($r['date_signature']),
                'effective_on' => self::date($r['date_mise_en_vigueur']),
                'disbursement_deadline' => self::date($r['date_limite_decaissement']),
                'is_counterpart' => false,
            ],
        ], $unknown];
    }

    private static function amount(string $value): ?string
    {
        return $value === '' ? null : str_replace(',', '.', preg_replace('/[\s\x{00A0}\x{202F}]/u', '', $value));
    }

    /** DD/MM/YYYY (Excel in French) or YYYY-MM-DD; anything else is passed as is and refused by the date rule. */
    private static function date(string $value): ?string
    {
        if ($value === '') {
            return null;
        }

        return preg_match('#^\d{1,2}/\d{1,2}/\d{4}$#', $value) ? Carbon::createFromFormat('d/m/Y', $value)->toDateString() : $value;
    }
}
