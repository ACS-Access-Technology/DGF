# Plateforme DGF — vue d'ensemble

## Mission

Preuve de concept de la plateforme numérique intégrée de suivi et d'évaluation des projets et programmes de l'État, pour la **Direction Générale des Financements (DGF)**. L'utilisateur opérationnel principal est la **DSEPPP**. Source fonctionnelle unique : *Cahier Des Charges fonctionnel -DGF v1.docx* (v1.0, 10/11/2026, à la racine du dépôt).

## Niveaux institutionnels

| Niveau | Rôle dans la plateforme | Profils |
|---|---|---|
| DGF (institutionnel) | Pilotage stratégique, validation des rapports institutionnels, arbitrages | Directeur Général |
| DSEPPP (opérationnel) | Suivi-évaluation du portefeuille, courriers, validations de premier niveau | Directeur, sous-directeurs, chargés de portefeuille, S&E, superviseur, archiviste, assistant |
| DSI / DSEPPP | Administration technique et paramétrage, **sans validation métier** | Administrateur général |
| Contributeurs externes | Saisie et consultation limitées à leur périmètre ; activation à décider au cadrage | UGP, acteurs de la dépense, DGMP, ministères / MPD, PTF |

## Périmètre en 15 modules

| Lot | Modules | État au 13/11/2026 |
|---|---|---|
| P1 | 01 Administration · 02 GED · 03 Courriers · 04 Projets · 05 Indicateurs | Opérationnels ; tableaux de bord refondus ; détail dans `REQUIREMENTS_TRACEABILITY.md` |
| P2 | 06 Marchés et ANO · 07 Exonérations et contrepartie · 08 Missions · 09 Réunions · 10 Cartographie | Planifiés (page de statut) |
| P3 | 11 Rapports · 12 Présences · 13 RH · 14 Logistique · 15 Support informatique | Planifiés |

## Démonstration

- `php artisan migrate --seed` crée 14 comptes fictifs et un portefeuille de 18 projets fictifs : 7 bailleurs inventés, 7 devises à taux datés de démonstration, 10 régions réelles.
- Connexion directe aux profils : `DGF_DEMO_LOGIN=true` dans `.env`, en local uniquement.
- Les 2FA des profils de validation affichent un code de démonstration si `APP_DEBUG=true`.
- Rien n'est un chiffre réel de la DGF. Chaque écran l'indique.

## Documents

| Document | Contenu |
|---|---|
| `REQUIREMENTS_TRACEABILITY.md` | 156 exigences, statut, tests |
| `ARCHITECTURE.md` | Pile, couches, modèle, sécurité, infrastructure |
| `ARCHITECTURE_DECISIONS.md` | Décisions numérotées et leurs motifs |
| `DESIGN_SYSTEM.md` | Identité « Registre » |
| `PREVIOUS_POC_REVIEW.md` | Enseignements de DGPSP, CI-ENERGIES et WRAP |
| `IMPLEMENTATION_ROADMAP.md` | Jalons |
| `CLAUDE_PROGRESS.md` | Point de reprise de session |
| `../analyse/` | Analyse initiale du CDC, dont les questions à arbitrer (`07`) |
