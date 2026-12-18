# Design system DGF — « Registre »

Source du code : `resources/css/app.css` (jetons), `resources/js/components/dgf/registre.tsx` (composants), `resources/js/lib/dgf.ts` (formats, cycle de vie).
Le CDC (§ 6.9) renvoie à une charte DGF non fournie hors logo (Q15). Ce système en tient lieu pour le POC.

> **30/11/2026 — visuel de la maquette statique.** Décision du maître d'ouvrage : l'application prend le visuel de `docs/maquette-statique` et garde le contenu de la plateforme. Police Plus Jakarta Sans partout (titres compris, `public/fonts`, licence OFL) ; fond `#ECEEEC` ; cartes blanches à 5 px (`.dgf-panel`) ; boutons à 5 px ; pastilles d'icône en relief vert ou orange (`.dgf-ico`, `.dgf-ico-orange`) ; entrée de menu et onglet actifs en relief vert (`dgf-selected`) ; titres de section en gras précédés d'un carré vert ; bandeau de page orange à vague verte, filigrane du globe, actions dans le bandeau à droite ; tuiles d'indicateur blanches à quadrillage discret. La page de connexion garde son style (classe `.dgf-entry`) et son diaporama. Les sections ci-dessous qui parlent de serif, de fond blanc ou de rayon de 15 px sont remplacées par ce paragraphe.

## Principes

1. Blanc dominant, orange identifiable, vert complémentaire et rare.
2. Le contenu porte la hiérarchie : titres serif, filets, chiffres alignés. Pas de décor.
3. Toute couleur qui porte un sens est doublée d'un texte ou d'une icône.
4. Le même composant pour la même idée sur tous les écrans.

## Couleurs

| Jeton (Tailwind `*-dgf-…`) | Valeur | Usage |
|---|---|---|
| `orange` | `#F47F00` | Fond du bouton principal, item actif, repère de section, barres de données |
| `orange-deep` | `#DC7000` | Survol du bouton principal, série « décaissé » |
| `orange-ink` | `#A85300` | **Texte** orange (liens, libellés actifs) : 4,85:1 sur `orange-soft` |
| `orange-soft` | `#FFF1E3` | Élément sélectionné, pastilles actives |
| `orange-wash` | `#FFF8F0` | Survol de ligne |
| `orange-light` | `#F9B66B` | Série « engagé non décaissé » |
| `paper` | `#FFFCF8` | Fond de page |
| white | `#FFFFFF` | Panneaux, tableaux, formulaires |
| `green` | `#009A44` | Marques d'état conforme ou clôturé (pastille, filet) |
| `green-ink` | `#00783A` | **Texte** vert : 5,6:1 |
| `green-soft` | `#EAF6EF` | Fond d'état conforme |
| `ink` | `#202733` | Texte principal (14,7:1) |
| `muted` | `#687386` | Texte secondaire (4,7:1) |
| `line` / `rule` | `#E8EAF0` / `#F1ECE4` | Bordures / filets internes |
| `stone` | `#D9D4CC` | Reste à décaisser, éléments inactifs |
| `danger` / `warn` | `#B42318` / `#8A6A00` | Suspension, retard / prorogation, démonstration |

Règles vérifiées par calcul (WCAG 2.1) :
- Texte blanc sur `#F47F00` = 2,66:1, **refusé**. Le bouton principal porte un texte `ink` (5,63:1).
- L'orange et le vert purs ne sont jamais du texte sur blanc (2,66 et 3,68:1).

## Typographie

| Rôle | Police | Réglage |
|---|---|---|
| Titre de page (`.dgf-title`) | Source Serif 4 Variable | 26 px, 600 |
| Chiffres de la ligne de registre | Source Serif 4 | 27 px, 600, tabulaires |
| Interface, tableaux | Public Sans Variable | 13 à 15 px |
| Libellé de section (`.dgf-eyebrow`) | Public Sans | 11 px, capitales espacées, carré orange |
| Codes (projet, courrier) | monospace système | 11 à 12 px |

Polices auto-hébergées via `@fontsource-variable` : aucun CDN (souveraineté, CSP, 1 Mbps).

## Composants

