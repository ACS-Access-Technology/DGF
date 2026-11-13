# Profils et habilitations

Source : CDC sections 4.3 à 4.14. Légende : C créer, L consulter, M modifier, S supprimer ou désactiver, V valider, — aucun accès.

Le contrôle est appliqué dans les policies Laravel. Le menu masque les modules interdits, mais ce masquage n'est pas le contrôle.

## Profils internes

| Code | Profil | 2FA |
|---|---|---|
| admin | Administrateur général (DSI / DSEPPP) | Obligatoire |
| dg | Directeur Général (DGF) | Obligatoire, car droits V |
| directeur | Directeur (DSEPPP) | Obligatoire |
| sous_directeur | Sous-directeur / Chef de service | Obligatoire |
| chef_projet | Chef de projet / Chargé de portefeuille | Non |
| suivi_evaluation | Chargé de suivi-évaluation | Non |
| superviseur | Superviseur du portefeuille | Non |
| archiviste | Gestionnaire documentaire / Archiviste | Non |
| assistant | Assistant administratif | Non |

L'administrateur n'a pas le droit de valider un enregistrement métier, même s'il administre les circuits.

## Profils externes (démonstration, activation institutionnelle non tranchée)

| Code | Périmètre |
|---|---|
| ugp | Son projet uniquement |
| acteur_depense | Projets assignés |
| dgmp | Projets assignés |
| ministere | Projets du secteur autorisé |
| ptf | Projets financés par le partenaire |

## Matrice § 4.14

Module 15 : C signifie créer un ticket. Le traitement est réservé aux techniciens. Le module reste Planifié.

| Module | Admin | DG | Dir. | S-Dir. | Chef proj. | S&E | Superv. | Archiv. | Assist. |
|---|---|---|---|---|---|---|---|---|---|
| 1 Administration | C L M S | L | L | — | — | — | — | — | — |
| 2 GED | C L M S | L | L V | L V | C L M | C L M | C L M | C L M S | C L M |
| 3 Courriers | C L M S | L V | L V | L M V | L | L | L | L | C L M |
| 4 Projets | C L M S | L | L V | L M V | C L M | C L M | C L M | L | L |
| 5 Indicateurs | C L M S | L | L | L | L | C L M | L | L | L |
| 6 Marchés | C L M S | L | L | L V | C L M | L | L | L | — |
| 7 Exonérations | C L M S | L | L | L V | C L M | L | L | L | — |
| 8 Missions | C L M S | L V | L V | L V | C L M | C L M | L | L | C L M |
| 9 Réunions | C L M S | L | L M | L M | C L M | C L M | L | L | C L M |
| 10 Cartographie | C L M S | L | L | L | L M | L M | L | L | — |
| 11 Rapports | C L M S | L V | L V | C L M V | C L M | C L M | C L M | L | L |
| 12 Présences | C L M S | L | L | L | L | C L M | L | L | C L M |
| 13 RH | C L M S | L | L V | L V | — | — | — | — | C L M |
| 14 Logistique | C L M S | L | L V | L V | C | C | C | C | C L M |
| 15 Informatique | C L M S | C | C | C | C | C | C | C | C |

## Portée des données

Une affectation de rôle porte un périmètre : global, projet, bailleur, ministère ou secteur. Un utilisateur DSEPPP sans périmètre global ne voit que les projets qui lui sont affectés. Le Directeur Général, le Directeur et le superviseur de démonstration ont une vue consolidée. Une UGP ne voit que son projet. Un PTF ne voit que les projets de son bailleur. Un ministère ne voit que son secteur.
