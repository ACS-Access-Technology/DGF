<?php

namespace App\Http\Controllers;

use App\Models\Project;
use App\Models\ReferentialItem;
use App\Services\Rates;
use App\Support\Access;
use App\Support\Money;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Module 10 — interactive map (CDC § 5.10). Reads projects in the user's scope and the administrative zones
 * referential (lat/lng in `meta`). Filtering happens in the browser: the scoped dataset is small.
 */
class CartographyController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $today = now()->toDateString();
        $projects = Access::for($request->user())->projects()
            ->with(['sector:id,label', 'ministry:id,label', 'programme:id,name', 'agreements.donor:id,code,label', 'agreements.amendments', 'agreements.disbursements'])
            ->get();
        $zones = ReferentialItem::query()->where('type', 'zone')->get(['id', 'code', 'label', 'meta']);
        // captured before the portfolio reload, which does not select the donor code
        $continentOf = $projects->mapWithKeys(function (Project $p) {
            $continents = [];
            foreach ($p->agreements->where('is_counterpart', false) as $a) {
                $continent = config('dgf.donor_continents.'.$a->donor?->code);
                if ($continent) {
                    $continents[$continent] = $continent;
                }
            }

            return [$p->id => array_values($continents)];
        });
        // state of each project, as on the dashboard and the project list (Q39)
        $states = \App\Services\Attention::rows($projects->load(\App\Services\Portfolio::WITH), $today)->mapWithKeys(fn ($r) => [$r['id'] => \App\Services\Overview::state($r)]);

        return Inertia::render('cartographie/index', [
            'zones' => $zones->filter(fn ($z) => isset($z->meta['lat'], $z->meta['lng']))->map(fn ($z) => [
                'id' => $z->id, 'code' => $z->code, 'label' => $z->label, 'level' => $z->meta['niveau'] ?? 'région', 'lat' => $z->meta['lat'], 'lng' => $z->meta['lng'],
            ])->values(),
            'projects' => $projects->map(function (Project $p) use ($today, $states, $continentOf) {
                $envelope = '0';
                $disbursed = '0';
                foreach ($p->agreements->where('is_counterpart', false) as $a) {
                    $ceiling = Money::add((string) $a->amount_original, (string) $a->amendments->where('kind', 'avenant')->sum('amount_delta'));
                    $envelope = Money::add($envelope, Money::convert($ceiling, Rates::at($a->currency_code, $today)['rate']));
                    $disbursed = Money::add($disbursed, (string) $a->disbursements->where('kind', 'disbursement')->sum('amount_xof'));
                }

                return [
                    'id' => $p->id, 'code' => $p->code, 'title' => $p->title, 'status' => $p->status,
                    'sector' => $p->sector?->label, 'ministry' => $p->ministry?->label, 'programme' => $p->programme?->name,
                    'donors' => $p->agreements->where('is_counterpart', false)->pluck('donor.label')->filter()->unique()->values(),
                    'continents' => $continentOf[$p->id] ?? [],
                    'zones' => $p->zone_ids ?? [], 'startYear' => $p->starts_on?->year,
                    'envelope' => (float) $envelope, 'disbursed' => (float) $disbursed,
                    'state' => $states[$p->id] ?? 'delais',
                ];
            }),
        ]);
    }
}
