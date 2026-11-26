# Film de présentation de la plateforme DGF, module par module

| Fichier | Contenu |
|---|---|
| `DGF_Presentation_Modules.mp4` | Film actuel : 1920 × 1080, 30 images/s, H.264 + AAC, 2 min (120 s), voix off française, musique et sous-titres incrustés. Exclu de Git (taille) |
| `DGF_Script_VoixOff.md` | Script à lire par la voix off humaine : 26 prises, nom de fichier et durée maximale de chacune |
| `DGF_Voiceover_FR.md` | Texte de la voix off, chapitre par chapitre, et ce que le film ne revendique pas |
| `DGF_Subtitles_FR.srt` | Sous-titres français, calés sur la voix |
| `source/` | Projet de montage modifiable |
| `DGF_Demo_90s.mp4`, `DGF_Storyboard.md`, `DGF_Feature_Checklist.md`, `DGF_VoiceOver.wav` | Ancienne version de 90 s (vision d’ensemble), conservée pour l’historique |

## Scénario

Inspiré du film CI-ENERGIES (captures réelles, voix Piper, sous-titres), mais construit sur le document « Compréhension métier et mise en place d’un système de suivi intégré » (DSEPPP / ACS GROUP, novembre 2026). Après l’introduction, chaque chapitre suit le même schéma :

1. **Le module** (3,5 s) : carte titre avec le module, sa phase et une phrase qui dit ce qu’il fait.
2. **L’écran** (4,6 s) : l’écran réel de la plateforme, avec le rappel du module en haut à gauche.

Une phrase complète par plan, lue à vitesse naturelle (méthode CI-ENERGIES) ; le décompte des problèmes de l’atelier d’Assinie a été retiré le 24/11/2026 à la demande du maître d’ouvrage.

Ordre : 01 Maturité, 02 Mise en vigueur et conditions préalables, 03 Circuit de la dépense, 04 Contrepartie de l’État, 05 Exonérations, 06 Passation et ANO, 07 Suivi des marchés, 08 Échéances et prorogations, 09 Clôture, 10 Tableau de bord et indicateurs, 11 Responsabilisation, puis les courriers des UGP (décision du 24/11/2026). Les modules Ressources humaines et Logistique, retirés de la plateforme, n’apparaissent pas.

## Refaire la vidéo

Prérequis : plateforme lancée sur http://127.0.0.1:8000 avec l'accès rapide (`DGF_DEMO_LOGIN=true`, en local seulement), Google Chrome installé, `playwright-core` (`npm i playwright-core` dans `source/`). Aucun service en ligne. Pour la voix : Python 3 avec `piper-tts`, `imageio-ffmpeg`, `numpy` et le modèle de voix (voir `DGF_Voiceover_FR.md`).

```bash
cd docs/demo-video/source
node capture.cjs <dossier-captures>                          # 18 écrans réels de l'application, en double résolution
node render.cjs still <dossier-captures> <dossier> 9 39.2 64 # images de contrôle à des temps donnés
node clips.cjs && python voice.py                              # voix off, une piste par réplique
node render.cjs video <dossier-captures> ../DGF_Presentation_Modules.mp4
node verify.cjs ../DGF_Presentation_Modules.mp4 <dossier>           # durée, taille, décodage vidéo et audio
node srt.cjs ../DGF_Subtitles_FR.srt                      # sous-titres depuis la timeline (version sans voix ; avec voix, le rendu écrit le SRT)
```

- `timeline.js` : le montage. La liste `chapters` (présentation, solution, plans, caméra) est le seul endroit à modifier ; les temps, les titres et les sous-titres en sont déduits.
- `studio.js` : le moteur. Il compose chaque image dans un canvas, synthétise la musique (Web Audio), encode avec WebCodecs (H.264, AAC) et assemble le MP4.
- `voice.py` : la voix off (Piper, voix `fr_FR-siwis-medium`, hors ligne), une piste par réplique calée sur son plan. Les prises humaines déposées dans `source/voice/enregistrements/` (noms dans `DGF_Script_VoixOff.md`) remplacent la synthèse. `synccheck.py` mesure le décalage voix/vidéo.

Le rendu prend un peu plus d’une minute.
