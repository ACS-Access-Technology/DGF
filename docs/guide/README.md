# Guide du POC — Plateforme de suivi des projets et programmes de l'État (DGF / DSEPPP)

Version du guide : 23/11/2026. Référence fonctionnelle : *Cahier des charges fonctionnel et technique — DGF / DSEPPP*, version 2.0 du 16/11/2026 (ci-après « CDC v2 »).

Ce guide s'adresse aux personnes qui découvrent ou présentent le POC : agents de la DSEPPP, encadrement de la DGF, référents métiers, contributeurs externes (UGP, DGMP, PTF, ministères). Il décrit ce que le POC fait réellement aujourd'hui, profil par profil et module par module.

| Document | Contenu |
|---|---|
| [01 — Démarrer](01-demarrer.md) | Accès, comptes de démonstration, navigation, conventions d'affichage |
| [02 — Profils](02-profils.md) | Les 14 profils : mission, périmètre, droits, parcours type |
| [03 — Modules](03-modules.md) | Les 15 modules, les alertes et le circuit de la dépense : écrans, actions, règles |
| [04 — Problèmes de la DGF et réponses du POC](04-problemes-dgf.md) | Chaque difficulté relevée à Assinie, ce que la plateforme y répond et ce qui reste à faire |

## Ce qu'est le POC, et ce qu'il n'est pas

- Un **prototype fonctionnel** : les 15 modules du CDC sont navigables et leurs règles de gestion principales sont appliquées côté serveur et couvertes par des tests automatisés.
- Les **données sont fictives** : projets, montants, bailleurs, personnes. Aucune donnée réelle de la DGF n'y figure.
- **Aucune interface externe n'est connectée** : SIGOBE, SIGOMAP, système de gestion de la dette, portails des PTF, annuaire LDAP / AD, signature électronique qualifiée, OCR et antivirus ne sont pas branchés. L'écran Administration › Vue d'ensemble l'indique pour chaque interface.
- Les **points que le CDC laisse ouverts** (annexe C) ne sont pas inventés : ils sont signalés à l'écran comme provisoires ou « non mesurable » et listés dans `docs/analyse/07-questions-a-arbitrer.md`.

## Ce qui change avec le CDC v2

Le CDC v2 reprend à l'identique les 156 exigences numérotées et la matrice des droits du v1. Il ajoute le cadre du projet. Le POC a été adapté sur les points suivants :

| Apport du CDC v2 | Adaptation du POC |
|---|---|
| § 4.1 et § 6.7 : double authentification obligatoire pour les profils d'administration **et de validation** | La DGMP et le PTF, qui valident des ANO, sont désormais soumis au 2FA |
| § 4.3 : droits principaux des profils externes | L'UGP initie les dossiers d'exonération ; la DGMP renseigne les étapes de passation et répond aux ANO nationaux ; le PTF consulte les marchés, missions et rapports validés de ses projets et répond à ses ANO ; l'acteur de la dépense renseigne le circuit de la dépense |
| § 2.4 : indicateurs de réussite du projet | Onglet Indicateurs › « Réussite du projet » : 8 indicateurs, mesurés ou déclarés non mesurables |
| § 3.2 : processus critiques (ANO, exonérations, contrepartie, circuit de la dépense) | Saisie du plan de passation, ouverture des dossiers d'exonération, saisie de la contrepartie, écran du circuit de la dépense, alertes automatiques sur ces processus |
| § 6.5 : tableau des interfaces envisagées | Administration › Vue d'ensemble affiche chaque interface avec ses données, son mode et son statut CDC |
| Annexe C : 10 points en suspens | Reportés dans le registre des questions, avec l'hypothèse appliquée par le POC |
| § 6.3 : socle technique (Laravel 13, Blade/Alpine, PostgreSQL 17, Valkey) | Écart documenté dans `docs/project/ARCHITECTURE_DECISIONS.md` ; aucune migration sans décision |
