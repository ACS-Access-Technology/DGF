# Maquette statique DSEPPP

Maquette cliquable du suivi des projets, construite à partir des documents de l'atelier d'Assinie (26 au 28/10/2026). Elle sert à montrer au client un parcours simple, profil par profil, et à servir de référence d'écrans pour la plateforme.

HTML, CSS et JavaScript seuls. Aucun serveur applicatif, aucune base : l'état de la démonstration vit dans le `localStorage` du navigateur. Toutes les données sont inventées. Les intégrations (SIGOBE, SIGOMAP, Trésor, SMS) sont simulées et étiquetées comme telles.

Pour la gestion au quotidien (lancer, modifier, vérifier, garder les données cohérentes), lire `GUIDE.md`.

Ce dossier est indépendant de l'application Laravel : rien ici n'est chargé par elle, et le lint du dépôt l'ignore (dossier `docs`).

## Ouvrir la maquette

Un serveur HTTP est nécessaire (les pages ont une politique de sécurité de contenu et la carte charge ses fichiers par `fetch`) :

```bash
cd docs/maquette-statique/maquette
python3 -m http.server 8767 --bind 127.0.0.1
```

Puis ouvrir `http://127.0.0.1:8767/`. La page d'entrée renvoie vers le choix du profil.

## Parcours

1. `profils.html` : choix du profil. Les six profils sont rangés dans l'ordre du circuit d'un dossier.
2. Chaque profil arrive sur son écran d'accueil. Le menu de gauche liste ses écrans.
3. Le bouton « Changer », en haut de chaque écran, ramène au choix du profil.
4. Le bouton « Avancer d'un jour », en haut de chaque écran, fait avancer la date simulée : les relances et les escalades se déclenchent selon les règles réglées par l'administrateur.
5. L'écran « Démonstration » de l'administrateur remet la maquette à son état d'origine.

| Profil | Personne fictive | Ce qu'il fait | Page d'entrée | Écrans |
|---|---|---|---|---|
| Coordonnateur d'UGP | Ibrahim Touré | Déclare l'avancement du projet et transmet les dossiers de dépense | `ugp-accueil.html` | 9 |
| Chargé de suivi | Awa Koné | Suit ses 12 projets, relance et saisit sa hiérarchie en cas de blocage | `charge-accueil.html` | 12 |
| Contrôleur financier | Mamadou Sylla | Vise, diffère ou rejette les dossiers de dépense | `controleur-accueil.html` | 3 |
| Responsable DSEPPP | Mariam Diabaté | Traite les escalades et donne son avis sur les prorogations | `responsable-accueil.html` | 11 |
| Direction générale | Henri Kacou | Décide des escalades et des prorogations | `dg-accueil.html` | 8 |
| Administrateur | Clarisse Yobouet | Règle les relances, les circuits et les indicateurs | `admin-relances.html` | 8 |

Chaque page existe en thème clair et en thème sombre (`-sombre.html`). `systeme.html` montre tous les composants du style.

Cloisonnement : un chargé de suivi ne voit que les projets de son portefeuille, un coordonnateur d'UGP que son projet. Une adresse tapée à la main vers un projet ou un dossier hors périmètre affiche un refus.

## Organisation des fichiers

```
maquette-statique/
  README.md
  package.json            déclare le dossier en CommonJS pour les tests
  outils/
    assembler.py          fabrique les pages à partir des fragments
    recette.py            contrôle les fragments et les liens
    projets.py            extrait la liste des projets vers js/dgf-projets.js
    tests/moteur.test.js  tests du moteur de relances
  maquette/
    index.html            redirige vers profils.html
    profils.html          choix du profil (page produite)
    systeme.html          composants du style (écrite à la main)
    <profil>-<page>.html  pages produites, ne pas modifier
    vues/<profil>/        fragments : c'est ici qu'on modifie un écran
    gabarit/profils.json  profils, menus, ordre du choix des profils
    gabarit/ajouts/       feuilles de style par lot, réunies dans dgf-ajouts.css
    dgf.css               feuille de base du style
    dgf-sombre.css        thème sombre
    js/                   données, moteur, stockage, écrans dynamiques
    carte/                carte des projets (Leaflet 1.9.4 embarqué, limites geoBoundaries)
    icones/ images/ polices/
```

