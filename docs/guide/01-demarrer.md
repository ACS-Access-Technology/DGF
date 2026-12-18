# 01 — Démarrer

## Lancer le POC sur un poste

```bash
composer run dev        # serveur Laravel, file d'attente, journaux et Vite
```

Ouvrir ensuite http://127.0.0.1:8010. Sans Vite : `npm run build` puis `php artisan serve`.

Page blanche : un fichier `public/hot` pointe vers un serveur Vite arrêté. Le supprimer, ou relancer `composer run dev`.

## Se connecter

La page de connexion propose deux onglets :

- **Identifiants** : adresse et mot de passe. Les profils soumis à la double authentification saisissent ensuite le code à 6 chiffres de leur application TOTP.
- **Accès rapide** : un clic sur une carte de profil ouvre la session de démonstration correspondante, sans mot de passe ni code. Cet onglet n'existe que lorsque `DGF_DEMO_LOGIN=true`, ce qui est réservé au poste local. Il n'est jamais activé en préproduction ni en production.

## Comptes de démonstration

| Profil | Compte | Périmètre de données | 2FA |
|---|---|---|---|
| Administrateur général (DSI / DSEPPP) | admin@dgf.demo | Global | Oui |
| Directeur Général (DGF) | dg@dgf.demo | Global | Oui |
| Directeur (DSEPPP) | directeur@dgf.demo | Global | Oui |
| Sous-directeur / Chef de service | sous.directeur@dgf.demo | Projets de sa sous-direction | Oui |
| Chef de projet / Chargé de portefeuille | chef.projet@dgf.demo | Projets de son portefeuille | Non |
| Chargé de suivi-évaluation | suivi@dgf.demo | Projets suivis | Non |
| Superviseur du portefeuille | superviseur@dgf.demo | Global | Non |
| Gestionnaire documentaire / Archiviste | archiviste@dgf.demo | Global | Non |
| Assistant administratif | assistant@dgf.demo | Global | Non |
| Coordonnateur de projet (UGP) | ugp@dgf.demo | Son projet | Non |
| Acteur de la dépense | depense@dgf.demo | Projet assigné | Non |
| Acteur des marchés publics (DGMP) | dgmp@dgf.demo | Projet assigné | Oui |
| Ministère technique / MPD | ministere@dgf.demo | Projets du secteur | Non |
| Partenaire technique et financier | ptf@dgf.demo | Projets financés par le PTF | Oui |

Les noms des comptes sont fictifs. Un même utilisateur peut cumuler plusieurs profils, chacun sur son périmètre (CDC v2 § 4.2).

## Se repérer

- **Barre latérale** : les modules sont regroupés par lot (P1 socle et cœur métier, P2 processus critiques, P3 fonctions support). Seuls les modules autorisés au profil apparaissent. Le module Projets s'ouvre sur trois sous-menus : Portefeuille, Suivi et alertes, Circuit de la dépense.
- **En-tête** : marqueur d'environnement (`DEV`, `PRÉPROD`, absent en production), recherche globale, alertes, notifications, mode clair / sombre.
- **Tableau de bord** : adapté au profil (Direction générale, Direction, sous-direction, chargé de portefeuille, suivi-évaluation, cellule de synthèse, contributeur externe).
- **Carte « Besoin d'aide ? »** : ouvre un ticket d'assistance (module 15), quel que soit le profil.

## Conventions d'affichage

- Dates au format JJ/MM/AAAA ; montants avec séparateur de milliers et devise.
- Les montants en devise (EUR, USD, UC, DTS, JPY…) sont conservés en devise d'origine avec le taux daté appliqué ; les totaux sont consolidés en FCFA.
- Les états sont toujours écrits en toutes lettres, jamais signalés par la seule couleur. Le vert est réservé aux états positifs, le rouge aux retards et aux situations critiques.
- Toute action irréversible (validation, rejet, réponse à un ANO, suppression) demande une confirmation.
- Chaque action sensible est inscrite au journal d'audit (Administration › journal).
