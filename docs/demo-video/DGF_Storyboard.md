# Storyboard — vidéo de présentation de la plateforme DGF

MP4 H.264 High + AAC 48 kHz stéréo · 1920 × 1080 · 16:9 · 30 images/s · **90,00 s** (2 700 images) · environ 12 Mbit/s.

Le montage est décrit dans `source/timeline.js` (plans, caméra, curseur, titres, sous-titres). Toutes les images d'application sont des **captures réelles de la plateforme** (Chrome, 1920 × 1080, double résolution pour les zooms). Seul le marqueur de développement « DEV » de l'en-tête est masqué. Le badge « Données fictives de démonstration » reste visible pendant toutes les séquences d'application.

| Temps | Scène | Image | Mouvement | Titre à l'écran |
|---|---|---|---|---|
| 00:00–00:07 | 1 — Introduction | Vue aérienne du Plateau d'Abidjan sous un voile chaud ; contour de la Côte d'Ivoire tracé progressivement, liaisons vers des points de projets (illustratifs) ; logo DGF | Lent travelling avant sur la photo | « Le financement public, au cœur du développement. » |
| 00:07–00:11,4 | 2 — Vision consolidée | Tableau de bord Direction générale : enveloppe, décaissé, reste à décaisser, exécution physique, alertes ouvertes | Plan d'ensemble puis zoom sur les indicateurs | « Une vision consolidée. » |
| 00:11,4–00:15,4 | 2 | Tableau de bord, échéances et projets en difficulté | Défilement vers les échéances | « Des projets sous contrôle. » |
| 00:15,4–00:19 | 2 | Tableau de bord, « À surveiller » déplié | Zoom, le curseur désigne les alertes | « Les priorités immédiatement identifiées. » |
| 00:19–00:23,6 | 3 — Projets et financements | Portefeuille, répertoire des projets | Défilement, clic sur DEMO-PRJ-01 | « Projets et programmes. » |
| 00:23,6–00:27,8 | 3 | Fiche DEMO-PRJ-01 : exécution physique et financière, date limite, actions en attente, cycle de vie | Zoom, clic sur l'onglet Financement | « Conventions de financement. » |
| 00:27,8–00:31,4 | 3 | Onglet Financement : deux conventions (bailleur fictif en UC, contrepartie de l'État en XOF) | Cadrage serré | |
| 00:31,4–00:34 | 3 | Onglet Exécution et suivi : PTBA et activités | Cadrage serré | « Exécution physique et financière. » |
| 00:34–00:39,6 | 4 — Performance | Indicateurs, vue financière : jauges, prévu PTBA / réalisé, courbe cumulée | Zoom des jauges vers les graphiques ; clic sur Opérationnel | « Des indicateurs fiables. » |
| 00:39,6–00:43,6 | 4 | Indicateurs, vue opérationnelle : carte de chaleur par projet | Défilement | « Une performance mesurable. » |
| 00:43,6–00:47 | 4 | Forage bailleur → conventions → projet | Zoom | « De la vision globale au détail. » |
| 00:47–00:51,8 | 5 — Dématérialisation | Registres du courrier : volumes, charge par structure, délais, liste | Défilement | « Courriers dématérialisés. » |
| 00:51,8–00:55,8 | 5 | Fiche d'un courrier : identification, imputations, références | Zoom | « Circuits de validation. » |
| 00:55,8–00:59 | 5 | GED : plan de classement, versions, empreintes d'intégrité | Défilement | « Traçabilité administrative. » |
| 00:59–01:02,8 | 6 — Alertes | Centre d'alertes : gravités, alerte critique « date limite de décaissement dépassée » | Zoom, clic sur « Traitée » | « Anticiper les risques. » |
| 01:02,8–01:06,4 | 6 | Fenêtre « Marquer l'alerte comme traitée » : gravité, projet, échéance, responsable | Zoom sur la fenêtre | « Identifier les retards. » |
| 01:06,4–01:10 | 6 | Fiche du projet concerné (DEMO-PRJ-10) : actions en attente | Zoom | « Agir au bon moment. » |
| 01:10–01:13,6 | 7 — Écosystème | Cartographie par région | Zoom | « Une plateforme intégrée. » |
| 01:13,6–01:16,9 | 7 | Marchés et ANO : avancement des procédures, goulots, ANO chronométrés | Défilement | « Des processus interconnectés. » |
| 01:16,9–01:20 | 7 | Rapports générés et validés | Zoom | « Une meilleure coordination. » |
| 01:20–01:30 | 8 — Proposition de valeur | Le Plateau de nuit depuis le pont ADO, voile sombre et lueur orange ; trois phrases ; logo, titre et sous-titre ; fondu au noir | Lent travelling | « Une vision consolidée. / Un suivi renforcé. / Des décisions mieux éclairées. » puis « PLATEFORME NUMÉRIQUE DE GESTION ET DE SUIVI DES PROJETS » — « Direction Générale des Financements — Côte d'Ivoire » |

## Son

- Musique originale synthétisée à la génération (Web Audio, accords do – sol/si – la m7 – fa maj7, 96 BPM) : nappe, basse douce, arpèges, pulsation légère de 00:19 à 01:20. Elle est créée par le script, donc sans droits à céder ni licence tierce.
- Souffles filtrés aux changements de scène ; clic discret à chaque clic du curseur.
- Voix off française (Piper, voix Siwis), une réplique par sous-titre, musique abaissée sous la voix (voir `DGF_Voiceover_FR.md`).

## Crédits images

- Logo DGF : version officielle en couleur (`public/brand/dgf.png`), posée sur une pastille blanche.
- « Le Plateau vu depuis la Tour F », Wikimedia Commons, CC0.
- « Le Plateau depuis le pont ADO », Edison McCullen, Wikimedia Commons, CC BY 4.0 (crédit affiché à l'écran en fin de vidéo).
- Contour de la Côte d'Ivoire : tracé déjà utilisé par le module Cartographie de la plateforme.
