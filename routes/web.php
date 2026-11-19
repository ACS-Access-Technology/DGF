<?php

use App\Http\Controllers\AdminController;
use App\Http\Controllers\AlertController;
use App\Http\Controllers\AttendanceController;
use App\Http\Controllers\CartographyController;
use App\Http\Controllers\HrController;
use App\Http\Controllers\ItSupportController;
use App\Http\Controllers\LogisticsController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\Api\V1\PlatformApiController;
use App\Http\Controllers\CorrespondenceController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DocumentController;
use App\Http\Controllers\ExemptionController;
use App\Http\Controllers\IndicatorController;
use App\Http\Controllers\MarketController;
use App\Http\Controllers\MeetingController;
use App\Http\Controllers\MissionController;
use App\Http\Controllers\PlatformController;
use App\Http\Controllers\ProjectController;
use App\Http\Controllers\TwoFactorController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return redirect()->route(auth()->check() ? 'dashboard' : 'login');
})->name('home');

Route::middleware('auth')->group(function () {
    Route::get('deux-facteurs/configurer', [TwoFactorController::class, 'setup'])->name('two-factor.setup');
    Route::post('deux-facteurs/configurer', [TwoFactorController::class, 'confirm'])->name('two-factor.confirm');
    Route::get('deux-facteurs', [TwoFactorController::class, 'challenge'])->name('two-factor.challenge');
    Route::post('deux-facteurs', [TwoFactorController::class, 'verify'])->name('two-factor.verify');
});