| Composant | Rôle | Remplace |
|---|---|---|
| `PageHead` | Libellé, titre serif, métadonnée, actions | En-têtes ad hoc |
| `Section` | Panneau blanc à filet, titre en libellé de section | Cartes arrondies à ombre |
| `LedgerStrip` | Ligne de registre : 3 à 5 chiffres clés séparés par des filets, cliquables | Grosses cartes KPI |
| `LifecycleThread` | Fil des 8 statuts ; mode portefeuille (comptes, liens filtrés) ou mode projet (position) | Listes de statuts |
| `ExecutionBar` | Partie d'un tout : décaissé, engagé non décaissé, reste ; une teinte, écarts de 2 px, légende textuelle | Barres simples |
| `RankedBars` | Classement à série unique, valeurs étiquetées directement | Camemberts |
| `MonthlyColumns` | Série temporelle mensuelle, info-bulle au survol, dernier mois accentué | Courbes multi-séries |
| `StatusPill` | Statut projet : point de couleur et libellé | Badges colorés seuls |
| `Empty`, `DemoNotice`, `Tag` | États vides, mention de démonstration, étiquettes | — |

## Visualisation de données

Méthode du skill `dataviz` appliquée, palette passée au validateur :
- Orange et vert **échouent** en séries adjacentes pour la protanopie (ΔE 4,9). Ils ne sont donc jamais deux séries d'un même graphique. Le vert reste un état.
- L'exécution financière est une **progression d'une seule teinte** (orange foncé, orange clair, pierre), avec une légende textuelle et des montants.
- Un seul axe par graphique. Pas de double échelle.
- Toute barre porte sa valeur en texte. Le survol donne le montant complet en FCFA.

## Mise en page

- Barre latérale blanche de 16 rem, repliable en icônes ; modules groupés par lot (P1, P2, P3) et numérotés comme le CDC. L'item actif porte une réglette orange de 3 px et un fond `orange-soft`. Les modules planifiés sont grisés et marqués « Planifié ».
- En-tête collant : fil d'Ariane, marqueur d'environnement en pointillé orange (`DEV`, `PRÉPROD`, rien en production), recherche, compteurs d'alertes et de notifications.
- Contenu limité à 1 400 px, gouttière de 16 px sur mobile. Les tableaux défilent dans leur panneau, jamais la page.
- Impression : barre latérale et en-tête masqués (export PDF des tableaux de bord, TDB-08).

## Formats (CDC § 3.4, § 6.9)

- Dates `JJ/MM/AAAA` (`date()`), sans conversion de fuseau.
- Montants `12 450 000 FCFA` (`money()`), forme courte `12,4 Md` / `845,0 M` pour les chiffres de synthèse (`moneyShort()`).
- La contre-valeur FCFA est toujours nommée comme telle. La devise d'origine est affichée sur les conventions.

## À faire

- Migrer les écrans hérités (projets, documents, courriers, administration, alertes) vers ces composants. Ils restent pour l'instant sur l'ancien style, à travers des alias de jetons conservés.
- Jauges et carte (TDB-06) : à concevoir avec le module 10.
- Audit d'accessibilité complet au clavier et au lecteur d'écran.

## Gravité des alertes et filtres (30/11/2026)

- **Gravité** (`components/dgf/attention.tsx` › `LEVEL`) : la couleur suit la gravité sur toute la carte, pas seulement sur un liseré. Critique : badge rouge plein `#B42318` texte blanc (6,6:1), carte teintée `#FDECEA` ; haute : badge orange `#E98735` texte `#273142` (5,6:1), carte `#FFF1E5` ; moyenne : badge ambre `#F2C94C` texte `#273142` (8,6:1), carte `#FDF6DC` ; information : neutre, carte blanche. Libellé et icône toujours présents. Le centre d'alertes filtre par des tuiles de gravité teintées avec le nombre en grand.
- **Filtres** : toujours `FilterChip` (`components/dgf/form.tsx`) : au repos, pastille blanche bordée `#D9D4CC` qui se réchauffe au survol (bordure orange, fond `#FFF6ED`) ; active, orange plein avec une coche ; compteur intégré. Les onglets (`Tabs`, `ModuleTabs`) inactifs ont un fond `#F7F6F3` et un contour visible. Curseur « main » rétabli sur tous les boutons, onglets et listes déroulantes (Tailwind 4 l'avait retiré).
