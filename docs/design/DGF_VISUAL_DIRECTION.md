# Direction visuelle DGF — écran d'entrée

Mise à jour : 13/11/2026. Skill appliquée : `dgf-visual-redesign` (`.claude/skills/dgf-design/SKILL.md`).
Le reste de l'application suit `docs/project/DESIGN_SYSTEM.md` (« Registre »).

## Problèmes de la version précédente

- Composition 50/50 : formulaire sur une demi-page blanche, illustration enfermée dans l'autre moitié.
- Arrière-plan faible : lignes réglées et petite carte de cycle de vie, sans rapport visible avec le financement.
- 14 profils de démonstration en liste, qui allongeaient la colonne et faisaient défiler la page.
- Pas de bouton pour afficher le mot de passe.

## Concept retenu

**Éditorial financier institutionnel.** Une seule toile plein écran : un modèle schématique de financement de projets publics, lu de gauche à droite.

Sources → Conventions → Projets → Décaissements → Résultats

| Étape | Représentation |
|---|---|
| Sources | Partenaires multilatéraux, bilatéraux, fonds spéciaux ; **contrepartie de l'État en vert** |
| Conventions | Prêts, dons, cofinancements, contrepartie ; pictogramme de document |
| Projets | Grands domaines (infrastructures, services sociaux, production, numérique) ; points = projets d'un programme |
| Décaissements | Barres trimestrielles prévu PTBA (pointillé) contre décaissé (plein), rythme cumulé |
| Résultats | Cadre logique, recommandations, exécution physique ; coche verte quand la cible est atteinte |

Les rubans (diagramme de Sankey) portent le flux. De fins traceurs animés figurent la circulation des fonds ; ils s'arrêtent si `prefers-reduced-motion` est actif.

## Intégrité

- Aucun montant, aucun nom réel de bailleur ni de projet. Libellés de catégories seulement.
- Hauteurs et épaisseurs décoratives, sans valeur. Le pied de page l'écrit : « Illustration : modèle de financement schématique, sans données réelles ».

## Composition

| Écran | Traitement |
|---|---|
| ≥ 1024 px | Toile plein écran (SVG `xMidYMid slice`, illustration ramenée dans une zone sûre x ≈ 190–1440 pour les écrans 16:10 et 4:3). Voile radial papier au centre : zone de lecture calme. Titre institutionnel et carte de connexion de 420 px sur l'axe central. Titre masqué si la hauteur est inférieure à 780 px. |
| < 1024 px | Le modèle entier en bandeau de bord à bord (16:9) qui se fond dans la page ; la carte le chevauche. Pas de recadrage arbitraire ni de deux colonnes. |

Couleurs : fond `#FFFCF8`, rubans orange à 16–42 % d'opacité, vert seulement pour la contrepartie et les résultats atteints. Halo papier derrière chaque libellé pour que les rubans ne coupent jamais le texte.

## Carte de connexion

Surface blanche, bordure `dgf-line`, rayon de 12 px, ombre chaude douce. Hiérarchie : titre serif, phrase d'accès, champs, bouton orange à texte encre (contraste AA), note de sécurité. Les profils de démonstration sont réunis dans un sélecteur groupé (DGF/DSEPPP, contributeurs externes), affiché seulement si `DGF_DEMO_LOGIN=true`.

Fonctions conservées : routes `login`, `login.enter` et `password.request`, CSRF par Inertia, erreurs serveur (`aria-invalid`, `aria-describedby`), état de chargement, focus automatique. Ajout : affichage du mot de passe (`aria-pressed`). « Se souvenir de moi » reste absent : le CDC § 6.7 impose la fermeture de session après 30 minutes d'inactivité.

## Fichiers

- `resources/js/components/dgf/financing-backdrop.tsx` : illustration SVG, sans image externe, identifiants de dégradés uniques par instance.
- `resources/js/pages/auth/login.tsx` : composition.
- `resources/css/app.css` : animations `dgf-tracer` et `dgf-rise`.

## Vérification (13/11/2026)

Playwright et Chromium sur 1440×900, 1366×768, 820×1180 et 390×844 : pas de débordement horizontal, aucune erreur de console. Parcours testés : focus initial, affichage du mot de passe, mauvais mot de passe (message et `aria-invalid`), connexion réelle vers `/dashboard`, entrée par profil de démonstration vers `/dashboard`.
