@php
    $fcfa = fn ($v) => $v === null ? 'Non renseigné' : number_format((float) $v, 0, ',', ' ').' FCFA';
    $pct = fn ($v) => $v === null ? 'Non calculable' : number_format((float) $v, 1, ',', ' ').' %';
    $day = fn ($d) => $d ? \Illuminate\Support\Carbon::parse($d)->format('d/m/Y') : 'Non renseignée';
@endphp
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="utf-8">
    <title>{{ $title }} — {{ $asOf }}</title>
    <style>
        body { font-family: "Segoe UI", Arial, sans-serif; color: #273142; margin: 40px auto; max-width: 900px; font-size: 12px; }
        header { border-bottom: 3px solid #e98735; padding-bottom: 12px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: center; gap: 16px; }
        header img { height: 52px; }
        h1 { font-family: Georgia, serif; font-size: 22px; margin: 4px 0; }
        h2 { font-family: Georgia, serif; font-size: 16px; margin: 18px 0 4px; }
        .eyebrow { color: #9c5118; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; font-size: 10px; }
        .muted { color: #5f6b7c; }
        table { width: 100%; border-collapse: collapse; margin: 6px 0 12px; }
        th, td { text-align: left; padding: 5px 8px; border-bottom: 1px solid #e3e6eb; vertical-align: top; }
        th { color: #5f6b7c; font-weight: 600; font-size: 11px; }
        td.n, th.n { text-align: right; white-space: nowrap; }
        .alert { color: #b42318; }
        .print { background: #e98735; color: #273142; border: 0; border-radius: 15px; padding: 8px 16px; font-weight: 700; cursor: pointer; }
        @media print { .noprint { display: none; } body { margin: 12mm; max-width: none; } }
    </style>
</head>
<body>
@unless ($preview ?? false)
<p class="noprint"><button class="print" onclick="window.print()">Imprimer / enregistrer en PDF</button></p>
@endunless

<header>
    <div>
        <div class="eyebrow">Direction Générale des Financements · DSEPPP</div>
        <h1>{{ $title }}</h1>
        <div class="muted">Situation au {{ $asOf }} · montants en contre-valeur FCFA · données de votre périmètre</div>
        <div class="muted"><em>Modèle provisoire, en attendant le modèle officiel.</em></div>
    </div>
    <img src="{{ $logo ?? asset('brand/dgf.png') }}" alt="DGF">
</header>

@if (! empty($indicators))
    <h2>Indicateurs communs du portefeuille</h2>
    <table>
        <tr><th>Indicateur</th><th class="n">Valeur</th></tr>
        @foreach ($indicators as $i)
            <tr><td>{{ $i['label'] }}</td><td class="n">{{ $i['value'] }}</td></tr>
        @endforeach
    </table>
@endif

@forelse ($groups as $label => $items)
    <h2>{{ $groupLabel }} : {{ $label }}</h2>
    <table>
        <tr><th>Projet</th><th>Statut</th><th class="n">Financement</th><th class="n">Décaissé</th><th class="n">Taux</th><th class="n">Physique</th><th>Date limite</th></tr>
        @foreach ($items as $r)
            <tr>
                <td>{{ $r['code'] }} — {{ $r['title'] }}
                    @if ($r['reasons'])<div class="alert">{{ implode(' · ', $r['reasons']) }}</div>@endif
                </td>
                <td>{{ $statuses[$r['status']] ?? $r['status'] }}</td>
                <td class="n">{{ $fcfa($r['envelope']) }}</td>
                <td class="n">{{ $fcfa($r['disbursed']) }}</td>
                <td class="n">{{ $pct($r['rate']) }}</td>
                <td class="n">{{ $pct($r['physical']) }}</td>
                <td>{{ $day($r['deadline']) }}</td>
            </tr>
        @endforeach
    </table>
@empty
    <p class="muted">Aucun projet dans votre périmètre.</p>
@endforelse
</body>
</html>
