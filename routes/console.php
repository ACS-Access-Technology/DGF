<?php

use App\Services\Alerts;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('dgf:alerts', function () {
    $count = Alerts::refresh();
    $this->info($count.' alerte(s).');
})->purpose('Recalcule les alertes métier');

Artisan::command('dgf:digest', function () {
    Alerts::digest();
    $this->info('Synthèse envoyée.');
})->purpose('Envoie la synthèse hebdomadaire des alertes');

Artisan::command('dgf:indicators {period?}', function (?string $period = null) {
    $period ??= now()->format('Y-m');
    $projects = \App\Models\Project::query()->where('status', '!=', 'en_maturation')->get();
    $projects->each(fn ($project) => \App\Services\IndicatorCalculator::forProject($project, $period));
    $this->info($projects->count()." projet(s) historisé(s) pour $period.");
})->purpose('Calcule et historise les indicateurs du référentiel commun (TDB-02, TDB-03)');

Artisan::command('dgf:courriers', function () {
    $this->info(\App\Services\Mailroom::remind().' rappel(s) de courrier.');
})->purpose('Rappels d’échéance et alertes de retard des imputations de courrier (COU-13)');

Schedule::command('dgf:alerts')->daily();
Schedule::command('dgf:courriers')->dailyAt('07:00');
Schedule::command('dgf:indicators')->dailyAt('02:00');
Schedule::command('dgf:digest')->weekly();