Scripts de `js/`, chargés dans cet ordre :

| Fichier | Rôle |
|---|---|
| `dgf-dates.js` | Dates au format `AAAA-MM-JJ`, jours ouvrés |
| `dgf-donnees.js` | Jeu d'origine : 12 dossiers de dépense, circuit, règles de relance |
| `dgf-projets.js` | Les 31 projets (fichier produit par `outils/projets.py`) |
| `dgf-moteur.js` | Relances, escalades, avance de la date simulée |
| `dgf-stockage.js` | Lecture et écriture de l'état, import validé champ par champ |
| `dgf-ecrans.js` | Écrans dynamiques, fiches projet et dossier, cloisonnement |

## Modifier un écran

1. Modifier le fragment dans `maquette/vues/<profil>/<page>.html`. Les pages `maquette/<profil>-<page>.html` sont réécrites à chaque assemblage.
2. Pour du style, ajouter une feuille dans `maquette/gabarit/ajouts/`. Ne pas modifier `dgf-ajouts.css`, qui est produit.
3. Depuis `docs/maquette-statique` :

```bash
python3 outils/projets.py      # seulement si la liste des projets a changé
python3 outils/assembler.py    # 51 écrans, 102 pages
python3 outils/recette.py      # 4 anomalies connues, voir plus bas
npm test                       # 8 tests du moteur
```

La recette signale 4 anomalies connues, sans effet à l'écran : les classes `l-decaisse` et `globe-relief` citées dans les fragments d'indicateurs et d'accueil du responsable. Toute autre anomalie est à corriger.

Règles tenues dans le code : affichage par `textContent` et `createElement`, jamais `innerHTML` avec des données ; aucun script ni style en ligne ; paramètres d'adresse (`?p=`, `?n=`, `?b=`, `?pf=`) validés par motif strict ; aucun `href="#"`. Une action qui n'a pas d'écran affiche un message et porte l'attribut `data-dgf-action`.

## Données de démonstration

- Date simulée d'origine : lundi 30 novembre 2026.
- 4 portefeuilles, 31 projets. Liste de référence : `vues/dg/projets.html`. Les 12 projets du chargé de suivi : `vues/charge/projets.html`.
- 12 dossiers de dépense dans `js/dgf-donnees.js`. Le scénario de relance et d'escalade repose sur les dossiers 2026-0398, 2026-0412, 2026-0421 et 2026-0428 : les tests les figent.
- Les écrans du contrôleur, l'accueil de la Direction générale et les écrans Relances, Circuits et Démonstration de l'administrateur sont calculés par le moteur. Les autres écrans sont statiques et alignés sur ces données.

## Points ouverts

- Le dépôt interdit les mots « démonstration » et « fictif » dans l'interface de la plateforme. La maquette les affiche en haut de chaque écran. À trancher avant toute reprise d'écran.
- Les dossiers 2026-0318, 2026-0349 et 2026-0364 sont cités sur les écrans de l'UGP et dans la fiche du projet « Eau potable des villes du Nord » sans exister dans le jeu de données.
- Les totaux par portefeuille (montants, taux de décaissement) ne se recoupent pas tous avec la somme des projets.
- Correspondance avec les rôles de la plateforme (`admin`, `dg`, `directeur`, `sous_directeur`, `chef_projet`, `suivi_evaluation`, `ugp`, `prestataire`) : seuls `admin`, `dg` et `ugp` ont un équivalent direct ici. Le reste est à établir, et le Contrôleur financier n'a pas de rôle en face.
