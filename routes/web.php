<?php

use App\Http\Controllers\AdminController;
use App\Http\Controllers\AlertController;
use App\Http\Controllers\CartographyController;
use App\Http\Controllers\Api\V1\PlatformApiController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\MissionController;
use App\Http\Controllers\MeetingController;
use App\Http\Controllers\MarketController;
use App\Http\Controllers\MarketFollowUpController;
use App\Http\Controllers\ExemptionController;
use App\Http\Controllers\CorrespondenceController;
use App\Http\Controllers\DocumentController;
use App\Http\Controllers\IndicatorController;
use App\Http\Controllers\PlatformController;
use App\Http\Controllers\ProjectController;
use App\Http\Controllers\ProjectModuleController;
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
    Route::get('notifications', [PlatformController::class, 'notifications'])->name('notifications');
    Route::post('notifications/{id}/lu', [PlatformController::class, 'readNotification'])->name('notifications.read');
    Route::post('commentaires', [PlatformController::class, 'comment'])->name('comments.store');

    Route::middleware('module:projets,L')->group(function () {
        Route::get('projets', [ProjectController::class, 'index'])->name('projects.index');
        Route::get('projets/creer', [ProjectController::class, 'create'])->name('projects.create');
        Route::get('projets/import/modele', [ProjectController::class, 'importTemplate'])->name('projects.import.template');
        Route::post('projets/import', [ProjectController::class, 'importProjects'])->name('projects.import');
        // Merged project modules (declared before projets/{project} so the segment is not read as a project id).
        Route::get('projets/etapes', [ProjectModuleController::class, 'steps'])->name('modules.steps');
        Route::get('projets/timeline', [\App\Http\Controllers\TimelineController::class, 'index'])->name('modules.timeline');
        Route::post('etapes/{step}', [ProjectModuleController::class, 'updateStep'])->name('modules.steps.update');
        Route::post('etapes/{step}/relance', [ProjectModuleController::class, 'remindStep'])->name('modules.steps.remind');
        Route::post('etapes/{step}/realisation', [ProjectModuleController::class, 'completeStep'])->name('modules.steps.complete');
        Route::get('projets/preparation', [ProjectModuleController::class, 'maturity'])->name('modules.maturity');
        Route::get('projets/preparation/mise-en-vigueur', [ProjectModuleController::class, 'entryIntoForce'])->name('modules.entry');
        Route::get('projets/financement', [ProjectModuleController::class, 'expenditure'])->name('modules.expenditure');
        Route::post('projets/financement/dossiers', [ProjectModuleController::class, 'openFile'])->name('modules.expenditure.open');
        Route::post('projets/financement/dossiers/etape', [ProjectModuleController::class, 'recordStep'])->name('modules.expenditure.step');
        // Tab of the « Exonérations et contrepartie de l’État » module (DT-24); the old address still leads there.
        Route::get('exonerations/contrepartie', [ProjectModuleController::class, 'counterpart'])->name('modules.counterpart');
        Route::post('exonerations/contrepartie', [ProjectModuleController::class, 'saveCounterpart'])->name('modules.counterpart.save');
        Route::post('exonerations/contrepartie/{project}/relance', [ProjectModuleController::class, 'remindCounterpart'])->name('modules.counterpart.remind');
        Route::redirect('projets/financement/contrepartie', '/exonerations/contrepartie');
        Route::get('projets/marches/execution', [ProjectModuleController::class, 'marketExecution'])->name('modules.markets');
        Route::post('marches/{market}/suivi', [ProjectModuleController::class, 'updateMarketExecution'])->name('modules.markets.update');
        Route::post('marches/{market}/blocages', [MarketFollowUpController::class, 'report'])->name('markets.blockages.store');
        Route::post('blocages/{blockage}/levee', [MarketFollowUpController::class, 'lift'])->name('markets.blockages.lift');
        Route::post('marches/{market}/visites', [MarketFollowUpController::class, 'plan'])->name('markets.visits.store');
        Route::post('visites/{mission}/compte-rendu', [MarketFollowUpController::class, 'complete'])->name('markets.visits.complete');
        Route::get('projets/echeances', [ProjectModuleController::class, 'deadlines'])->name('modules.deadlines');
        Route::get('projets/echeances/cloture', [ProjectModuleController::class, 'closure'])->name('modules.closure');
        Route::post('cloture/{check}', [ProjectModuleController::class, 'updateClosureItem'])->name('modules.closure.item');
        Route::post('projets/{project}/negociation', [ProjectModuleController::class, 'updateNegotiation'])->name('modules.negotiation.update');
        Route::post('projets/{project}/demandes-decaissement', [ProjectModuleController::class, 'storeDrawdownRequest'])->name('modules.drawdowns.store');
        Route::post('demandes-decaissement/{drawdown}', [ProjectModuleController::class, 'transitionDrawdownRequest'])->name('modules.drawdowns.transition');
        Route::post('projets/{project}/maturite', [ProjectModuleController::class, 'updateMaturity'])->name('modules.maturity.update');
        Route::post('projets/{project}/maturite/etudes', [ProjectModuleController::class, 'updateStudies'])->name('modules.maturity.studies');
        Route::post('conditions/{condition}', [ProjectModuleController::class, 'updateCondition'])->name('modules.conditions.update');
        Route::get('recommandations', [ProjectModuleController::class, 'recommendations'])->name('modules.recommendations');
        Route::post('contexte', [\App\Http\Controllers\Auth\AuthenticatedSessionController::class, 'switchContext'])->name('context.switch');
        Route::get('partenaires', \App\Http\Controllers\PartnerController::class)->name('partners.index');
        Route::get('partenaires/bailleurs', [\App\Http\Controllers\PartnerController::class, 'donors'])->name('partners.donors');
        Route::get('reporting', [\App\Http\Controllers\ReportingController::class, 'index'])->name('reporting.index');
        Route::post('reporting/mensuel', [\App\Http\Controllers\ReportingController::class, 'submit'])->name('reporting.submit');
        Route::post('reporting/declarations', [\App\Http\Controllers\DeclarationController::class, 'store'])->name('reporting.declarations.store');
        Route::post('reporting/declarations/{declaration}', [\App\Http\Controllers\DeclarationController::class, 'transition'])->name('reporting.declarations.transition');
        Route::get('reporting/evaluation', [\App\Http\Controllers\CadreEvaluationController::class, 'index'])->name('reporting.evaluation');
        Route::post('reporting/evaluation', [\App\Http\Controllers\CadreEvaluationController::class, 'store'])->name('reporting.evaluation.store');
        Route::post('reporting/evaluation/{evaluation}/reponse', [\App\Http\Controllers\CadreEvaluationController::class, 'respond'])->name('reporting.evaluation.respond');
        Route::get('reporting/{format}', [\App\Http\Controllers\ReportingController::class, 'export'])->name('reporting.export');
        Route::post('recommandations/{recommendation}/suivi', [ProjectModuleController::class, 'updateRecommendation'])->name('modules.recommendations.update');
        Route::post('projets', [ProjectController::class, 'store'])->name('projects.store');
        Route::get('projets/{project}', [ProjectController::class, 'show'])->name('projects.show');
        Route::get('projets/{project}/modifier', [ProjectController::class, 'edit'])->name('projects.edit');
        Route::put('projets/{project}', [ProjectController::class, 'update'])->name('projects.update');
        Route::delete('projets/{project}', [ProjectController::class, 'destroy'])->name('projects.destroy');
        Route::post('projets/{project}/statut', [ProjectController::class, 'transition'])->name('projects.transition');
        Route::post('projets/{project}/demandes-statut', [ProjectController::class, 'requestStatus'])->name('projects.status-requests.store');
        Route::post('demandes-statut/{statusRequest}', [ProjectController::class, 'decideStatus'])->name('status-requests.decide');
        Route::post('demandes-statut/{statusRequest}/avis', [ProjectController::class, 'opinionStatus'])->name('status-requests.opinion');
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
        Route::get('documents/{document}', [DocumentController::class, 'show'])->name('documents.show');
        Route::put('documents/{document}', [DocumentController::class, 'update'])->name('documents.update');
        Route::post('documents/{document}/versions', [DocumentController::class, 'version'])->name('documents.versions.store');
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

    // alerts are project data: same right as the menu entry (the technical supervisor has none, DT-28)
    Route::middleware('module:projets,L')->group(function () {
        Route::get('alertes', [AlertController::class, 'index'])->name('alerts.index');
        Route::post('alertes/{alert}', [AlertController::class, 'update'])->name('alerts.update');
        Route::post('alertes/{alert}/relance', [AlertController::class, 'remind'])->name('alerts.remind');
        Route::post('alertes/{alert}/escalade', [AlertController::class, 'escalate'])->name('alerts.escalate');
        Route::post('alertes/{alert}/suite', [AlertController::class, 'answerEscalation'])->name('alerts.escalation.answer');
    });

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
        Route::post('administration/annonce', [AdminController::class, 'announcement'])->name('admin.announcement');
        Route::post('administration/parametres/{key}', [AdminController::class, 'updateParameter'])->name('admin.parameters.update');
        Route::post('administration/circuits/{step}', [AdminController::class, 'updateCircuitStep'])->name('admin.circuits.update');
    });

    Route::middleware('module:marches,L')->group(function () {
        Route::get('marches', [MarketController::class, 'index'])->name('markets.index');
        Route::post('marches/{market}/avancer', [MarketController::class, 'advance'])->name('markets.advance');
        Route::post('marches/{market}/ano', [MarketController::class, 'requestAno'])->name('markets.ano');
        Route::post('ano/{ano}/reponse', [MarketController::class, 'answerAno'])->name('ano.answer');
    });
    // The screen is a tab of « Projets »: every profile that reads projects opens it.
    // Creating, editing and visas stay on the exemption rights (C, M, V).
    Route::get('exonerations', [ExemptionController::class, 'index'])->middleware('module:projets,L')->name('exemptions.index');
    Route::middleware('module:exonerations,L')->group(function () {
        Route::post('exonerations', [ExemptionController::class, 'store'])->name('exemptions.store');
        Route::post('exonerations/{exemption}/piece', [ExemptionController::class, 'toggle'])->name('exemptions.toggle');
        Route::post('exonerations/{exemption}/transmettre', [ExemptionController::class, 'transmit'])->name('exemptions.transmit');
        Route::post('exonerations/{exemption}/decision', [ExemptionController::class, 'decide'])->name('exemptions.decide');
        Route::post('exonerations/{exemption}/visa', [ExemptionController::class, 'review'])->name('exemptions.review');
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

    Route::get('cartographie', CartographyController::class)->middleware('module:cartographie,L')->name('map.index');

    Route::prefix('api/v1')->group(function () {
        Route::get('projects', [PlatformApiController::class, 'projects']);
        Route::get('projects/{project}', [PlatformApiController::class, 'showProject']);
        Route::get('indicators', [PlatformApiController::class, 'indicators']);
        Route::get('alerts', [PlatformApiController::class, 'alerts']);
    });
});

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
