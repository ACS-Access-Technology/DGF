# 03 — Modules

Pour chaque module : son objet, ce que l'on y fait, les règles appliquées par la plateforme et ce qui n'est pas livré. Les références (ADM-01, PRJ-21…) renvoient aux exigences du CDC v2, détaillées dans `docs/project/REQUIREMENTS_TRACEABILITY.md`.

## Lot P1 — Socle et cœur métier

### 1. Administration, sécurité et paramétrage (§ 5.1)

Onglets : Vue d'ensemble, Comptes, Demandes d'accès, Référentiels, Taux de change, Circuits et supervision, Annonce.

- Comptes, rôles multiples avec périmètre, import CSV (ADM-01, 02) ; demandes d'accès (ADM-03) ; 2FA par rôle (ADM-04) ; état des habilitations exportable (ADM-06).
- Référentiels administrables, import / export CSV (ADM-07, 09) ; taux de change datés (ADM-07).
- Circuits de validation et règles d'alerte paramétrables (ADM-10, 11) ; journal d'audit (ADM-13) ; tâches planifiées et interfaces (ADM-14) ; message à tous les utilisateurs (ADM-15).
- **Interfaces (CDC v2 § 6.5)** : SIGOBE, SIGOMAP, système de la dette, portails PTF, logiciels des UGP, SYGEPP, LDAP / AD et SMTP sont listés avec leurs données, leur mode et leur statut CDC. Aucune n'est connectée.
- Non livré : import depuis LDAP / AD.

### 2. Gestion documentaire centralisée — GED (§ 5.2)

- Plan de classement en 7 catégories (annexe B), arborescence créée à la création d'un projet, règles de nommage (GED-01 à 03).
- Versions V1, V2… puis VF, toutes conservées ; métadonnées (type, projet, auteur, confidentialité, mots-clés, durée de conservation) (GED-04, 05).
- Dépôt multiple par glisser-déposer, formats PDF, DOCX, XLSX, PPTX, TXT, MD, PNG, JPG, 100 Mo par défaut ; aperçu dans le navigateur (GED-06 à 08).
- Partage par lien temporisé (GED-11) ; recherche multicritère (GED-12) ; archivage ; suppression logique réversible par l'archiviste ; empreinte d'intégrité des versions finales (GED-14 à 16).
- **Simulé** : le contrôle antivirus est un contrôle de démonstration étiqueté (GED-09). **Non livré** : OCR et recherche plein texte (GED-13), verrouillage extraction / réintégration (GED-10, « S »).

### 3. Courriers et e-parapheur (§ 5.3)

Registres : Arrivée, Départ, Notes internes, Mes imputations.

- Enregistrement avec numéro chronologique unique et accusé de réception imprimable ; type, priorité, confidentialité ; cinq références (émetteur, cabinet, DGF, DSEPPP, direction) (COU-01, 03, 04).
- Imputation à plusieurs structures ou agents avec instruction et délai ; réaffectation motivée, historique conservé ; liens projet et courrier (COU-05 à 07).
- Les UGP envoient leurs courriers à la DGF depuis la plateforme : chaque envoi, rattaché à l'un de leurs projets, entre au registre d'arrivée avec un numéro et un accusé de réception, puis la DSEPPP l'impute. Une UGP ne voit que les courriers de ses projets.
- Courriers sortants depuis des modèles, circuit de visa (sous-directeur puis directeur), envoi numéroté avec mode et référence d'envoi (COU-09, 11).
- Tableau de bord : en attente, en cours, en retard, traités ; charge par structure ; délais par type ; rappels d'échéance (COU-12 à 14).
- **Non livré** : OCR des courriers numérisés (COU-02), signature électronique qualifiée (COU-10, prestataire agréé à désigner, annexe C point 8).

### 4. Projets et programmes (§ 5.4)

Sous-menus : **Portefeuille**, **Suivi et alertes**, **Circuit de la dépense**.

