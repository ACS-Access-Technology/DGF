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
