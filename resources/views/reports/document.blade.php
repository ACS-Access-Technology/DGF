<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="utf-8">
    <title>{{ $report->title }}</title>
    <style>
        body { font-family: "Segoe UI", Arial, sans-serif; color: #273142; margin: 32px; font-size: 12px; }
        header { border-bottom: 3px solid #e98735; padding-bottom: 12px; margin-bottom: 18px; }
        h1 { font-family: Georgia, serif; font-size: 22px; margin: 6px 0; }
        .eyebrow { color: #9c5118; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; font-size: 10px; }
        .demo { background: #fdf6dc; color: #8a6a00; padding: 6px 10px; border-radius: 6px; display: inline-block; }
        .kpis { display: flex; gap: 12px; margin: 14px 0; }
        .kpi { border: 1px solid #e8e7e3; border-radius: 8px; padding: 10px 14px; }
        .kpi b { display: block; font-size: 18px; font-family: Georgia, serif; }
        table { width: 100%; border-collapse: collapse; margin-top: 10px; }
        th, td { border-bottom: 1px solid #efeeea; padding: 6px; text-align: left; vertical-align: top; }
        th { background: #fffaf5; font-size: 10px; text-transform: uppercase; color: #5f6b7c; }
        td.n { text-align: right; white-space: nowrap; }
        .analysis { background: #fffaf5; border-left: 3px solid #e98735; padding: 10px 14px; margin-top: 16px; white-space: pre-line; }
        @media print { .noprint { display: none; } body { margin: 12mm; } }
    </style>
</head>
<body>
@if ($print)
    <p class="noprint"><button onclick="window.print()">Imprimer / enregistrer en PDF</button></p>
@endif
<header>
    <div class="eyebrow">Direction Générale des Financements · DSEPPP</div>
    <h1>{{ $report->title }}</h1>
    <div>Période {{ $report->period }} · généré le {{ \Illuminate\Support\Carbon::parse($report->payload['generated_at'])->format('d/m/Y H:i') }} · statut : {{ $report->status }}</div>
    <p class="demo">Données de démonstration, entièrement fictives : aucun chiffre réel de la DGF.</p>
</header>
@php($t = $report->payload['totals'])
<div class="kpis">
    <div class="kpi">Projets<b>{{ $t['projects'] }}</b></div>
    <div class="kpi">Enveloppe (contre-valeur FCFA)<b>{{ number_format($t['envelope'], 0, ',', ' ') }}</b></div>
    <div class="kpi">Décaissé (FCFA)<b>{{ number_format($t['disbursed'], 0, ',', ' ') }}</b></div>
    <div class="kpi">Taux de décaissement<b>{{ $t['rate'] === null ? '—' : str_replace('.', ',', $t['rate']).' %' }}</b></div>
</div>
<table>
    <thead><tr><th>Projet</th><th>Statut</th><th>Enveloppe FCFA</th><th>Décaissé FCFA</th><th>Taux</th><th>Physique</th><th>Recomm.</th><th>Risques</th></tr></thead>
    <tbody>
    @foreach ($report->payload['projects'] as $p)
        <tr>
            <td><b>{{ $p['code'] }}</b><br>{{ $p['title'] }}</td>
            <td>{{ $statuses[$p['status']] ?? $p['status'] }}</td>
            <td class="n">{{ number_format($p['envelope'], 0, ',', ' ') }}</td>
            <td class="n">{{ number_format($p['disbursed'], 0, ',', ' ') }}</td>
            <td class="n">{{ $p['rate'] === null ? '—' : str_replace('.', ',', $p['rate']).' %' }}</td>
            <td class="n">{{ $p['physical'] === null ? '—' : str_replace('.', ',', $p['physical']).' %' }}</td>
            <td class="n">{{ $p['recommendations'] === null ? '—' : str_replace('.', ',', $p['recommendations']).' %' }}</td>
            <td>{{ implode(' ; ', $p['risks']) ?: '—' }}</td>
        </tr>
    @endforeach
    </tbody>
</table>
@if ($report->analysis)
    <div class="analysis"><b>Analyse</b>
{{ $report->analysis }}</div>
@endif
</body>
</html>