Route::middleware(['auth', 'twofactor'])->group(function () {
    Route::get('dashboard', DashboardController::class)->name('dashboard');
    Route::get('recherche', [PlatformController::class, 'search'])->name('search');
    Route::get('notifications', [PlatformController::class, 'notifications'])->name('notifications');
    Route::post('notifications/{id}/lu', [PlatformController::class, 'readNotification'])->name('notifications.read');
    Route::post('commentaires', [PlatformController::class, 'comment'])->name('comments.store');

    Route::middleware('module:projets,L')->group(function () {
        Route::get('projets', [ProjectController::class, 'index'])->name('projects.index');
        Route::get('projets/creer', [ProjectController::class, 'create'])->name('projects.create');
        Route::post('projets', [ProjectController::class, 'store'])->name('projects.store');
        Route::get('projets/{project}', [ProjectController::class, 'show'])->name('projects.show');
        Route::get('projets/{project}/modifier', [ProjectController::class, 'edit'])->name('projects.edit');
        Route::put('projets/{project}', [ProjectController::class, 'update'])->name('projects.update');
        Route::delete('projets/{project}', [ProjectController::class, 'destroy'])->name('projects.destroy');
        Route::post('projets/{project}/statut', [ProjectController::class, 'transition'])->name('projects.transition');
        Route::post('projets/{project}/valider', [ProjectController::class, 'validateRecord'])->name('projects.validate');
        Route::post('projets/{project}/reouvrir', [ProjectController::class, 'reopen'])->name('projects.reopen');
        Route::post('projets/{project}/conventions', [ProjectController::class, 'storeAgreement'])->name('projects.agreements.store');
        Route::post('conventions/{agreement}/avenants', [ProjectController::class, 'storeAmendment'])->name('agreements.amendments.store');
        Route::post('conventions/{agreement}/mouvements', [ProjectController::class, 'storeDisbursement'])->name('agreements.disbursements.store');
        Route::post('decaissements/import', [ProjectController::class, 'importDisbursements'])->name('disbursements.import');
        Route::post('projets/{project}/activites', [ProjectController::class, 'storeActivity'])->name('projects.activities.store');
        Route::post('projets/{project}/elements/{kind}', [ProjectController::class, 'storeSimple'])->name('projects.simple.store');
        Route::post('projets/{project}/cloture', [ProjectController::class, 'validateClosure'])->name('projects.closure');
        Route::post('projets/{project}/achevement', [ProjectController::class, 'attachCompletion'])->name('projects.completion');
    });

    Route::middleware('module:ged,L')->group(function () {
        Route::get('documents', [DocumentController::class, 'index'])->name('documents.index');
        Route::post('documents', [DocumentController::class, 'store'])->name('documents.store');
        Route::get('documents/partage/{token}', [DocumentController::class, 'shared'])->name('documents.shared');
        Route::get('documents/{document}', [DocumentController::class, 'show'])->name('documents.show');
        Route::post('documents/{document}/versions', [DocumentController::class, 'version'])->name('documents.versions.store');
        Route::post('documents/{document}/partage', [DocumentController::class, 'share'])->name('documents.share');
        Route::get('versions/{version}/fichier', [DocumentController::class, 'file'])->name('documents.file');
        Route::delete('documents/{document}', [DocumentController::class, 'destroy'])->name('documents.destroy');
        Route::post('documents/{document}/restaurer', [DocumentController::class, 'restore'])->name('documents.restore');
        Route::post('documents/{document}/archive', [DocumentController::class, 'archive'])->name('documents.archive');
    });

    Route::middleware('module:courriers,L')->group(function () {
        Route::get('courriers', [CorrespondenceController::class, 'index'])->name('correspondences.index');
        Route::post('courriers', [CorrespondenceController::class, 'store'])->name('correspondences.store');
        Route::get('courriers/{correspondence}', [CorrespondenceController::class, 'show'])->name('correspondences.show');
        Route::post('courriers/{correspondence}/imputer', [CorrespondenceController::class, 'assign'])->name('correspondences.assign');
        Route::post('courriers/{correspondence}/envoyer', [CorrespondenceController::class, 'send'])->name('correspondences.send');
        Route::get('courriers/{correspondence}/accuse', [CorrespondenceController::class, 'receipt'])->name('correspondences.receipt');
        Route::post('imputations/{assignment}/reaffecter', [CorrespondenceController::class, 'reassign'])->name('correspondences.reassign');
        Route::post('imputations/{assignment}/traiter', [CorrespondenceController::class, 'complete'])->name('correspondences.complete');
        Route::post('circuits/{workflow}', [CorrespondenceController::class, 'act'])->name('workflows.act');
    });

    Route::middleware('module:indicateurs,L')->group(function () {
        Route::get('indicateurs', [IndicatorController::class, 'index'])->name('indicators.index');
    });

    Route::get('alertes', [AlertController::class, 'index'])->name('alerts.index');
    Route::post('alertes/{alert}', [AlertController::class, 'update'])->name('alerts.update');
    Route::put('regles-alertes/{alertRule}', [AlertController::class, 'rule'])->name('alerts.rules.update');

    Route::middleware('module:administration,L')->group(function () {
        Route::get('administration', [AdminController::class, 'index'])->name('admin.index');
        Route::get('administration/audit', [AdminController::class, 'audit'])->name('admin.audit');
        Route::get('administration/habilitations.csv', [AdminController::class, 'rights'])->name('admin.rights');
        Route::get('administration/referentiels.csv', [AdminController::class, 'exportReferentials'])->name('admin.referentials.export');
    });
    Route::middleware('module:administration,M')->group(function () {
        Route::post('administration/utilisateurs', [AdminController::class, 'storeUser'])->name('admin.users.store');
        Route::put('administration/utilisateurs/{user}', [AdminController::class, 'updateUser'])->name('admin.users.update');
        Route::post('administration/utilisateurs/{user}/affectations', [AdminController::class, 'assign'])->name('admin.users.assign');
        Route::post('administration/utilisateurs/import', [AdminController::class, 'importUsers'])->name('admin.users.import');
        Route::post('administration/demandes', [AdminController::class, 'storeRequest'])->name('admin.requests.store');
        Route::post('administration/demandes/{accessRequest}', [AdminController::class, 'decideRequest'])->name('admin.requests.decide');
        Route::post('administration/referentiels', [AdminController::class, 'storeReferential'])->name('admin.referentials.store');
        Route::post('administration/referentiels/import', [AdminController::class, 'importReferentials'])->name('admin.referentials.import');
        Route::post('administration/taux', [AdminController::class, 'storeRate'])->name('admin.rates.store');
        Route::post('administration/annonce', [AdminController::class, 'announcement'])->name('admin.announcement');
    });

    // Lot P2 (CDC § 5.6 to 5.9). Each action re-checks the matrix right and the project scope in its controller.
    Route::middleware('module:marches,L')->group(function () {
        Route::get('marches', [MarketController::class, 'index'])->name('markets.index');
        Route::post('marches/{market}/avancer', [MarketController::class, 'advance'])->name('markets.advance');
        Route::post('marches/{market}/ano', [MarketController::class, 'requestAno'])->name('markets.ano');
        Route::post('ano/{ano}/reponse', [MarketController::class, 'answerAno'])->name('ano.answer');
    });
    Route::middleware('module:exonerations,L')->group(function () {
        Route::get('exonerations', [ExemptionController::class, 'index'])->name('exemptions.index');
        Route::post('exonerations/{exemption}/piece', [ExemptionController::class, 'toggle'])->name('exemptions.toggle');
        Route::post('exonerations/{exemption}/transmettre', [ExemptionController::class, 'transmit'])->name('exemptions.transmit');
        Route::post('exonerations/{exemption}/decision', [ExemptionController::class, 'decide'])->name('exemptions.decide');
    });
    Route::middleware('module:missions,L')->group(function () {
        Route::get('missions', [MissionController::class, 'index'])->name('missions.index');
        Route::post('missions', [MissionController::class, 'store'])->name('missions.store');
        Route::post('missions/{mission}/soumettre', [MissionController::class, 'submit'])->name('missions.submit');
        Route::post('missions/{mission}/decision', [MissionController::class, 'decide'])->name('missions.decide');
        Route::post('missions/{mission}/cloture', [MissionController::class, 'complete'])->name('missions.complete');
        Route::post('recommandations/{recommendation}', [MissionController::class, 'recommendation'])->name('recommendations.update');
    });
    Route::middleware('module:reunions,L')->group(function () {
        Route::get('reunions', [MeetingController::class, 'index'])->name('meetings.index');
        Route::post('reunions', [MeetingController::class, 'store'])->name('meetings.store');
        Route::post('reunions/{meeting}/statut', [MeetingController::class, 'status'])->name('meetings.status');
        Route::post('reunions/{meeting}/decisions', [MeetingController::class, 'decision'])->name('meetings.decision');
        Route::post('decisions/{decision}', [MeetingController::class, 'decisionStatus'])->name('decisions.status');
    });
    // QR check-in: any authenticated user may sign the attendance sheet of the meeting the code belongs to.
    Route::get('presences/emargement/{token}', [MeetingController::class, 'checkin'])->name('attendance.checkin');
    Route::post('presences/emargement/{token}', [MeetingController::class, 'sign'])->name('attendance.sign');

    // Module 10 (P2) and lot P3 (CDC § 5.10 to 5.15). Controllers re-check C/M/V rights and the data scope.
    Route::get('cartographie', CartographyController::class)->middleware('module:cartographie,L')->name('map.index');
    Route::middleware('module:rapports,L')->group(function () {
        Route::get('rapports', [ReportController::class, 'index'])->name('reports.index');
        Route::post('rapports', [ReportController::class, 'store'])->name('reports.store');
        Route::post('rapports/{report}/soumettre', [ReportController::class, 'submit'])->name('reports.submit');
        Route::post('rapports/{report}/decision', [ReportController::class, 'decide'])->name('reports.decide');
        Route::get('rapports/{report}/export/{format}', [ReportController::class, 'export'])->name('reports.export');
    });
    Route::middleware('module:presences,L')->group(function () {
        Route::get('presences', [AttendanceController::class, 'index'])->name('attendance.index');
        Route::post('presences/{meeting}', [AttendanceController::class, 'store'])->name('attendance.store');
        Route::post('presences/{meeting}/valider', [AttendanceController::class, 'validateSheet'])->name('attendance.validate');
        Route::get('presences/{meeting}/export', [AttendanceController::class, 'export'])->name('attendance.export');
    });
    Route::middleware('module:rh,L')->group(function () {
        Route::get('rh', [HrController::class, 'index'])->name('hr.index');
        Route::post('rh/agents', [HrController::class, 'storeStaff'])->name('hr.staff.store');
        Route::post('rh/agents/{staff}/affectation', [HrController::class, 'reassign'])->name('hr.staff.reassign');
        Route::post('rh/agents/{staff}/formations', [HrController::class, 'storeTraining'])->name('hr.training.store');
        Route::post('rh/conges', [HrController::class, 'storeLeave'])->name('hr.leave.store');
        Route::post('rh/conges/{leave}', [HrController::class, 'decideLeave'])->name('hr.leave.decide');
    });
    Route::middleware('module:logistique,L|C')->group(function () {
        Route::get('logistique', [LogisticsController::class, 'index'])->name('logistics.index');
        Route::post('logistique/demandes', [LogisticsController::class, 'storeRequest'])->name('logistics.request');
        Route::post('logistique/demandes/{materialRequest}/decision', [LogisticsController::class, 'decide'])->name('logistics.decide');
        Route::post('logistique/demandes/{materialRequest}/livrer', [LogisticsController::class, 'deliver'])->name('logistics.deliver');
        Route::post('logistique/articles/{item}/mouvement', [LogisticsController::class, 'movement'])->name('logistics.movement');
        Route::post('logistique/vehicules/{vehicle}/affectation', [LogisticsController::class, 'assignVehicle'])->name('logistics.vehicle.assign');
        Route::post('logistique/vehicules/{vehicle}/carburant', [LogisticsController::class, 'fuel'])->name('logistics.vehicle.fuel');
    });
    Route::middleware('module:informatique,L|C')->group(function () {
        Route::get('informatique', [ItSupportController::class, 'index'])->name('it.index');
        Route::post('informatique/tickets', [ItSupportController::class, 'store'])->name('it.store');
        Route::post('informatique/tickets/{ticket}', [ItSupportController::class, 'process'])->name('it.process');
        Route::post('informatique/tickets/{ticket}/evaluation', [ItSupportController::class, 'rate'])->name('it.rate');
        Route::post('informatique/equipements/{equipment}', [ItSupportController::class, 'assignEquipment'])->name('it.equipment');
    });

    Route::get('modules/{module}', [PlatformController::class, 'planned'])->name('modules.planned');

    Route::prefix('api/v1')->group(function () {
        Route::get('projects', [PlatformApiController::class, 'projects']);
        Route::get('projects/{project}', [PlatformApiController::class, 'showProject']);
        Route::get('indicators', [PlatformApiController::class, 'indicators']);
        Route::get('alerts', [PlatformApiController::class, 'alerts']);
    });
});

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
