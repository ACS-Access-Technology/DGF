# Guide de prise en main, pour Emmanuel

Ce guide dit comment gérer la maquette statique au quotidien : la lancer, la modifier, la vérifier, et s'en servir comme référence pour la plateforme. Le `README.md` voisin décrit ce qu'elle contient.

## Ce que c'est, et ce que ce n'est pas

- C'est une maquette cliquable faite pour le client : six profils, 51 écrans, un scénario de relance et d'escalade qui avance jour par jour.
- Ce n'est pas du code de la plateforme. Rien ici n'est chargé par Laravel, Inertia ou Vite. Le lint du dépôt ignore le dossier, les tests PHPUnit et le build ne le voient pas.
- Elle ne remplace pas `docs/specifications/` ni le cahier des charges : quand un écran de la maquette contredit ces sources, c'est une question à poser, pas une règle à appliquer.

## La lancer

```bash
cd docs/maquette-statique/maquette
python3 -m http.server 8767 --bind 127.0.0.1
```

Ouvrir `http://127.0.0.1:8767/`. Ne pas ouvrir les fichiers en double-clic : les scripts et la carte ne se chargent que par HTTP.

L'état de la démonstration (date simulée, visas donnés, relances envoyées) est gardé dans le `localStorage` du navigateur, sous la clé `dgf-poc-etat`, pour l'adresse et le port utilisés. Pour repartir de zéro : profil Administrateur, écran « Démonstration », bouton « Réinitialiser la démonstration ».

## Faire une démonstration

1. Entrer par le choix du profil. Les profils sont dans l'ordre du circuit d'un dossier.
2. Contrôleur financier : viser, différer ou rejeter un dossier. La décision se retrouve dans « Dossiers traités ».
3. Cliquer « Avancer d'un jour », en haut de l'écran : les dossiers non visés reçoivent une relance, puis une escalade, selon les règles en cours.
4. Direction générale : l'accueil liste les escalades et les prorogations à décider.
5. Administrateur : « Relances » change les jours de relance et d'escalade, « Circuits » les délais par étape. Les écrans calculés suivent aussitôt.
6. Remettre à l'origine avant la démonstration suivante.

## Modifier

Règle unique : on modifie les sources, puis on assemble. Les pages `maquette/<profil>-<page>.html`, `profils.html` et `dgf-ajouts.css` sont réécrites à chaque assemblage ; une correction faite dedans est perdue.

| Je veux | Je modifie | Puis |
|---|---|---|
| Changer le contenu d'un écran | `maquette/vues/<profil>/<page>.html` | assembler |
| Ajouter un écran | un nouveau fragment dans `maquette/vues/<profil>/`, et une entrée dans le menu du profil (`maquette/gabarit/profils.json`) | assembler |
| Changer un menu, une pastille, l'ordre ou le texte des profils | `maquette/gabarit/profils.json` | assembler |
| Ajouter du style | une feuille dans `maquette/gabarit/ajouts/` | assembler |
| Ajouter ou corriger un projet | le tableau de `vues/dg/projets.html` (et les cartes de `vues/charge/projets.html` s'il est dans le portefeuille Afrique) | `projets.py`, puis assembler |
| Ajouter ou corriger un dossier de dépense | `maquette/js/dgf-donnees.js` | tests |
| Changer une règle de relance par défaut | `maquette/js/dgf-donnees.js` (bloc `regles`) | tests |

Un fragment commence par un commentaire d'en-tête, puis contient un seul `<main>` :

```html
<!--
titre: Dossiers traités
-->
<main class="contenu">
  ...
</main>
```

Une entrée de menu dans `profils.json` :

```json
{ "page": "traites", "libelle": "Dossiers traités", "icone": "circle-check" }
```

`page` est le nom du fragment sans extension, `icone` le nom d'un fichier de `maquette/icones/`. Le champ facultatif `compte` affiche une pastille.

Formes de liens à respecter dans les fragments :

- fiche d'un projet : `<profil>-fiche-projet.html?p=N` (N de 1 à 31) ;
- fiche d'un dossier : `<profil>-fiche-dossier.html?n=2026-NNNN` ;
- liste filtrée : `<profil>-projets.html?b=CODE` (bailleur) ou `?pf=Portefeuille` ;
- action sans écran : `<a role="button" tabindex="0" data-dgf-action="Message affiché">`, sans `href`.

Jamais de `href="#"`, de script ou de style en ligne : la recette les refuse et la politique de sécurité des pages les bloque.

## Vérifier avant de commiter

Depuis `docs/maquette-statique` :

```bash
python3 outils/projets.py      # seulement si la liste des projets a changé
python3 outils/assembler.py    # attendu : 51 écrans assemblés, 102 pages écrites
python3 outils/recette.py      # attendu : 4 anomalies, toujours les mêmes
npm test                       # attendu : 8 tests verts
```

Les 4 anomalies attendues de la recette : classe `l-decaisse` (indicateurs du chargé et du responsable) et classe `globe-relief` (accueil et indicateurs du responsable). Une cinquième ligne signale un vrai défaut : lien cassé, ancre sans cible, icône absente, classe inconnue.

Commiter les sources et les pages assemblées ensemble, pour que la maquette s'ouvre sans rien lancer après un `git pull`.

## Garder les données cohérentes

Le client clique partout : un chiffre affiché sur un écran doit se retrouver sur l'écran d'arrivée.

- Référence des projets : le tableau de `vues/dg/projets.html` (31 projets). Un projet cité ailleurs doit y figurer, avec le même nom.
- Référence des dossiers : `js/dgf-donnees.js` (12 dossiers). Le champ `projet` reprend le nom exact d'un projet.
- Écrans calculés par le moteur : ceux du contrôleur, l'accueil de la Direction générale, et les écrans Relances, Circuits et Démonstration de l'administrateur. Leurs chiffres sont justes par construction. Les autres écrans sont du texte : après un changement de données, il faut les relire.
- Cloisonnement : sur les écrans du chargé de suivi, seulement ses 12 projets (n° 1, 2, 3, 7, 9, 14, 16, 20, 22, 26, 30, 31) ; sur ceux de l'UGP, seulement le projet n° 2.
- Les dossiers 2026-0398, 2026-0412, 2026-0421 et 2026-0428 portent le scénario et sont figés par les tests. Les changer demande d'adapter `outils/tests/moteur.test.js`.
- Un état déjà enregistré dans un navigateur ne reprend pas un changement de `dgf-donnees.js` : remettre la démonstration à l'origine après une modification du jeu.

## S'en servir pour la plateforme

- Les écrans montrent une intention de parcours et de simplicité, profil par profil. Ils ne sont pas un composant à copier : la plateforme garde son identité « Registre » et ses composants `resources/js/components/dgf/`.
- `maquette/systeme.html` montre les composants de la maquette, pour comparer avec `docs/project/DESIGN_SYSTEM.md`.
- Le moteur de relance (`maquette/js/dgf-moteur.js`) et ses tests décrivent le comportement attendu en jours ouvrés. C'est une description lisible de la règle, à confronter au cahier des charges avant de la porter dans `app/Services`.
- Les mots « Démonstration, données fictives » affichés par la maquette ne doivent pas être repris dans la plateforme (règle du dépôt).

## Points à trancher

Ils sont listés à la fin du `README.md`. Les deux qui touchent la plateforme : la correspondance entre les six profils de la maquette et les rôles de `config/dgf.php`, et la place du Contrôleur financier, qui n'a pas de rôle en face.
