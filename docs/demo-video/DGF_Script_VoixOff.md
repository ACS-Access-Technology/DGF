# Script de la voix off — film de présentation de la plateforme DGF (2 min)

## Consignes d'enregistrement

- **Ton** : posé, institutionnel, confiant. Pas de lecture « publicitaire ».
- **Rythme** : chaque prise a une durée maximale (colonne « Durée max »). Lire à un rythme naturel, sans se presser : les textes ont été raccourcis pour tenir à vitesse normale. Une prise un peu longue est accélérée automatiquement de 5 % au plus, sans changer la hauteur de la voix ; au-delà, il faut la refaire.
- **Une prise par fichier**, une phrase complète par prise, sans blanc long au début ni à la fin (les silences sont coupés automatiquement).
- **Format** : WAV (ou MP3), mono ou stéréo, de préférence 48 kHz. Pièce calme, sans écho, micro à 15–20 cm.
- **Nom des fichiers** : exactement celui de la colonne « Fichier ».
- **Prononciation** :
  - DGF : « D-G-F » ; DSEPPP : « D-S-E-P-P-P » ; UGP : « U-G-P » ; PTBA : « P-T-B-A ».
  - « avis de non-objection » en toutes lettres.
- **Livraison** : déposer les fichiers dans `docs/demo-video/source/voice/enregistrements/`, puis relancer `node clips.cjs`, `python voice.py` et `node render.cjs video …` (voir `README.md`). Sa voix remplace alors la voix de synthèse et les sous-titres se recalent sur elle.

## Texte à lire

Chaque module a deux prises : **la présentation du module** (dite sur la carte orange « Le module ») puis **ce que montre l'écran** de la plateforme. Chaque prise est une phrase complète, lue d'un seul souffle avec une intonation descendante sur le point final. La conclusion est une seule phrase : la lire d'un trait, avec de courtes respirations aux virgules.

| Temps | À l'écran | Fichier | Durée max | Texte à lire |
|---|---|---|---|---|
| 00:00 | Introduction, carte de la Côte d'Ivoire | `00-introduction.wav` | 3,8 s | Voici les modules de la plateforme, phase après phase. |
| 00:04 | Module 01 — Maturité des projets · carte « Le module » | `01-module-carte.wav` | 3,0 s | Chaque projet est suivi dès sa préparation. |
| 00:08 | Module 01 · écran | `01-module-solution.wav` | 4,2 s | Ses études sont versionnées et tracées. |
| 00:12 | Module 02 — Mise en vigueur et conditions préalables · carte « Le module » | `02-module-carte.wav` | 3,0 s | La mise en vigueur suit les conditions préalables. |
| 00:16 | Module 02 · écran | `02-module-solution.wav` | 4,2 s | Chaque condition a son responsable, son échéance et son alerte. |
| 00:20 | Module 03 — Circuit de la dépense · carte « Le module » | `03-module-carte.wav` | 3,0 s | Chaque dossier de dépense suit son circuit. |
| 00:24 | Module 03 · écran | `03-module-solution.wav` | 4,2 s | Chaque étape est datée, et tout dépassement de délai est signalé. |
| 00:28 | Module 04 — Contrepartie de l’État · carte « Le module » | `04-module-carte.wav` | 3,0 s | La contrepartie de l'État est suivie par projet. |
| 00:32 | Module 04 · écran | `04-module-solution.wav` | 4,2 s | Les besoins annuels sont rapprochés des crédits inscrits et mobilisés. |
| 00:36 | Module 05 — Exonérations · carte « Le module » | `05-module-carte.wav` | 3,0 s | Les exonérations forment un dossier unique. |
| 00:40 | Module 05 · écran | `05-module-solution.wav` | 4,2 s | Chaque pièce y est suivie, avec un délai maximal. |
| 00:45 | Module 06 — Passation des marchés et ANO · carte « Le module » | `06-module-carte.wav` | 3,0 s | Chaque marché suit son plan de passation. |
| 00:48 | Module 06 · écran | `06-module-solution.wav` | 4,2 s | Chaque avis de non-objection est chronométré face au délai convenu. |
| 00:53 | Module 07 — Suivi des marchés · carte « Le module » | `07-module-carte.wav` | 3,0 s | Les marchés en difficulté sont repérés tôt. |
| 00:56 | Module 07 · écran | `07-module-solution.wav` | 4,2 s | Les écarts entre délais prévus et réels révèlent les blocages. |
| 01:01 | Module 08 — Échéances et prorogations · carte « Le module » | `08-module-carte.wav` | 3,0 s | Les échéances des financements sont surveillées. |
| 01:04 | Module 08 · écran | `08-module-solution.wav` | 4,2 s | L'alerte arrive à temps pour demander la prorogation. |
| 01:09 | Module 09 — Clôture et capitalisation · carte « Le module » | `09-module-carte.wav` | 3,0 s | La clôture des projets est préparée à l'avance. |
| 01:12 | Module 09 · écran | `09-module-solution.wav` | 4,2 s | Elle s'ouvre douze mois avant l'échéance, volet par volet. |
| 01:17 | Module 10 — Tableau de bord et indicateurs · carte « Le module » | `10-module-carte.wav` | 3,0 s | Le tableau de bord réunit les indicateurs. |
| 01:20 | Module 10 · écran | `10-module-solution.wav` | 6,4 s | En un seul clic, l'UGP transmet ses rapports harmonisés à tous les acteurs à qui elle rend compte. |
| 01:27 | Module 11 — Responsabilisation des acteurs · carte « Le module » | `11-module-carte.wav` | 3,0 s | Chaque recommandation est suivie. |
| 01:31 | Module 11 · écran | `11-module-solution.wav` | 4,2 s | Elle a un porteur, une échéance et un statut. |
| 01:35 | Courriers des UGP · carte « Le module » | `12-courriers-ugp-carte.wav` | 3,0 s | Enfin, les UGP envoient leurs courriers en ligne. |
| 01:39 | Courriers des UGP · écran | `12-courriers-ugp-solution.wav` | 5,6 s | Chaque envoi reçoit un numéro d'arrivée et un accusé de réception. |
| 01:45 | Conclusion, vue d'Abidjan puis logo DGF | `13-conclusion.wav` | 13,7 s | Une plateforme numérique intégrée permettant à la DGF de digitaliser, harmoniser et automatiser ses principaux processus métiers pour la bonne gouvernance, le pilotage des projets et programmes, ainsi que la performance institutionnelle. |

Soit 26 prises, environ 1 min 25 de parole au total.
