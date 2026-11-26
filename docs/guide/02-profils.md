# 02 — Profils

Les droits suivent la matrice du CDC v2 § 4.4 pour les profils internes et la colonne « Droits principaux » du § 4.3 pour les profils externes. Légende : **C** créer · **L** consulter · **M** modifier · **S** supprimer / désactiver · **V** valider. Les droits s'exercent toujours dans le **périmètre de données** du compte : un profil ne voit jamais un projet hors de son périmètre, ni dans les listes, ni dans les totaux, ni dans les exports, ni dans les alertes.

Masquer un bouton n'est jamais le seul contrôle : chaque action est revérifiée par le serveur.

## Profils internes (DGF / DSEPPP)

### Administrateur général (DSI / DSEPPP) — `admin@dgf.demo`

**Mission** : administration fonctionnelle et technique ; il n'intervient pas dans la validation des données métier.

**Ce qu'il fait dans le POC**
- Administration › Comptes : créer, modifier, suspendre, désactiver ; affecter un ou plusieurs rôles, chacun sur un périmètre ; importer des comptes par fichier CSV.
- Demandes d'accès : décider des demandes.
- Référentiels : bailleurs, types de financement, ministères, UGP, secteurs, zones, devises, types de documents et de courriers ; import et export CSV.
- Taux de change datés.
- Circuits et supervision : circuits de validation, dernières tâches planifiées, état des interfaces externes (toutes « non connectées »).
- Annonce : message affiché à tous les utilisateurs.
- Alertes : paramétrer les règles (délai d'anticipation, seuil, canal).
- Export de l'état des habilitations (revue semestrielle) et du journal d'audit.
- Support informatique : traiter les tickets (il est le technicien du POC).

**Parcours type** : Administration › Vue d'ensemble → vérifier les comptes sous 2FA et les demandes d'accès → ajuster une règle d'alerte → contrôler l'état des interfaces.

### Directeur Général (DGF) — `dg@dgf.demo`

**Mission** : pilotage stratégique du portefeuille de l'État.

**Ce qu'il fait** : tableau de bord stratégique (enveloppe, décaissé, reste à décaisser, exécution physique, alertes ouvertes, « À surveiller ») ; indicateurs et onglet « Réussite du projet » ; cartographie ; validation des courriers qui lui sont soumis, des ordres de mission et des rapports institutionnels. Il consulte tous les autres modules.

**Parcours type** : Tableau de bord → « À surveiller » → forage vers la fiche du projet en difficulté → Rapports › valider le rapport annuel soumis.

### Directeur (DSEPPP) — `directeur@dgf.demo`

**Mission** : pilotage opérationnel du suivi-évaluation.

**Ce qu'il fait** : valide les fiches projets, les documents, les courriers sortants (second visa), les ordres de mission, les rapports consolidés ; modifie les réunions ; suit les recommandations des PTF et des audits.

**Parcours type** : Courriers › Notes internes et départ à viser → Missions › valider un ordre de mission → Réunions › suivre les décisions d'un comité.

### Sous-directeur / Chef de service — `sous.directeur@dgf.demo`

**Mission** : coordination d'une sous-direction et de son portefeuille.

**Ce qu'il fait** : imputer et répartir les courriers (premier visa), valider les données saisies par son équipe (fiche projet, marchés, exonérations), créer et soumettre des rapports, suivre les alertes de son périmètre.

**Parcours type** : Alertes → filtrer « Gravité haute » → ouvrir l'ANO en retard → relancer ou transcrire la réponse reçue.

### Chef de projet / Chargé de portefeuille — `chef.projet@dgf.demo`

**Mission** : suivi d'un ensemble de projets.

**Ce qu'il fait** : créer et mettre à jour les fiches projets, conventions, avenants, décaissements, PTBA, conditions préalables, risques ; saisir le plan de passation, faire avancer les marchés, demander les ANO, suivre l'exécution et les blocages ; ouvrir les dossiers d'exonération et saisir la contrepartie ; renseigner le circuit de la dépense ; organiser missions et réunions ; produire des rapports.

**Parcours type** : Projets › Portefeuille → fiche projet → Financement › enregistrer un décaissement → Marchés › ajouter un marché au plan de passation → Exonérations › ouvrir un dossier.

### Chargé de suivi-évaluation — `suivi@dgf.demo`

**Mission** : qualité des données et des indicateurs.

**Ce qu'il fait** : administre le référentiel d'indicateurs (C/L/M), analyse les indicateurs et leurs tendances, prépare les rapports périodiques, organise les réunions de suivi et consigne les décisions, gère les feuilles de présence.

**Parcours type** : Indicateurs › Opérationnel → repérer un indicateur sous son seuil → Rapports › générer le rapport trimestriel → saisir l'analyse → soumettre.

### Superviseur du portefeuille — `superviseur@dgf.demo`

**Mission** : vision consolidée multi-projets, multi-bailleurs (cellule de synthèse).

**Ce qu'il fait** : consulte tout le portefeuille, suit les risques de suspension, les prorogations et les projets en difficulté, prépare le rapport annuel de suivi.

### Gestionnaire documentaire / Archiviste — `archiviste@dgf.demo`

**Mission** : organisation, conservation et archivage des documents.

**Ce qu'il fait** : GED complète (C/L/M/S) : plan de classement, versions, passage en archive, restauration d'un document supprimé logiquement.

### Assistant administratif — `assistant@dgf.demo`

**Mission** : support administratif de la direction.

**Ce qu'il fait** : enregistre les courriers entrants (numéro chronologique, accusé de réception), prépare les courriers sortants, planifie les réunions et envoie les convocations, gère les présences.

## Profils externes (contributeurs)

Leur activation relève du cadrage (CDC v2 annexe C, point 2). Ils sont actifs dans le POC pour la démonstration.

| Profil | Compte | Droits dans le POC (CDC v2 § 4.3) |
|---|---|---|
| Coordonnateur de projet (UGP) | ugp@dgf.demo | Fiche projet, PTBA et exécution de **son** projet ; dépôt de documents ; **initiation des dossiers d'exonération** ; **envoi de ses courriers à la DGF** (registre d'arrivée, accusé de réception) |
| Acteur de la dépense | depense@dgf.demo | Consultation du projet et des pièces ; **renseignement des étapes du circuit de la dépense** |
| Acteur des marchés publics (DGMP) | dgmp@dgf.demo | Consultation du projet ; **renseignement des étapes de passation** ; **réponse aux ANO nationaux (DGMP)** ; ne peut pas émettre de demande d'ANO ni répondre pour un PTF |
| Ministère technique / MPD | ministere@dgf.demo | Consultation des projets de son secteur |
| Partenaire technique et financier | ptf@dgf.demo | Consultation des projets qu'il finance, de leurs marchés, missions et **rapports validés** ; **réponse à ses ANO (PTF)** ; suivi des recommandations |

Restrictions appliquées aux profils externes :
- les missions internes sans projet et les rapports portant sur tout le portefeuille ne leur sont pas visibles ;
- le PTF ne voit que les rapports validés, jamais les brouillons en cours d'analyse (hypothèse Q24, à confirmer).

Non livré pour les profils externes : la validation de la maturité des études par le ministère (PRJ-10, exigence « S ») et le dépôt des aide-mémoires par le PTF.

## Double authentification

Obligatoire (CDC v2 § 4.1, § 6.7) pour l'administrateur et pour tout profil qui valide : DG, Directeur, Sous-directeur, DGMP, PTF. Optionnelle pour les autres. Au premier accès, le compte configure son application TOTP ; à chaque connexion par identifiants, le code est demandé.
