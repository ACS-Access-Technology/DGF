# Direction visuelle DGF — écran d'entrée

Mise à jour : 13/11/2026, après cinq itérations validées une à une avec l'utilisateur.

## Décision retenue

- **Photo réelle** de la Tour F en construction (Plateau, Abidjan), sur toute la hauteur à droite et fondue dans le voile orange : l’investissement public en train de se réaliser. Logo officiel en version blanche transparente (`public/brand/dgf-blanc.png` : couleur retirée, formes inchangées). Un dessin ou un schéma faisait « trop dessin ». La carte de Côte d'Ivoire et les schémas de flux ont été abandonnés à la demande de l'utilisateur.
- **Couleurs de la Côte d'Ivoire, franches.** Voile en dégradé orange profond → orange vif à gauche, qui porte le formulaire et s'efface vers la ville. Vague verte en dégradé avec un filet blanc en bas. Pastille verte pour la rubrique, soulignement vert du titre.
- **Formes arrondies** : surface à 28 px de rayon, champs et onglets en pilule. Plus de composition « carrée ».
- Préférence durable consignée : orange, blanc et vert francs, avec dégradés ; pas d'ivoire pâle uniforme.

## Photo

| Élément | Valeur |
|---|---|
| Fichier | `public/brand/abidjan-tour-f.jpg` (1280 × 1707, 424 Ko) |
| Source | « Tour F en construction, Le Plateau, Abidjan », Zaizone, https://commons.wikimedia.org/wiki/File:Tour_F_en_construction,_Le_Plateau,_Abidjan,_C%C3%B4te_d%27Ivoire.jpg — tours de la cité administrative et grand ouvrage public en chantier |
| Licence | CC BY-SA 4.0. Le crédit est affiché en pied de page avec les liens vers la source et la licence. Le fichier n'est pas modifié ; les voiles sont des calques CSS. |
| Limites | Résolution juste au-delà de 1600 px de large (léger flou). Poids à réduire (WebP) pour l'objectif de 1 Mbps. À remplacer par une photo officielle DGF si elle est fournie. |

## Contraste

Texte blanc seulement sur l'orange profond (≥ `#B85500`) ou en grand texte gras (titre, bouton à 19 px gras), sur le vert `#00783A`, ou sur le pied de page vert. Le titre est posé sur la zone la plus sombre du voile.

## Fonctions préservées et vérifiées (Chromium, 13/11/2026)

- Connexion par identifiants, erreurs serveur, affichage du mot de passe, lien de réinitialisation.
- Onglet « Démonstration » : 14 profils en cartes groupées (DGF/DSEPPP en orange, contributeurs externes en vert). Chaque profil entre sur son tableau de bord, et toutes les pages de son menu répondent.
- Double authentification : écran sur la même toile, code de démonstration rafraîchi toutes les 15 s, erreur affichée sous le champ.
- Session expirée (419) : retour au formulaire avec un message, au lieu de l'écran brut.
- 1440, 1366, 820 et 390 px : aucun débordement horizontal, aucune erreur de console.

## Fichiers

`resources/js/components/dgf/entry-canvas.tsx` (toile, vague, crédit), `resources/js/pages/auth/login.tsx`, `two-factor-challenge.tsx`, `two-factor-setup.tsx`.