- Portefeuille : bandeau de chiffres, projets nécessitant une attention, filtres (ministère, bailleur, secteur, zone, statut, programme, niveau d'attention, date limite), tableau ou cartes, export CSV (PRJ-03, 04).
- Fiche projet en onglets : Vue d'ensemble ; Financement (conventions multi-devises, avenants, engagements et décaissements) ; Exécution et suivi (PTBA et activités, cadre logique, conditions et échéances, risques et recommandations) ; Dossier (documents, acteurs, commentaires) ; Clôture (PRJ-01 à 31).
- Règles du § 5.4 appliquées : code unique non modifiable, un seul ministère de tutelle, au moins une convention ; aucun décaissement au-delà du montant de la convention sans avenant ; clôture seulement avec les trois volets validés et le rapport d'achèvement ; une donnée validée n'est modifiable qu'après réouverture motivée.
- Conversion FCFA au taux daté de l'opération, montant d'origine conservé (PRJ-09).
- Alertes : date limite de décaissement 6 mois avant (PRJ-25), procédure de clôture 12 mois avant (PRJ-28), conditions préalables en retard (PRJ-14), risque de suspension sous le seuil paramétré (PRJ-27).
- **Circuit de la dépense (PRJ-21)** : chaque dossier de dépense (référence, objet, montant) est daté à chaque étape. La plateforme calcule le temps passé dans chaque étape, le compare au délai cible, met en tête les dossiers bloqués et crée une alerte. L'acteur de la dépense et l'équipe projet renseignent les étapes ; une date ne peut précéder celle de l'étape précédente. Les 12 étapes de référence ne sont pas nommées par le CDC (annexe C point 6) : les étapes affichées sont provisoires et signalées comme telles.
- **Non livré** : études APS / APD / DAO / EIES et emprises (PRJ-10, 11, « S ») ; diagramme de Gantt (PRJ-19, « S ») ; taux d'exécution physique pondéré (PRJ-17, pondération non fixée).

### 5. Indicateurs et tableaux de bord (§ 5.5)

Onglets : Financier, Opérationnel, Forage, Référentiel, **Réussite du projet**.

- Dix indicateurs du référentiel commun (Commission 2 d'Assinie), calculés par projet, bailleur, ministère, secteur et portefeuille, en FCFA. Les indicateurs 6 (taux d'exécution physique pondéré) et 10 (durée du projet) **ne sont pas calculés** : leur méthode reste à arbitrer (annexe C point 1).
- Filtres (période, projet, programme, bailleur, ministère, secteur, statut, zone), forage bailleur → convention → projet → décaissements, référentiel avec historique, export CSV et PDF par impression.
- **Réussite du projet (CDC v2 § 2.4)** : les 8 indicateurs de réussite avec leur cible et leur échéance. Mesurés : part des fiches validées, utilisateurs internes actifs sur 30 jours, prise en compte des alertes critiques. Déclarés non mesurables, avec la raison : rapports UGP attendus, délai du rapport annuel, taux de suivi des ANO et exonérations (dénominateur hors plateforme inconnu), disponibilité, satisfaction.

### Centre d'alertes (TDB-10 à 12)

- Bandeau des gravités (critique, haute, moyenne), cliquable pour filtrer ; statuts Nouvelle, Prise en compte, Traitée ; filtre par catégorie.
- Catégories : Financement, Mise en vigueur, Clôture, Marchés et ANO, Exonérations, Contrepartie de l'État, Recommandations, Circuit de la dépense. Chaque alerte renvoie à l'écran source (« Ouvrir »).
- Alertes générées automatiquement : échéances de décaissement et de clôture, conditions préalables, risque de suspension, **ANO au-delà du délai cible (21 j par défaut)**, **exonération au-delà du délai maximal**, **inscriptions de contrepartie inférieures aux besoins**, **recommandation échue**, **étape du circuit de la dépense dépassée**.
- Synthèse hebdomadaire (`dgf:digest`) : chaque destinataire ne reçoit que le nombre d'alertes de **son** périmètre.
- Le classement par gravité est une proposition d'affichage (question Q22) ; il n'ajoute aucun seuil au CDC.

## Lot P2 — Processus critiques et terrain

### 6. Passation des marchés et ANO (§ 5.6)

- **Plan de passation (PPM-01)** : « Ajouter un marché au plan de passation » : projet, référence, objet, procédure nationale ou PTF, mode, montant estimé, dates prévues de chaque étape.
- Avancement étape par étape (DAO, publication, ouverture, évaluation, attribution, approbation, notification, exécution) avec date réelle (PPM-03).
- **ANO (PPM-04)** : la demande est émise par l'équipe projet ; **la réponse est donnée par l'autorité concernée** : la DGMP pour les ANO nationaux, le PTF pour les siens. Un validateur interne peut transcrire une réponse reçue hors plateforme. Chaque ANO est chronométré ; au-delà de la cible (21 jours par défaut), il passe « en retard » et génère une alerte.
- Goulots d'étranglement : écart moyen réel − prévu par étape, délai moyen de réponse par autorité (PPM-05).
- **Exécution et blocages (PPM-06, 07)** : titulaire, montant du marché, avancement physique, blocage et mesure corrective.
- **Non livré** : échange avec SIGOMAP (PPM-08, « S »), paramétrage des procédures PTF par bailleur (PPM-02).

### 7. Exonérations et contrepartie de l'État (§ 5.7)

- **Ouvrir un dossier (EXO-01)** : projet, marché éventuel, nature fiscale ou douanière, administration (MEFB, DGI, DGD), montant, délai maximal. L'UGP peut l'initier.
- Pièces requises cochées une à une ; transmission impossible tant que le dossier est incomplet (EXO-03).
- Instruction chronométrée, alerte de dépassement (EXO-02) ; décision (arrêté obtenu ou rejet) confirmée ; délais moyens par administration (EXO-04).
- **Contrepartie (EXO-05 à 07)** : saisie par projet et par mois du besoin issu du PTBA, de l'inscription budgétaire et de la mobilisation effective ; graphique mensuel ; écart signalé dès que l'inscription est inférieure au besoin, avec alerte.
- Provisoire : la liste des pièces et le délai maximal par défaut (30 jours) ne sont pas fixés par le CDC (annexe C point 6). **Non livré** : import SIGOBE (EXO-08, « S »).

### 8. Missions, supervision et recommandations (§ 5.8)

Onglets : Calendrier des missions, Nouvelle mission, Recommandations.

- Demande de mission, génération de l'ordre de mission numéroté, validation électronique, dépôt du rapport, clôture ; statuts planifiée, validée, en cours, réalisée, annulée (MIS-01 à 04).
- Recommandations par source, responsable, échéance, priorité ; statuts non démarrée, en cours, réalisée, abandonnée ; taux de mise en œuvre (indicateur 7) ; alerte à l'échéance dépassée (MIS-06 à 09).
- **Non livré** : constats de terrain hors connexion (MIS-05, « S »).

### 9. Réunions, instances et agendas (§ 5.9)

- Planifier une réunion, envoyer les convocations, la marquer tenue, la clôturer avec compte rendu (obligatoire) (REU-03 à 05).
- Décisions et engagements avec responsable et échéance, suivis jusqu'à réalisation (REU-06).
- Feuille de présence liée, émargement par QR code.
- Les huit instances de suivi-évaluation ne sont pas nommées par le CDC : le paramétrage des instances reste à compléter. **Non livré** : synchronisation iCalendar (REU-02, « S »).

### 10. Cartographie interactive (§ 5.10)

- Carte de la Côte d'Ivoire par région : zoom à la molette, déplacement, clic sur une région pour ses projets, métriques Projets / Enveloppe / Décaissé, répartition par secteur, classement des régions, export CSV (CAR-04, 06, 07, 08 partiel).
- Limite : niveau région uniquement ; pas de saisie GPS de tracés ni d'export Shapefile / GeoJSON (CAR-02, 05, 08 partiels).

## Lot P3 — Consolidation et fonctions support

### 11. Génération automatique des rapports (§ 5.11)

- Modèles : rapport d'avancement de projet, synthèse du portefeuille, exécution financière et physique, rapport trimestriel, rapport annuel de suivi de l'exécution des projets.
- Pré-remplissage à partir des données du périmètre ; analyse obligatoire avant soumission ; validation ou rejet motivé ; le rapport validé est archivé automatiquement dans la GED (RAP-03 à 06, 09).
- Exports PDF (impression), Word et tableur (CSV).
- **Non livré** : modèles BAD et CAPS (annexe C point 7), éditeur de modèles sans développement (RAP-02), planification (RAP-07, « S »).

### 12. Présences (§ 5.12) — dans Réunions

- Fusionné dans la fiche de réunion (décision du 25/11/2026) : plus d'entrée de menu « Présences ».
- Émargement par QR code (une signature par participant, doublons refusés) ou par compte ; feuille validée puis verrouillée ; export (PRE-01, 02, 04).
- **Non livré** : émargement hors connexion (PRE-03, « S »).

### 13 et 14. Ressources humaines, Logistique

- Retirés de la plateforme à la demande du maître d'ouvrage (24/11/2026).

### 15. Gestion informatique (§ 5.15)

- Tout profil déclare un incident ou une demande (catégorie, priorité) ; les techniciens (administrateur dans le POC) prennent en charge, résolvent ; le demandeur est informé et note sa satisfaction ; inventaire du parc et affectations ; statistiques par catégorie.
