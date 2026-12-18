<?php

return [
    'institution' => 'Direction Générale des Financements',
    'structure' => 'Direction du Suivi et de l’Évaluation des Performances et des Projets et Programmes',
    'demo_password' => env('DEMO_PASSWORD', 'Demo-DGF-2026!'),
    'demo_login' => (bool) env('DGF_DEMO_LOGIN', false),
    // Test environment only: shows the current 2FA code of fictitious accounts on the challenge screen without APP_DEBUG.
    'demo_2fa_hint' => (bool) env('DGF_DEMO_2FA_HINT', false),

    'statuses' => [
        'en_maturation' => 'En maturation',
        'en_preparation' => 'En préparation',
        'en_negociation' => 'En évaluation et négociation',
        'en_approbation' => 'En approbation',
        'signe' => 'Signé',
        'en_vigueur' => 'En vigueur',
        'en_execution' => 'En exécution',
        'suspendu' => 'Suspendu',
        'proroge' => 'Prorogé',
        'en_cloture' => 'En clôture',
        'cloture' => 'Clôturé',
    ],

    // Transition graph proposed to the DSEPPP (Q7). The four pre-signature steps follow the owner's note « Cycle de vie
    // d'un projet DGF » (30/11/2026); the specification lists the other statuses and only the closure lock.
    'transitions' => [
        'en_maturation' => ['en_preparation'],
        'en_preparation' => ['en_negociation'],
        'en_negociation' => ['en_approbation'],
        'en_approbation' => ['signe'],
        'signe' => ['en_vigueur'],
        'en_vigueur' => ['en_execution'],
        'en_execution' => ['suspendu', 'proroge', 'en_cloture'],
        'suspendu' => ['en_execution'],
        'proroge' => ['en_execution', 'en_cloture'],
        'en_cloture' => ['cloture'],
        'cloture' => [],
    ],

    // The seven steps of a development project (owner's note « Cycle de vie d'un projet DGF », 30/11/2026): objective,
    // main activities and, only where the note names them, the actors. Read by ProjectRules::phases for the project timeline.
    'phases' => [
        ['key' => 'maturation', 'label' => 'Maturation', 'objective' => 'Identifier le besoin et définir l’idée du projet',
            'activities' => 'Études préliminaires, identification des problèmes, analyse des besoins, inscription au portefeuille des projets',
            'steps' => [['Études préliminaires', 'ministere'], ['Identification des problèmes', 'ministere'], ['Analyse des besoins', 'ministere'], ['Inscription au portefeuille des projets', 'dseppp']],
            'actors' => ['Ministère sectoriel : identifie le besoin et porte le projet', 'DSEPPP : accompagne la maturation']],
        ['key' => 'preparation', 'label' => 'Préparation', 'objective' => 'Concevoir le projet',
            'activities' => 'Études de faisabilité, études techniques, économiques, financières, environnementales et sociales ; élaboration du document de projet',
            'steps' => [['Études de faisabilité', 'ministere'], ['Études techniques', 'ministere'], ['Études économiques et financières', 'ministere'], ['Études environnementales et sociales', 'ministere'], ['Élaboration du document de projet', 'ministere']],
            'actors' => []],
        ['key' => 'evaluation', 'label' => 'Évaluation et négociation', 'objective' => 'Vérifier la viabilité du projet et mobiliser le financement',
            'activities' => 'Missions d’évaluation du bailleur, échanges techniques, négociation des conditions de financement',
            'steps' => [['Missions d’évaluation du bailleur', 'bailleur'], ['Négociation des conditions de financement', 'dgf']],
            'actors' => ['Bailleur : évalue le projet']],
        ['key' => 'signature', 'label' => 'Approbation et signature', 'objective' => 'Rendre le financement effectif',
            'activities' => 'Approbation par les instances nationales et le bailleur, signature de l’accord de financement, ratification si nécessaire',
            'steps' => [['Approbation par les instances nationales', 'instances'], ['Approbation par le bailleur', 'bailleur'], ['Signature de l’accord de financement', 'dgf'], ['Ratification (si nécessaire)', 'instances']],
            'actors' => ['Instances nationales et bailleur : approuvent', 'Bailleur : finance']],
        ['key' => 'mise_en_vigueur', 'label' => 'Mise en vigueur', 'objective' => 'Réunir les conditions pour démarrer le projet',
            'activities' => 'Création de l’UGP, ouverture des comptes, recrutement du personnel clé, satisfaction des conditions préalables au premier décaissement',
            'steps' => [['Création de l’UGP', 'ministere'], ['Ouverture des comptes', 'ugp'], ['Recrutement du personnel clé', 'ugp'], ['Satisfaction des conditions préalables au premier décaissement', 'ugp']],
            'actors' => []],
        ['key' => 'execution', 'label' => 'Exécution et suivi', 'objective' => 'Réaliser les activités prévues',
            'activities' => 'Passation des marchés, demandes d’ANO, signature des contrats, décaissements, exécution des travaux, suivi-évaluation, audits et missions de supervision',
            'steps' => [['Passation des marchés', 'ugp'], ['Demandes d’ANO', 'ugp'], ['Signature des contrats', 'ugp'], ['Tirages et décaissements', 'dgf'], ['Exécution des travaux', 'ugp'], ['Suivi-évaluation', 'ugp'], ['Audits et missions de supervision', 'bailleur']],
            'actors' => ['UGP : exécute le projet au quotidien', 'Bailleur : délivre les ANO et supervise', 'DGF : tirages et décaissements', 'DSEPPP : suivi du portefeuille et coordination']],
        ['key' => 'cloture', 'label' => 'Clôture et évaluation finale', 'objective' => 'Achever le projet et mesurer les résultats',
            'activities' => 'Réception définitive des activités, clôture financière, rapport d’achèvement, évaluation des impacts et archivage',
            'steps' => [['Réception définitive des activités', 'ugp'], ['Clôture financière', 'dgf'], ['Rapport d’achèvement', 'ugp'], ['Évaluation des impacts', 'dseppp'], ['Archivage', 'dseppp']],
            'actors' => []],
    ],

    // Actors a step can be assigned to (owner's note of 30/11/2026). `role` and `scope` find the accounts that are notified, act on
    // the activity and receive its reminders; without a role (national bodies) the DSEPPP officer relays and records the proof.
    // Actors of the activities the note leaves blank: hypothesis Q39 (07-questions-a-arbitrer).
    'step_actors' => [
        'ministere' => ['label' => 'Ministère sectoriel', 'role' => 'ministere', 'scope' => 'ministry'],
        'bailleur' => ['label' => 'Bailleur', 'role' => 'ptf', 'scope' => 'donor'],
        'ugp' => ['label' => 'UGP', 'role' => 'ugp', 'scope' => 'project'],
        'instances' => ['label' => 'Instances nationales', 'role' => null, 'scope' => null],
        'dseppp' => ['label' => 'DSEPPP', 'role' => null, 'scope' => null],
        'dgf' => ['label' => 'DGF', 'role' => 'dg', 'scope' => 'global'],
        'autre' => ['label' => 'Autre acteur', 'role' => null, 'scope' => null],
    ],

    // Menu. Owner decisions of 28/11/2026: Pilotage, two folding management sections, then the GED. The project
    // management screens (preparation, expenditure, exemptions, deadlines) are tabs of « Projets » (module_tabs.projets).
    // Other modules stay reachable from the pages that use them, never as menu entries.
    // `key` names the section (icon), `right` is the matrix module checked for an entry, `match` the URL prefixes that make it active.
    'menu' => [
        ['group' => 'Pilotage', 'key' => 'pilotage', 'collapsible' => false, 'items' => [
            ['key' => 'dashboard', 'label' => 'Tableau de bord', 'url' => '/dashboard', 'right' => 'projets'],
            ['key' => 'alertes', 'label' => 'Alertes', 'url' => '/alertes', 'right' => 'projets'],
        ]],
        ['group' => 'Gestion des projets', 'key' => 'gestion_projets', 'collapsible' => true, 'items' => [
            ['key' => 'cartographie', 'label' => 'Cartographie', 'url' => '/cartographie', 'right' => 'cartographie'],
            // the portfolio, the project record and the management screens in its tabs (/projets/preparation…, /exonerations).
            // `as` renames an entry for a role; `own_project` opens the single project of a UGP (mock-up « Mon projet »).
            ['key' => 'projets', 'label' => 'Projets', 'url' => '/projets', 'right' => 'projets', 'match' => ['/projets', '/exonerations'],
                'as' => ['ugp' => 'Mon projet', 'ministere' => 'Projets du secteur', 'acteur_depense' => 'Dossiers à viser'],
                'to' => ['acteur_depense' => '/projets/financement'], 'own_project' => ['ugp']],
            ['key' => 'timeline', 'label' => 'Timeline', 'url' => '/projets/timeline', 'right' => 'projets'],
            ['key' => 'indicateurs', 'label' => 'Indicateurs', 'url' => '/indicateurs', 'right' => 'indicateurs'],
            ['key' => 'marches', 'label' => 'Passation des marchés et ANO', 'url' => '/marches', 'right' => 'marches', 'match' => ['/marches', '/projets/marches']],
        ]],
        ['group' => 'Gestion des partenaires', 'key' => 'gestion_partenaires', 'collapsible' => true, 'items' => [
            ['key' => 'partenaires', 'label' => 'Partenaires', 'url' => '/partenaires', 'right' => 'projets', 'match' => ['/partenaires', '/recommandations'], 'hide' => ['ugp', 'ministere', 'acteur_depense', 'ptf']],
            ['key' => 'reporting', 'label' => 'Reporting', 'url' => '/reporting', 'right' => 'projets', 'hide' => ['acteur_depense', 'ptf']],
            ['key' => 'evaluation', 'label' => 'Évaluation des cadres', 'url' => '/reporting/evaluation', 'right' => 'projets', 'hide' => ['ugp', 'ministere', 'acteur_depense', 'ptf', 'dgmp', 'prestataire']],
        ]],
        ['group' => 'Documentation', 'key' => 'documentation', 'collapsible' => false, 'items' => [
            ['key' => 'ged', 'label' => 'GED', 'url' => '/documents', 'right' => 'ged'],
        ]],
    ],

    // Tabs of the merged project modules: the parts of the specifications each one gathers.
    'module_tabs' => [
        // « Projets »: the portfolio and every project management screen, one click away (owner request of 28/11/2026)
        'projets' => [
            ['label' => 'Portefeuille', 'url' => '/projets'],
            ['label' => 'Timeline', 'url' => '/projets/timeline'],
            ['label' => 'Suivi des étapes', 'url' => '/projets/etapes'],
            ['label' => 'Préparation et démarrage', 'url' => '/projets/preparation'],
            ['label' => 'Circuit de la dépense', 'url' => '/projets/financement'],
            ['label' => 'Exonérations et contrepartie', 'url' => '/exonerations'],
            ['label' => 'Échéances et clôture', 'url' => '/projets/echeances'],
        ],
        'partenaires' => [
            ['label' => 'Acteurs', 'url' => '/partenaires'],
            ['label' => 'Bailleurs', 'url' => '/partenaires/bailleurs'],
            ['label' => 'Recommandations', 'url' => '/recommandations'],
        ],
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
        // DT-28: the platform administrator is a technical supervisor (users, rights, referentials, parameters, audit, jobs), no business module.
        'admin' => ['name' => 'Administrateur', 'two_factor' => true],
        'dg' => ['name' => 'Direction générale', 'two_factor' => true],
        'directeur' => ['name' => 'Directeur DSEPPP', 'two_factor' => true],
        // Owner request of 01/12/2026: Directeur DSEPPP profile of the static mock-up (Mariam Diabaté), global scope, all zones.
        'directeur_dseppp' => ['name' => 'Directeur DSEPPP', 'two_factor' => true],
        'sous_directeur' => ['name' => 'Sous-directeur / Chef de service', 'two_factor' => true],
        'chef_projet' => ['name' => 'Chargé de suivi', 'two_factor' => false],
        'suivi_evaluation' => ['name' => 'Chargé de suivi-évaluation', 'two_factor' => false],
        'superviseur' => ['name' => 'Superviseur du portefeuille', 'two_factor' => false],
        'archiviste' => ['name' => 'Gestionnaire documentaire / Archiviste', 'two_factor' => false],
        'assistant' => ['name' => 'Assistant administratif', 'two_factor' => false],
        // UGP members (coordinator, procurement, finance, M&E…), each linked to the projects of their unit; their function is on the user.
        'ugp' => ['name' => 'Coordonnateur d’UGP', 'two_factor' => false],
        'acteur_depense' => ['name' => 'Contrôleur financier', 'two_factor' => false],
        // CDC v2 § 4.1 and § 6.7: 2FA is mandatory for administration and validation profiles. DGMP validates national ANO, the PTF its own (§ 4.3).
        'dgmp' => ['name' => 'Acteur des marchés publics (DGMP)', 'two_factor' => true],
        'ministere' => ['name' => 'Ministère technique / MPD', 'two_factor' => false],
        'ptf' => ['name' => 'Partenaire technique et financier', 'two_factor' => true],
        // DT-25 (owner request of 26/11/2026, not in CDC § 4.3, rights to validate, Q in 07-questions): design office, contractor or supervising engineer of a project.
        'prestataire' => ['name' => 'Prestataire technique', 'two_factor' => false],
    ],

    // PROJECT_BASELINE § 6: cross-cutting administrations of the partners directory, code => [name, role in the platform's records].
    'administrations' => [
        'DGMP' => ['Direction générale des marchés publics', 'Contrôle la passation ; répond aux ANO nationaux.'],
        'PGDP' => ['Paierie générale de la dette publique', 'Tient les comptes spéciaux des projets ; intervient dans le circuit de paiement.'],
        'DGI' => ['Direction générale des impôts', 'Vise les dossiers d’exonération fiscale.'],
        'DGD' => ['Direction générale des douanes', 'Vise les dossiers d’exonération douanière.'],
        'MEFB' => ['Ministère chargé de l’Économie et des Finances', 'Vise les dossiers d’exonération ; intervient dans l’entrée en vigueur des accords.'],
    ],

    // PROJECT_BASELINE § 5 C: the administrations that visa the single shared exemption file, in circuit order.
    // Provisional list, to be confirmed by the DGF (baseline § 12).
    'exemption_administrations' => ['MEFB', 'DGI', 'DGD', 'PGDP', 'DGF'],
    // Pieces required to transmit a new exemption file, and its default maximum processing delay (days). Provisional.
    'exemption_pieces' => ['Demande signée du coordonnateur', 'Copie de l’accord de financement', 'Marché approuvé', 'Liste quantitative des biens', 'Factures pro forma'],
    'exemption_max_days' => 30,

    // PROJECT_BASELINE § 5 B: the six conditions precedent to the first disbursement, created on each signed agreement:
    // [title, responsible, date the delay runs from, days]. Example wording, to be confirmed (baseline § 12).
    'conditions' => [
        1 => ['Entrée en vigueur de l’accord : ratification, avis juridique, décret le cas échéant', 'Ministère technique / MEFB', 'signed_on', 90],
        2 => ['Unité de gestion en place, coordonnateur recruté, équipe opérationnelle', 'Ministère technique', 'signed_on', 60],
        3 => ['Comptes du projet ouverts, dont le compte spécial (PGDP), attestation d’ouverture', 'UGP / PGDP', 'effective_on', 30],
        4 => ['Manuel de procédures administratives, financières et comptables adopté', 'UGP', 'effective_on', 60],
        5 => ['Commissions de structuration ou d’arrangement payées (le cas échéant)', 'DGF', null, null],
        6 => ['Dossier de demande de décaissement conforme au bailleur (formulaires, lettre, plan de décaissement)', 'UGP', 'effective_on', 60],
    ],

    // PROJECT_BASELINE § 2: the four contexts of the login selector and the roles each one gathers. The context only picks which
    // of the account's own assignments apply; it never grants a right (Access::assignments).
    'contexts' => [
        'dseppp' => ['label' => 'DSEPPP / DGF', 'roles' => ['dg', 'directeur', 'directeur_dseppp', 'sous_directeur', 'chef_projet', 'suivi_evaluation', 'superviseur', 'archiviste', 'assistant', 'acteur_depense']],
        'ugp' => ['label' => 'UGP', 'roles' => ['ugp']],
        'ptf' => ['label' => 'PTF / Bailleur', 'roles' => ['ptf']],
        'ministere' => ['label' => 'Ministère technique', 'roles' => ['ministere']],
    ],

    // CDC v2 § 4.3: external contributors, limited to their project, assigned projects, sector or donor.
    'external_roles' => ['ugp', 'acteur_depense', 'dgmp', 'ministere', 'ptf', 'prestataire'],

    // Matrix: CDC v2 § 4.4 (internal profiles, identical to v1 § 4.14). External profiles: rights read from the « Droits principaux » column of § 4.3.
    'matrix' => [
        // Owner decision of 26/11/2026 (DT-21): only the platform administrator opens the Administration module; the CDC gave DG and Directeur « L ».
        'admin' => ['administration' => 'CLMS', 'informatique' => 'CLMS'],
        // DT-28: the DG may create a project and assign its project manager (« C » added to the CDC « L »).
        'dg' => ['ged' => 'L', 'courriers' => 'LV', 'projets' => 'CL', 'indicateurs' => 'L', 'marches' => 'L', 'exonerations' => 'L', 'missions' => 'LV', 'reunions' => 'L', 'cartographie' => 'L', 'rapports' => 'LV', 'informatique' => 'C'],
        // Owner decision of 26/11/2026 (DT-23): the DSEPPP creates projects and manages GED files (upload, edit, soft delete).
        'directeur' => ['ged' => 'CLMSV', 'courriers' => 'LV', 'projets' => 'CLMV', 'indicateurs' => 'L', 'marches' => 'L', 'exonerations' => 'L', 'missions' => 'LV', 'reunions' => 'LM', 'cartographie' => 'L', 'rapports' => 'LV', 'informatique' => 'C'],
        // Owner request of 01/12/2026: Directeur DSEPPP profile, same rights as « Responsable DSEPPP », global scope, all administrative zones.
        'directeur_dseppp' => ['ged' => 'CLMSV', 'courriers' => 'LV', 'projets' => 'CLMV', 'indicateurs' => 'L', 'marches' => 'L', 'exonerations' => 'L', 'missions' => 'LV', 'reunions' => 'LM', 'cartographie' => 'L', 'rapports' => 'LV', 'informatique' => 'C'],
        'sous_directeur' => ['ged' => 'CLMSV', 'courriers' => 'LMV', 'projets' => 'CLMV', 'indicateurs' => 'L', 'marches' => 'LV', 'exonerations' => 'LV', 'missions' => 'LV', 'reunions' => 'LM', 'cartographie' => 'L', 'rapports' => 'CLMV', 'informatique' => 'C'],
        'chef_projet' => ['ged' => 'CLM', 'courriers' => 'L', 'projets' => 'CLM', 'indicateurs' => 'L', 'marches' => 'CLM', 'exonerations' => 'CLM', 'missions' => 'CLM', 'reunions' => 'CLM', 'cartographie' => 'LM', 'rapports' => 'CLM', 'informatique' => 'C'],
        'suivi_evaluation' => ['ged' => 'CLM', 'courriers' => 'L', 'projets' => 'CLM', 'indicateurs' => 'CLM', 'marches' => 'L', 'exonerations' => 'L', 'missions' => 'CLM', 'reunions' => 'CLM', 'cartographie' => 'LM', 'rapports' => 'CLM', 'informatique' => 'C'],
        'superviseur' => ['ged' => 'CLM', 'courriers' => 'L', 'projets' => 'CLM', 'indicateurs' => 'L', 'marches' => 'L', 'exonerations' => 'L', 'missions' => 'L', 'reunions' => 'L', 'cartographie' => 'L', 'rapports' => 'CLM', 'informatique' => 'C'],
        'archiviste' => ['ged' => 'CLMS', 'courriers' => 'L', 'projets' => 'L', 'indicateurs' => 'L', 'marches' => 'L', 'exonerations' => 'L', 'missions' => 'L', 'reunions' => 'L', 'cartographie' => 'L', 'rapports' => 'L', 'informatique' => 'C'],
        'assistant' => ['ged' => 'CLM', 'courriers' => 'CLM', 'projets' => 'L', 'indicateurs' => 'L', 'missions' => 'CLM', 'reunions' => 'CLM', 'rapports' => 'L', 'informatique' => 'C'],
        // UGP: project sheet, PTBA and execution, documents, initiation of exemption files.
        // Courriers « CL »: owner decision of 24/11/2026, the UGP send their mail to the DGF through the platform (registered as incoming, see CorrespondenceController::store).
        // Cartographie « L » for UGP, ministry and PTF: owner request of 28/11/2026 (map of their own scope, under « Projets »).
        'ugp' => ['ged' => 'CLM', 'courriers' => 'CL', 'projets' => 'CLM', 'marches' => 'L', 'exonerations' => 'CL', 'cartographie' => 'L'],
        // Expenditure actor: supporting documents; fills the expenditure circuit steps (checked by role in ExpenditureController).
        'acteur_depense' => ['ged' => 'L', 'projets' => 'L'],
        // DGMP: fills or validates procurement steps and national ANO.
        'dgmp' => ['projets' => 'L', 'marches' => 'LMV'],
        'ministere' => ['projets' => 'L', 'cartographie' => 'L'],
        // PTF: financed projects and reports; answers its ANO (checked in MarketController); follows recommendations.
        'ptf' => ['ged' => 'L', 'projets' => 'L', 'marches' => 'L', 'missions' => 'L', 'rapports' => 'L', 'cartographie' => 'L'],
        // Technical provider (DT-25), partner interface limited to its project: reads the project and its markets, files its deliverables, writes to the DGF.
        'prestataire' => ['ged' => 'CL', 'courriers' => 'CL', 'projets' => 'L', 'marches' => 'L'],
    ],

    'global_roles' => ['admin', 'dg', 'directeur', 'directeur_dseppp', 'superviseur', 'archiviste', 'assistant'],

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

    // Évaluation des cadres: the list and the scale live here so an administrator can extend them without a code change in the form.
    'cadre_scale' => [
        'insuffisant' => 'Insuffisant',
        'ameliorer' => 'À améliorer',
        'satisfaisant' => 'Satisfaisant',
        'tres_satisfaisant' => 'Très satisfaisant',
    ],
    'cadre_criteria' => [
        'delais' => 'Respect des délais d’exécution',
        'physique' => 'Avancement physique',
        'financier' => 'Exécution financière et décaissements',
        'reporting' => 'Qualité et complétude du reporting',
        'ponctualite' => 'Ponctualité des rapports',
        'passation' => 'Planification et passation des marchés',
        'ano' => 'Gestion des ANO',
        'pieces' => 'Qualité des pièces justificatives',
        'risques' => 'Gestion des risques et des difficultés',
        'procedures' => 'Respect des procédures et du financement',
        'coordination' => 'Coordination avec la DGF et les parties prenantes',
        'recommandations' => 'Suite donnée aux recommandations',
        'pilotage' => 'Qualité du pilotage et du suivi',
        'resolution' => 'Identification et résolution des problèmes',
    ],
    // Map portfolios (owner request of 01/12/2026): a donor's continent, not an administrative zone of Côte d'Ivoire.
    // Headquarters used as the hypothesis; see docs/analyse/07-questions-a-arbitrer.md.
    'donor_continents' => [
        'BID' => 'Asie',
        'BAD' => 'Afrique',
        'BM' => 'Amériques',
        'AFD' => 'Europe',
        'BOAD' => 'Afrique',
        'BAD-FICT' => 'Afrique',
        'FIDS-FICT' => 'Europe',
        'AFC-FICT' => 'Europe',
        'BCI-FICT' => 'Amériques',
        'FSR-FICT' => 'Afrique',
        'FND' => 'Afrique',
    ],

    'declaration_types' => [
        'avancement' => 'Avancement physique',
        'financiere' => 'Situation financière',
        'marche' => 'Passation et ANO',
        'difficulte' => 'Difficulté de mise en œuvre',
        'cloture' => 'Clôture',
    ],
];
