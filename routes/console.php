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

Schedule::command('dgf:alerts')->daily();
Schedule::command('dgf:digest')->weekly();
