<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="utf-8">
    <title>Accusé de réception {{ $mail->number }}</title>
    <style>
        body { font-family: "Segoe UI", Arial, sans-serif; color: #273142; margin: 40px auto; max-width: 720px; font-size: 13px; }
        header { border-bottom: 3px solid #e98735; padding-bottom: 12px; margin-bottom: 22px; display: flex; justify-content: space-between; gap: 16px; }
        h1 { font-family: Georgia, serif; font-size: 22px; margin: 4px 0; }
        .eyebrow { color: #9c5118; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; font-size: 10px; }
        .number { font-family: monospace; font-size: 18px; font-weight: 700; border: 2px solid #27865b; color: #1f6e4a; padding: 8px 12px; border-radius: 10px; align-self: flex-start; }
        dl { display: grid; grid-template-columns: 220px 1fr; gap: 8px 16px; }
        dt { color: #5f6b7c; } dd { margin: 0; font-weight: 600; }
        .demo { background: #fdf6dc; color: #8a6a00; padding: 6px 10px; border-radius: 6px; display: inline-block; margin-top: 18px; }
        .foot { margin-top: 28px; color: #5f6b7c; font-size: 11px; }
        @media print { .noprint { display: none; } body { margin: 15mm; } }
    </style>
</head>
<body>
<p class="noprint"><button onclick="window.print()">Imprimer / enregistrer en PDF</button></p>
<header>
    <div>
        <div class="eyebrow">Direction Générale des Financements · DSEPPP</div>
        <h1>Accusé de réception</h1>
        <div>Émis le {{ $mail->acknowledged_at?->format('d/m/Y à H:i') }}</div>
    </div>
    <div class="number">{{ $mail->number }}</div>
</header>
<dl>
    <dt>Objet</dt><dd>{{ $mail->subject }}</dd>
    <dt>Expéditeur</dt><dd>{{ $mail->sender ?? '—' }}</dd>
    <dt>Date de réception</dt><dd>{{ $mail->received_on?->format('d/m/Y') ?? '—' }}</dd>
    <dt>Type</dt><dd>{{ $mail->type?->label ?? '—' }}</dd>
    @foreach ($refs as $key => $label)
        @if (! empty($mail->refs[$key]))
            <dt>{{ $label }}</dt><dd>{{ $mail->refs[$key] }}</dd>
        @endif
    @endforeach
</dl>
<p class="foot">Le présent accusé atteste de l’enregistrement du courrier au registre « arrivée » sous le numéro ci-dessus. Il ne préjuge pas de la suite qui lui sera donnée.</p>
@if ($mail->is_demo)
    <p class="demo">Données de démonstration — document sans valeur.</p>
@endif
</body>
</html>
