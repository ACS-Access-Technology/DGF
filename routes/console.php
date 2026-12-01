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
    $projects = \App\Models\Project::query()->whereNotIn('status', \App\Services\ProjectRules::PRE_SIGNATURE)->get();
    $projects->each(fn ($project) => \App\Services\IndicatorCalculator::forProject($project, $period));
    $this->info($projects->count()." projet(s) historisé(s) pour $period.");
})->purpose('Calcule et historise les indicateurs du référentiel commun (TDB-02, TDB-03)');


Schedule::command('dgf:alerts')->daily();
Schedule::command('dgf:indicators')->dailyAt('02:00');
Schedule::command('dgf:digest')->weekly();
