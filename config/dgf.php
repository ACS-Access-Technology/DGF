<?php

return [
    'institution' => 'Direction Générale des Financements',
    'structure' => 'Direction du Suivi et de l’Évaluation des Performances et des Projets et Programmes',
    'demo_password' => env('DEMO_PASSWORD', 'Demo-DGF-2026!'),
    'demo_login' => (bool) env('DGF_DEMO_LOGIN', false),

    'statuses' => [
        'en_maturation' => 'En maturation',
        'signe' => 'Signé',
        'en_vigueur' => 'En vigueur',
        'en_execution' => 'En exécution',
        'suspendu' => 'Suspendu',
        'proroge' => 'Prorogé',
        'en_cloture' => 'En clôture',
        'cloture' => 'Clôturé',
    ],

    // Proposition de POC : le CDC liste les statuts et ne décrit que le verrou de clôture.
    'transitions' => [
        'en_maturation' => ['signe'],
        'signe' => ['en_vigueur'],
        'en_vigueur' => ['en_execution'],
        'en_execution' => ['suspendu', 'proroge', 'en_cloture'],
        'suspendu' => ['en_execution'],
        'proroge' => ['en_execution', 'en_cloture'],
        'en_cloture' => ['cloture'],
        'cloture' => [],
    ],

    'modules' => [
        'administration' => ['label' => 'Administration', 'lot' => 'P1', 'url' => '/administration'],
        'ged' => ['label' => 'Documents', 'lot' => 'P1', 'url' => '/documents'],
        'courriers' => ['label' => 'Courriers', 'lot' => 'P1', 'url' => '/courriers'],
        'projets' => ['label' => 'Projets', 'lot' => 'P1', 'url' => '/projets'],
        'indicateurs' => ['label' => 'Indicateurs', 'lot' => 'P1', 'url' => '/indicateurs'],
        'marches' => ['label' => 'Marchés et ANO', 'lot' => 'P2', 'url' => '/marches'],
        'exonerations' => ['label' => 'Exonérations', 'lot' => 'P2', 'url' => '/exonerations'],
        'missions' => ['label' => 'Missions', 'lot' => 'P2', 'url' => '/missions'],
        'reunions' => ['label' => 'Réunions', 'lot' => 'P2', 'url' => '/reunions'],
        'cartographie' => ['label' => 'Cartographie', 'lot' => 'P2', 'url' => '/cartographie'],
        'rapports' => ['label' => 'Rapports', 'lot' => 'P3', 'url' => '/rapports'],
        'presences' => ['label' => 'Présences', 'lot' => 'P3', 'url' => '/presences'],
        'rh' => ['label' => 'Ressources humaines', 'lot' => 'P3', 'url' => '/rh'],
        'logistique' => ['label' => 'Logistique', 'lot' => 'P3', 'url' => '/logistique'],
        'informatique' => ['label' => 'Support informatique', 'lot' => 'P3', 'url' => '/informatique'],
    ],

    'roles' => [
        'admin' => ['name' => 'Administrateur général (DSI / DSEPPP)', 'two_factor' => true],
        'dg' => ['name' => 'Directeur Général (DGF)', 'two_factor' => true],
        'directeur' => ['name' => 'Directeur (DSEPPP)', 'two_factor' => true],
        'sous_directeur' => ['name' => 'Sous-directeur / Chef de service', 'two_factor' => true],
        'chef_projet' => ['name' => 'Chef de projet / Chargé de portefeuille', 'two_factor' => false],
        'suivi_evaluation' => ['name' => 'Chargé de suivi-évaluation', 'two_factor' => false],
        'superviseur' => ['name' => 'Superviseur du portefeuille', 'two_factor' => false],
        'archiviste' => ['name' => 'Gestionnaire documentaire / Archiviste', 'two_factor' => false],
        'assistant' => ['name' => 'Assistant administratif', 'two_factor' => false],
        'ugp' => ['name' => 'Coordonnateur de projet (UGP)', 'two_factor' => false],
        'acteur_depense' => ['name' => 'Acteur de la dépense', 'two_factor' => false],
        'dgmp' => ['name' => 'Acteur des marchés publics (DGMP)', 'two_factor' => false],
        'ministere' => ['name' => 'Ministère technique / MPD', 'two_factor' => false],
        'ptf' => ['name' => 'Partenaire technique et financier', 'two_factor' => false],
    ],

    // Matrice § 4.14. Les profils externes suivent le § 4.13, limités aux droits explicites.
    'matrix' => [
        'admin' => ['administration' => 'CLMS', 'ged' => 'CLMS', 'courriers' => 'CLMS', 'projets' => 'CLMS', 'indicateurs' => 'CLMS', 'marches' => 'CLMS', 'exonerations' => 'CLMS', 'missions' => 'CLMS', 'reunions' => 'CLMS', 'cartographie' => 'CLMS', 'rapports' => 'CLMS', 'presences' => 'CLMS', 'rh' => 'CLMS', 'logistique' => 'CLMS', 'informatique' => 'CLMS'],
        'dg' => ['administration' => 'L', 'ged' => 'L', 'courriers' => 'LV', 'projets' => 'L', 'indicateurs' => 'L', 'marches' => 'L', 'exonerations' => 'L', 'missions' => 'LV', 'reunions' => 'L', 'cartographie' => 'L', 'rapports' => 'LV', 'presences' => 'L', 'rh' => 'L', 'logistique' => 'L', 'informatique' => 'C'],
        'directeur' => ['administration' => 'L', 'ged' => 'LV', 'courriers' => 'LV', 'projets' => 'LV', 'indicateurs' => 'L', 'marches' => 'L', 'exonerations' => 'L', 'missions' => 'LV', 'reunions' => 'LM', 'cartographie' => 'L', 'rapports' => 'LV', 'presences' => 'L', 'rh' => 'LV', 'logistique' => 'LV', 'informatique' => 'C'],
        'sous_directeur' => ['ged' => 'LV', 'courriers' => 'LMV', 'projets' => 'LMV', 'indicateurs' => 'L', 'marches' => 'LV', 'exonerations' => 'LV', 'missions' => 'LV', 'reunions' => 'LM', 'cartographie' => 'L', 'rapports' => 'CLMV', 'presences' => 'L', 'rh' => 'LV', 'logistique' => 'LV', 'informatique' => 'C'],
        'chef_projet' => ['ged' => 'CLM', 'courriers' => 'L', 'projets' => 'CLM', 'indicateurs' => 'L', 'marches' => 'CLM', 'exonerations' => 'CLM', 'missions' => 'CLM', 'reunions' => 'CLM', 'cartographie' => 'LM', 'rapports' => 'CLM', 'presences' => 'L', 'logistique' => 'C', 'informatique' => 'C'],
        'suivi_evaluation' => ['ged' => 'CLM', 'courriers' => 'L', 'projets' => 'CLM', 'indicateurs' => 'CLM', 'marches' => 'L', 'exonerations' => 'L', 'missions' => 'CLM', 'reunions' => 'CLM', 'cartographie' => 'LM', 'rapports' => 'CLM', 'presences' => 'CLM', 'logistique' => 'C', 'informatique' => 'C'],
        'superviseur' => ['ged' => 'CLM', 'courriers' => 'L', 'projets' => 'CLM', 'indicateurs' => 'L', 'marches' => 'L', 'exonerations' => 'L', 'missions' => 'L', 'reunions' => 'L', 'cartographie' => 'L', 'rapports' => 'CLM', 'presences' => 'L', 'logistique' => 'C', 'informatique' => 'C'],
        'archiviste' => ['ged' => 'CLMS', 'courriers' => 'L', 'projets' => 'L', 'indicateurs' => 'L', 'marches' => 'L', 'exonerations' => 'L', 'missions' => 'L', 'reunions' => 'L', 'cartographie' => 'L', 'rapports' => 'L', 'presences' => 'L', 'logistique' => 'C', 'informatique' => 'C'],
        'assistant' => ['ged' => 'CLM', 'courriers' => 'CLM', 'projets' => 'L', 'indicateurs' => 'L', 'missions' => 'CLM', 'reunions' => 'CLM', 'rapports' => 'L', 'presences' => 'CLM', 'rh' => 'CLM', 'logistique' => 'CLM', 'informatique' => 'C'],
        'ugp' => ['ged' => 'CLM', 'projets' => 'CLM'],
        'acteur_depense' => ['ged' => 'L', 'projets' => 'L'],
        'dgmp' => ['projets' => 'L'],
        'ministere' => ['projets' => 'L'],
        'ptf' => ['ged' => 'L', 'projets' => 'L'],
    ],

    'global_roles' => ['admin', 'dg', 'directeur', 'superviseur', 'archiviste', 'assistant'],

    'referential_types' => [
        'bailleur' => 'Bailleurs',
        'type_financement' => 'Types de financement',
        'ministere' => 'Ministères',
        'ugp' => 'Unités de gestion',
        'secteur' => 'Secteurs',
        'zone' => 'Zones administratives',
        'devise' => 'Devises',
        'type_document' => 'Types de documents',
        'type_courrier' => 'Types de courriers',
    ],

    'document_categories' => [
        'Documents_officiels',
        'Actes_reglementaires',
        'Documents_statistiques',
        'Documents_projets',
        'Documents_strategiques',
        'Notes_administratives',
        'Documents_financiers',
    ],

    'allowed_mimes' => ['pdf', 'docx', 'xlsx', 'pptx', 'txt', 'md', 'png', 'jpg', 'jpeg'],
    'max_upload_kb' => 102400,

    'notifications' => [
        'imputation' => 'Un courrier vous a été imputé.',
        'circuit' => 'Une étape de validation vous est soumise.',
        'alerte' => 'Une alerte concerne votre périmètre.',
        'digest' => 'Synthèse des alertes ouvertes.',
    ],

    // Courriers (COU-01 à COU-14). Statuses, priorities and dispatch modes are descriptive; reminder lead is a parameter to confirm (Q-COU-01).
    'correspondence' => [
        'statuses' => ['enregistre' => 'Enregistré', 'impute' => 'Imputé', 'traite' => 'Traité', 'en_circuit' => 'En circuit de visa', 'valide' => 'Visé', 'rejete' => 'Rejeté', 'clos' => 'Envoyé / clos'],
        'priorities' => ['normale' => 'Normale', 'haute' => 'Haute', 'urgente' => 'Urgente'],
        'confidentiality' => ['standard' => 'Standard', 'confidentiel' => 'Confidentiel'],
        'refs' => ['emetteur' => 'Référence de l’émetteur', 'cabinet' => 'Référence du cabinet du Ministère', 'dgf' => 'Référence DGF', 'dseppp' => 'Référence DSEPPP', 'direction' => 'Référence de la direction concernée'],
        'dispatch_modes' => ['physique' => 'Dépôt physique', 'coursier' => 'Coursier', 'poste' => 'Voie postale', 'email' => 'Courrier électronique'],
        'reminder_days' => 2,
        // Demonstration templates for outgoing mail (COU-09); the DGF's official templates are to be supplied.
        'templates' => [
            'reponse' => ['label' => 'Réponse à un courrier', 'body' => "Objet : réponse à votre courrier [référence]\n\nMadame, Monsieur,\n\nNous accusons réception de votre courrier cité en référence et vous informons que [réponse].\n\nVeuillez agréer, Madame, Monsieur, l’expression de notre considération distinguée."],
            'transmission' => ['label' => 'Transmission de document', 'body' => "Objet : transmission de [document]\n\nMadame, Monsieur,\n\nNous avons l’honneur de vous transmettre, pour [suite à donner], le document cité en objet.\n\nVeuillez agréer, Madame, Monsieur, l’expression de notre considération distinguée."],
            'relance' => ['label' => 'Relance', 'body' => "Objet : relance — [objet initial]\n\nMadame, Monsieur,\n\nSauf erreur de notre part, notre courrier [référence] du [date] est resté sans suite. Nous vous saurions gré de bien vouloir [action attendue].\n\nVeuillez agréer, Madame, Monsieur, l’expression de notre considération distinguée."],
        ],
    ],
];
