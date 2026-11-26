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

    // Transition graph proposed to the DSEPPP (Q7): the specification lists the statuses and only the closure lock.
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

    // Menu. Owner decision of 26/11/2026: every project-related module of the specifications sits under « Projets », merged into
    // five modules; each module shows its parts as tabs (`tabs`). No module number is shown (spec « Exécution et pilotage » § 1).
    // `right` is the matrix module checked for the entry; `match` the URL prefixes that make the entry active.
    'menu' => [
        ['group' => 'Pilotage', 'items' => [
            ['key' => 'dashboard', 'label' => 'Tableau de bord', 'url' => '/dashboard', 'right' => null],
            ['key' => 'alertes', 'label' => 'Alertes', 'url' => '/alertes', 'right' => 'projets'],
            ['key' => 'indicateurs', 'label' => 'Indicateurs', 'url' => '/indicateurs', 'right' => 'indicateurs'],
            ['key' => 'cartographie', 'label' => 'Cartographie', 'url' => '/cartographie', 'right' => 'cartographie'],
        ]],
        ['group' => 'Projets', 'items' => [
            ['key' => 'projets', 'label' => 'Portefeuille', 'url' => '/projets', 'right' => 'projets'],
            ['key' => 'preparation', 'label' => 'Préparation et démarrage', 'url' => '/projets/preparation', 'right' => 'projets', 'match' => ['/projets/preparation']],
            ['key' => 'financement', 'label' => 'Circuit de la dépense', 'url' => '/projets/financement', 'right' => 'projets', 'match' => ['/projets/financement']],
            // DT-24: exemptions and State counterpart are a module of their own (concept note of 11/2026, specifications 02 § 2).
            ['key' => 'exonerations', 'label' => 'Exonérations et contrepartie de l’État', 'url' => '/exonerations', 'right' => 'exonerations', 'match' => ['/exonerations']],
            ['key' => 'marches', 'label' => 'Marchés', 'url' => '/marches', 'right' => 'marches', 'match' => ['/marches', '/projets/marches']],
            ['key' => 'echeances', 'label' => 'Échéances et clôture', 'url' => '/projets/echeances', 'right' => 'projets', 'match' => ['/projets/echeances']],
        ]],
        ['group' => 'Suivi des acteurs', 'items' => [
            ['key' => 'recommandations', 'label' => 'Recommandations', 'url' => '/recommandations', 'right' => 'projets'],
            ['key' => 'missions', 'label' => 'Missions', 'url' => '/missions', 'right' => 'missions'],
            ['key' => 'reunions', 'label' => 'Réunions', 'url' => '/reunions', 'right' => 'reunions'],
        ]],
        ['group' => 'Outils', 'items' => [
            ['key' => 'administration', 'label' => 'Administration', 'url' => '/administration', 'right' => 'administration'],
            ['key' => 'ged', 'label' => 'Documents', 'url' => '/documents', 'right' => 'ged'],
            ['key' => 'courriers', 'label' => 'Courriers', 'url' => '/courriers', 'right' => 'courriers'],
        ]],
    ],

    // Tabs of the merged project modules: the parts of the specifications each one gathers.
    'module_tabs' => [
        'preparation' => [
            ['label' => 'Maturité des projets', 'url' => '/projets/preparation'],
            ['label' => 'Mise en vigueur et conditions préalables', 'url' => '/projets/preparation/mise-en-vigueur'],
        ],
        'financement' => [
            ['label' => 'Circuit de la dépense', 'url' => '/projets/financement'],
        ],
        'exonerations' => [
            ['label' => 'Dossiers d’exonération', 'url' => '/exonerations'],
            ['label' => 'Contrepartie de l’État', 'url' => '/exonerations/contrepartie'],
        ],
        'marches' => [
            ['label' => 'Passation des marchés et ANO', 'url' => '/marches'],
            ['label' => 'Suivi de l’exécution', 'url' => '/projets/marches/execution'],
        ],
        'echeances' => [
            ['label' => 'Échéances et prorogations', 'url' => '/projets/echeances'],
            ['label' => 'Clôture et capitalisation', 'url' => '/projets/echeances/cloture'],
        ],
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
        // UGP members (coordinator, procurement, finance, M&E…), each linked to the projects of their unit; their function is on the user.
        'ugp' => ['name' => 'Équipe de projet (UGP)', 'two_factor' => false],
        'acteur_depense' => ['name' => 'Acteur de la dépense', 'two_factor' => false],
        // CDC v2 § 4.1 and § 6.7: 2FA is mandatory for administration and validation profiles. DGMP validates national ANO, the PTF its own (§ 4.3).
        'dgmp' => ['name' => 'Acteur des marchés publics (DGMP)', 'two_factor' => true],
        'ministere' => ['name' => 'Ministère technique / MPD', 'two_factor' => false],
        'ptf' => ['name' => 'Partenaire technique et financier', 'two_factor' => true],
        // DT-25 (owner request of 26/11/2026, not in CDC § 4.3, rights to validate, Q in 07-questions): design office, contractor or supervising engineer of a project.
        'prestataire' => ['name' => 'Prestataire technique', 'two_factor' => false],
    ],

    // CDC v2 § 4.3: external contributors, limited to their project, assigned projects, sector or donor.
    'external_roles' => ['ugp', 'acteur_depense', 'dgmp', 'ministere', 'ptf', 'prestataire'],

    // Matrix: CDC v2 § 4.4 (internal profiles, identical to v1 § 4.14). External profiles: rights read from the « Droits principaux » column of § 4.3.
    'matrix' => [
        // Owner decision of 26/11/2026 (DT-21): only the platform administrator opens the Administration module; the CDC gave DG and Directeur « L ».
        'admin' => ['administration' => 'CLMS', 'ged' => 'CLMS', 'courriers' => 'CLMS', 'projets' => 'CLMS', 'indicateurs' => 'CLMS', 'marches' => 'CLMS', 'exonerations' => 'CLMS', 'missions' => 'CLMS', 'reunions' => 'CLMS', 'cartographie' => 'CLMS', 'rapports' => 'CLMS', 'informatique' => 'CLMS'],
        'dg' => ['ged' => 'L', 'courriers' => 'LV', 'projets' => 'L', 'indicateurs' => 'L', 'marches' => 'L', 'exonerations' => 'L', 'missions' => 'LV', 'reunions' => 'L', 'cartographie' => 'L', 'rapports' => 'LV', 'informatique' => 'C'],
        // Owner decision of 26/11/2026 (DT-23): the DSEPPP creates projects and manages GED files (upload, edit, soft delete).
        'directeur' => ['ged' => 'CLMSV', 'courriers' => 'LV', 'projets' => 'CLMV', 'indicateurs' => 'L', 'marches' => 'L', 'exonerations' => 'L', 'missions' => 'LV', 'reunions' => 'LM', 'cartographie' => 'L', 'rapports' => 'LV', 'informatique' => 'C'],
        'sous_directeur' => ['ged' => 'CLMSV', 'courriers' => 'LMV', 'projets' => 'CLMV', 'indicateurs' => 'L', 'marches' => 'LV', 'exonerations' => 'LV', 'missions' => 'LV', 'reunions' => 'LM', 'cartographie' => 'L', 'rapports' => 'CLMV', 'informatique' => 'C'],
        'chef_projet' => ['ged' => 'CLM', 'courriers' => 'L', 'projets' => 'CLM', 'indicateurs' => 'L', 'marches' => 'CLM', 'exonerations' => 'CLM', 'missions' => 'CLM', 'reunions' => 'CLM', 'cartographie' => 'LM', 'rapports' => 'CLM', 'informatique' => 'C'],
        'suivi_evaluation' => ['ged' => 'CLM', 'courriers' => 'L', 'projets' => 'CLM', 'indicateurs' => 'CLM', 'marches' => 'L', 'exonerations' => 'L', 'missions' => 'CLM', 'reunions' => 'CLM', 'cartographie' => 'LM', 'rapports' => 'CLM', 'informatique' => 'C'],
        'superviseur' => ['ged' => 'CLM', 'courriers' => 'L', 'projets' => 'CLM', 'indicateurs' => 'L', 'marches' => 'L', 'exonerations' => 'L', 'missions' => 'L', 'reunions' => 'L', 'cartographie' => 'L', 'rapports' => 'CLM', 'informatique' => 'C'],
        'archiviste' => ['ged' => 'CLMS', 'courriers' => 'L', 'projets' => 'L', 'indicateurs' => 'L', 'marches' => 'L', 'exonerations' => 'L', 'missions' => 'L', 'reunions' => 'L', 'cartographie' => 'L', 'rapports' => 'L', 'informatique' => 'C'],
        'assistant' => ['ged' => 'CLM', 'courriers' => 'CLM', 'projets' => 'L', 'indicateurs' => 'L', 'missions' => 'CLM', 'reunions' => 'CLM', 'rapports' => 'L', 'informatique' => 'C'],
        // UGP: project sheet, PTBA and execution, documents, initiation of exemption files.
        // Courriers « CL »: owner decision of 24/11/2026, the UGP send their mail to the DGF through the platform (registered as incoming, see CorrespondenceController::store).
        'ugp' => ['ged' => 'CLM', 'courriers' => 'CL', 'projets' => 'CLM', 'exonerations' => 'CL'],
        // Expenditure actor: supporting documents; fills the expenditure circuit steps (checked by role in ExpenditureController).
        'acteur_depense' => ['ged' => 'L', 'projets' => 'L'],
        // DGMP: fills or validates procurement steps and national ANO.
        'dgmp' => ['projets' => 'L', 'marches' => 'LMV'],
        'ministere' => ['projets' => 'L'],
        // PTF: financed projects and reports; answers its ANO (checked in MarketController); follows recommendations.
        'ptf' => ['ged' => 'L', 'projets' => 'L', 'marches' => 'L', 'missions' => 'L', 'rapports' => 'L'],
        // Technical provider (DT-25), partner interface limited to its project: reads the project and its markets, files its deliverables, writes to the DGF.
        'prestataire' => ['ged' => 'CL', 'courriers' => 'CL', 'projets' => 'L', 'marches' => 'L'],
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
