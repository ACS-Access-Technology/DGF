@php
    $fcfa = fn ($v) => $v === null ? 'Non renseigné' : number_format((float) $v, 0, ',', ' ').' FCFA';
    $pct = fn ($v) => $v === null ? 'Non calculable' : number_format((float) $v, 1, ',', ' ').' %';
    $value = fn ($code, $v) => match ($indicators[$code]->unit ?? '%') {
        'devise' => $fcfa($v),
        'jours' => $v === null ? 'Non renseigné' : $v.' j',
        default => $pct($v),
    };
@endphp
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="utf-8">
    <title>Rapport harmonisé du portefeuille — {{ $period }}</title>
    <style>
        body { font-family: "Segoe UI", Arial, sans-serif; color: #273142; margin: 40px auto; max-width: 820px; font-size: 12px; }
        header { border-bottom: 3px solid #e98735; padding-bottom: 12px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: center; gap: 16px; }
        header img { height: 52px; }
        h1 { font-family: Georgia, serif; font-size: 22px; margin: 4px 0; }
        h2 { font-family: Georgia, serif; font-size: 17px; margin: 0 0 4px; }
        .eyebrow { color: #9c5118; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; font-size: 10px; }
        .muted { color: #5f6b7c; }
        table { width: 100%; border-collapse: collapse; margin: 10px 0 16px; }
        th, td { text-align: left; padding: 5px 8px; border-bottom: 1px solid #e3e6eb; vertical-align: top; }
        th { color: #5f6b7c; font-weight: 600; font-size: 11px; }
        td.n { text-align: right; white-space: nowrap; }
        section.sheet { break-before: page; padding-top: 8px; }
        dl { display: grid; grid-template-columns: 190px 1fr 190px 1fr; gap: 6px 12px; margin: 10px 0; }
        dt { color: #5f6b7c; } dd { margin: 0; font-weight: 600; }
        .print { background: #e98735; color: #273142; border: 0; border-radius: 15px; padding: 8px 16px; font-weight: 700; cursor: pointer; }
        @media print { .noprint { display: none; } body { margin: 12mm; max-width: none; } }
    </style>
</head>
<body>
<p class="noprint"><button class="print" onclick="window.print()">Imprimer / enregistrer en PDF</button></p>

<header>
    <div>
        <div class="eyebrow">Direction Générale des Financements · DSEPPP</div>
        <h1>Rapport harmonisé du portefeuille</h1>
        <div class="muted">Période {{ $period }} · situation au {{ $asOf }} · {{ $portfolio['context']['projects'] }} projet(s)</div>
    </div>
    <img src="{{ asset('brand/dgf.png') }}" alt="DGF">
</header>

<h2>Synthèse du portefeuille</h2>
<table>
    <tr><th>Indicateur</th><th style="text-align:right">Valeur</th></tr>
    @foreach ($indicators as $code => $ind)
        <tr><td>{{ $ind->label }}</td><td class="n">{{ $value($code, $portfolio[$code] ?? null) }}</td></tr>
    @endforeach
</table>
<table>
    <tr><th>Projet</th><th>Statut</th><th style="text-align:right">Financement</th><th style="text-align:right">Décaissé</th><th style="text-align:right">Taux</th><th>Date limite</th></tr>
    @foreach ($projects as $p)
        @php($r = $rows[$p->id])
        <tr>
            <td>{{ $p->code }} — {{ $p->title }}</td>
            <td>{{ $statuses[$p->status] ?? $p->status }}</td>
            <td class="n">{{ $fcfa($r['envelope']) }}</td>
            <td class="n">{{ $fcfa($r['disbursed']) }}</td>
            <td class="n">{{ $pct($r['rate']) }}</td>
            <td>{{ $r['deadline'] ? \Illuminate\Support\Carbon::parse($r['deadline'])->format('d/m/Y') : 'Non renseignée' }}</td>
        </tr>
    @endforeach
</table>

@foreach ($projects as $p)
    @php($r = $rows[$p->id])
    <section class="sheet">
        <div class="eyebrow">Fiche projet · {{ $p->code }}</div>
        <h2>{{ $p->title }}</h2>
        <dl>
            <dt>Statut</dt><dd>{{ $statuses[$p->status] ?? $p->status }}</dd>
            <dt>Secteur</dt><dd>{{ $r['sector'] ?? 'Non renseigné' }}</dd>
            <dt>Unité de gestion</dt><dd>{{ $r['ugp'] ?? 'Non renseignée' }}</dd>
            <dt>Responsable</dt><dd>{{ $r['responsible'] ?? 'Non renseigné' }}</dd>
            <dt>Financement</dt><dd>{{ $fcfa($r['envelope']) }}</dd>
            <dt>Engagé</dt><dd>{{ $fcfa($r['committed']) }}</dd>
            <dt>Décaissé</dt><dd>{{ $fcfa($r['disbursed']) }}</dd>
            <dt>Reste à décaisser</dt><dd>{{ $fcfa($r['remaining']) }}</dd>
            <dt>Exécution physique</dt><dd>{{ $pct($r['physical']) }}</dd>
            <dt>Date limite de décaissement</dt><dd>{{ $r['deadline'] ? \Illuminate\Support\Carbon::parse($r['deadline'])->format('d/m/Y') : 'Non renseignée' }}</dd>
            <dt>Risques (dont élevés)</dt><dd>{{ $r['risks'] }} ({{ $r['highRisks'] }})</dd>
            <dt>Recommandations ouvertes</dt><dd>{{ $r['openRecommendations'] }}</dd>
        </dl>
        <table>
            <tr><th>Indicateur</th><th style="text-align:right">Valeur</th></tr>
            @foreach ($indicators as $code => $ind)
                <tr><td>{{ $ind->label }}</td><td class="n">{{ $value($code, $perProject[$p->id][$code] ?? null) }}</td></tr>
            @endforeach
        </table>
        @if ($p->recommendations->whereIn('status', ['non_demarree', 'en_cours'])->isNotEmpty())
            <table>
                <tr><th>Recommandation ouverte</th><th>Responsable</th><th>Échéance</th></tr>
                @foreach ($p->recommendations->whereIn('status', ['non_demarree', 'en_cours']) as $reco)
                    <tr><td>{{ $reco->label }}</td><td>{{ $reco->responsible ?? 'Non renseigné' }}</td><td>{{ $reco->due_on?->format('d/m/Y') ?? 'Non renseignée' }}</td></tr>
                @endforeach
            </table>
        @endif
    </section>
@endforeach
</body>
</html>
