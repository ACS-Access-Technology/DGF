# Journal de décisions techniques

Ces décisions ne modifient pas le périmètre fonctionnel du CDC. Elles rendent le POC exécutable sur le poste de développement.

| ID | Décision | Motif |
|---|---|---|
| DT-01 | Présentation React, Inertia, TypeScript, Tailwind à la place de Blade et Alpine.js | Choix de projet explicite. Le backend reste Laravel. |
| DT-02 | SQLite local, fichiers dans `storage`, files `database` | Aucune base préexistante. PostgreSQL, PostGIS, Redis, MinIO, ClamAV, Tesseract et Gotenberg ne sont pas introduits tant qu'un environnement d'hébergement ne les fournit pas. |
| DT-03 | RBAC interne avec périmètre, sans Spatie | ADM-02 lie chaque rôle à un périmètre. Un paquet de rôles globaux ne porte pas cette règle. |
| DT-04 | Logo extrait de l'image 1 du CDC | Logo fourni dans le document source. Aucun logo inventé. |
| DT-05 | Nom affiché : Direction Générale des Financements | Couverture, logo, annexe A. |
| DT-06 | Indicateurs 6 et 10 affichés « méthode à arbitrer » et non calculés | Le CDC le demande lui-même. |
| DT-07 | Étapes de dépense de démonstration étiquetées fictives | Les 12 étapes ne sont pas nommées. |
| DT-08 | Antivirus de dépôt étiqueté « contrôle simulé — démonstration » | GED-09 sans ClamAV. Le fichier n'est pas présenté comme analysé par un antivirus réel. |
| DT-09 | OCR non branché | GED-13 et COU-02 dépendent de Tesseract. |
| DT-10 | Signature électronique agréée non branchée | COU-10 est souhaitable et exige un prestataire de certification. Le circuit interne de visa reste réel. |
| DT-11 | LDAP, SIGOBE, SIGOMAP, dette et SYGEPP non connectés | Statut « à confirmer » ou reprise ultérieure. Aucun connecteur n'est affiché comme vivant. |
| DT-12 | Modules 6 à 15 : page Planifié, sans formulaire métier | Éviter un module décoratif présenté comme opérationnel. |
| DT-13 | Graphe de statuts projet proposé dans `03-workflows.md` | Le CDC ne donne que la liste des statuts et le verrou de clôture. |
| DT-14 | Réouverture par les rôles V du module | Le CDC dit « profil habilité » sans le nommer. |
| DT-15 | Export CSV natif ; PDF par vue imprimable | Pas de Gotenberg ni de bibliothèque ajoutée pour un export. |
| DT-16 | 2FA obligatoire pour admin et tout rôle possédant un droit V | Section 6.7. |
| DT-17 | Modules 13 (Ressources humaines) et 14 (Logistique) retirés de la plateforme | Décision du maître d'ouvrage du 24/11/2026. Routes, écrans, droits et données de démonstration supprimés ; les tables restent en base, aucune commande destructive. |
| DT-18 | Les UGP accèdent au module Courriers (droits C et L) pour centraliser l'envoi de leurs courriers à la DGF | Décision du maître d'ouvrage du 24/11/2026. Le courrier d'une UGP entre au registre d'arrivée de la DGF (numéro, accusé de réception, imputation par la DSEPPP), rattaché à l'un de ses projets ; l'UGP ne voit que les courriers de ses projets et les siens. |
| DT-19 | Module 12 (Présences) fusionné dans Réunions : plus d'entrée de menu ni de droit `presences` | Décision du maître d'ouvrage du 25/11/2026 (périmètre limité à la DSEPPP). Les présences sont les feuilles d'émargement des instances : QR, saisie, validation et export passent dans la fiche de réunion (`/reunions/{id}/presences`, droits du module Réunions). QR : `/reunions/emargement/{jeton}`. Tables conservées. |
| DT-20 | Refonte allégée : la plateforme se limite au cœur du suivi DSEPPP (Tableau de bord, Projets, Indicateurs, Cartographie, Alertes, Administration) | Décision du maître d'ouvrage du 25/11/2026. Modules 2 (GED, sauf dépôt et téléchargement depuis la fiche projet), 3 (Courriers), 6 (Marchés et ANO), 7 (Exonérations et contrepartie), 8 (Missions), 9 (Réunions et présences), 11 (Rapports), 15 (Informatique), le circuit de la dépense (PRJ-21), la recherche globale et les indicateurs de réussite (§ 2.4) retirés : routes, contrôleurs, écrans et tests supprimés, tables et données conservées. Matrice des droits § 4.4 inchangée dans `config/dgf.php` ; seul `modules` liste les entrées offertes. Portefeuille ramené à 5 projets (un par secteur, `DemoScopeSeeder`, suppression logique). Fond de page blanc. IND-06 et IND-10 ne sont plus affichés (méthode non fixée, Q10 et Q11). |
| DT-21 | Le module Administration n'est ouvert qu'à l'administrateur de la plateforme | Décision du maître d'ouvrage du 26/11/2026 : le droit « L » du DG et du Directeur sur l'administration (matrice § 4.4) est retiré ; contrôle serveur et menu. |
| DT-22 | Refonte sur les spécifications DSEPPP (`docs/specifications/`) ; DT-20 est remplacée | Décision du maître d'ouvrage du 26/11/2026 : les modules retirés le 25/11 reviennent selon les spécifications « Partie Projets » et « Exécution et pilotage ». Les modules liés aux projets sont rangés sous « Projets » en cinq modules à onglets ; aucun numéro de module affiché ; moteur d'alertes A01 à A18 avec règle de gravité par dépassement ; paramètres [P] dans la table `parameters`. Restent hors menu : rapports, RH, logistique, support informatique (absents des spécifications). |
| DT-23 | La DSEPPP (Directeur, sous-direction) crée les projets et gère les fichiers de la GED | Décision du maître d'ouvrage du 26/11/2026 : droits `projets` CLMV et `ged` CLMSV pour le Directeur et la sous-direction (la matrice § 4.4 leur donnait L/V seulement). La suppression d'un document reste logique (restaurable) ; un fichier ne s'écrase pas, il reçoit une nouvelle version. |
| DT-24 | « Exonérations et contrepartie de l’État » devient un module du groupe Projets, qui passe à six modules ; « Financement et dépense » devient « Circuit de la dépense » | Demande du 26/11/2026, d’après la note conceptuelle DGF/DSEPPP (capture du module et tableau des modules § III.2) ; déroge à la limite de cinq modules de DT-22. Les spécifications 02 § 2.1 admettent deux entrées ou deux onglets. Onglets : Dossiers d’exonération (`/exonerations`) et Contrepartie de l’État (`/exonerations/contrepartie`, l’ancienne adresse redirige). Droits inchangés. |
