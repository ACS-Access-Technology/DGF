# Questions à arbitrer

Ces points ne sont pas tranchés par le CDC ou se contredisent. Ils ne sont pas comblés par une règle inventée présentée comme officielle.

1. Le corps du texte écrit une fois « Direction Générale des Finances ». La couverture, le logo et l'annexe A écrivent « Direction Générale des Financements ». L'interface suit Financements.
2. Le chapitre de contexte nomme la DSEPPP « Direction du Suivi et de l'Évaluation des Performances et des Projets et Programmes ». L'annexe A omet « des Performances ». L'interface affiche le sigle et la formulation du chapitre de contexte.
3. Les en-têtes portent « DGPSP », « Juin 2026 » et « TDR atelier définition des indicateurs — DGPSP ». Ils sont traités comme un héritage de mise en page, pas comme un changement de périmètre.
4. La légende `O` / `S` n'est pas écrite. Hypothèse : Obligatoire / Souhaitable.
5. La section 4.12 « Matrice simplifiée » n'a pas de tableau. La matrice du § 4.14 est appliquée.
6. L'activation des profils externes dépend du cadrage. Ils existent dans le POC, marqués démonstration.
7. Le graphe complet des transitions de statut n'est pas écrit. Seul le verrou de clôture l'est. Le graphe du journal de décisions est une proposition.
8. Les 12 étapes du circuit de la dépense ne sont pas nommées. Aucune liste officielle n'est codée. Le jeu de démonstration porte des étapes fictives étiquetées.
9. Les huit instances de suivi-évaluation ne sont pas nommées. Le module Réunions reste Planifié.
10. L'indicateur 6 demande une moyenne pondérée sans poids. Il n'est pas calculé.
11. L'indicateur 10, durée du projet, a pour méthode « à préciser ». Il n'est pas calculé.
12. Une fiche doit avoir au moins une convention, y compris en maturation. La tension avec un avant-projet sans convention reste ouverte. Le POC exige la convention dès l'enregistrement.
13. Le profil habilité à rouvrir une donnée validée n'est pas nommé. Le POC limite la réouverture aux rôles V du module concerné.
14. GED-09 (antivirus) et GED-13 (OCR) sont obligatoires et dépendent de ClamAV et Tesseract, absents du socle retenu. L'antivirus du POC est un contrôle de démonstration étiqueté. L'OCR n'est pas branché.
15. La charte graphique DGF n'est pas fournie en dehors du logo. La palette orange et blanc du brief de réalisation tient lieu de charte pour le POC.
16. La section X du CDC est vide dans le texte. Le calendrier de 13 semaines est une image de planning projet, pas un engagement de livraison logicielle codé dans l'application.
17. Courriers — le délai des rappels d’échéance (COU-13) n’est pas fixé. Le POC notifie à J-2 puis chaque jour de retard (`dgf.correspondence.reminder_days`).
18. Courriers — les modèles de courriers sortants (COU-09) ne sont pas fournis. Trois modèles génériques de démonstration sont proposés en attendant ceux de la DGF.
19. Courriers — le circuit de validation des notes internes (COU-08) n’est pas décrit. Le POC applique le circuit de visa paramétré du courrier sortant (sous-directeur puis directeur).
20. Courriers — l’organigramme des directions, sous-directions et services n’est pas fourni. La structure est saisie à l’imputation (texte avec suggestions) ; les statistiques COU-12 et COU-14 s’appuient sur cette saisie.
21. Courriers — un agent imputé voit le courrier même hors du périmètre projet de son profil ; un courrier confidentiel n’est visible que des profils M ou V du module, de son auteur et des agents imputés. Règle de visibilité à confirmer.
22. Tableau de bord et module Projets — le CDC définit les alertes (ADM-11, PRJ-25, PRJ-27, PRJ-28, TDB-10) mais pas de niveau de priorité. Le POC propose un classement d’affichage, sans nouveau seuil : **critique** (projet suspendu, risque de suspension signalé, décaissement sous le seuil paramétré, date limite de décaissement dépassée) ; **haute** (date limite dans le délai d’anticipation paramétré, condition préalable en retard, risque de gravité haute) ; **moyenne** (procédure de clôture à moins de 12 mois, recommandation échue non réalisée, activité PTBA échue non achevée) ; **information** (fiche non validée). La vue stratégique (DG, cellule de synthèse) n’affiche que les niveaux critique et haut. Classement à valider par la DSEPPP (`App\Services\Attention`).

## CDC v2.0 (16/11/2026)

Le v2 tranche les questions 1 (« Direction Générale des Financements ») et 2 (nom complet de la DSEPPP avec « des Performances », annexe A corrigée) et remplace la numérotation : profils § 4.2.1 à 4.2.9, profils externes § 4.3, matrice § 4.4 (identique à l'ancienne § 4.14). La question 5 tombe : la « matrice simplifiée » a disparu. Les 156 exigences sont inchangées.

Annexe C du v2 : points en suspens et hypothèse appliquée par le POC en attendant.

| Annexe C | Point | Échéance CDC | Hypothèse du POC |
|---|---|---|---|
| 1 | Méthode de l'indicateur 10, pondération de l'indicateur 6, validation du référentiel | Fin S2 | Indicateur 6 calculé avec une pondération par le montant prévu, à valider ; indicateur 10 affiché « méthode à préciser » (Q10, Q11, question 30) |
| 2 | Activation et calendrier des profils externes | Fin S2 | Actifs pour la démonstration avec les droits du § 4.3 (AD-29) |
| 3 | Échanges avec SIGOBE, SIGOMAP, système de la dette | Fin S3 | Non connectés ; import de fichiers pour les décaissements |
| 4 | Hébergement de production et dimensionnement | Fin S3 | Hors POC |
| 5 | Volumétrie | Fin S2 | Non testée en charge |
| 6 | Circuits et délais cibles : dépense en 12 étapes, exonérations, ANO | Fin S3 | Dépense : 3 étapes provisoires étiquetées ; exonérations : 5 pièces et 30 jours provisoires (`dgf.exemptions`) ; ANO : 21 jours (PPM-04) |
| 7 | Charte graphique DGF, modèles de documents (courriers, DSEPPP, BAD, CAPS) | Fin S3 | Identité « Registre » (Q15) ; trois modèles de courrier génériques (Q18) ; modèles BAD et CAPS absents |
| 8 | Prestataire de certification pour la signature électronique | S6 | COU-10 non livré |
| 9 | Formalités ARTCI | Avant production | Hors POC ; aucune donnée personnelle réelle |
| 10 | Dénomination officielle de la DSEPPP et organigramme | Fin S2 | Formulation du v2 ; organigramme saisi à l'imputation (Q20) |

23. Exonérations — le CDC ne liste ni les pièces requises par type de dossier ni le délai maximal de traitement (EXO-02, EXO-03). Le POC applique une liste unique de cinq pièces et 30 jours par défaut, modifiables par dossier (`config/dgf.php` › `exemptions`).
24. Rapports — le CDC autorise le PTF à consulter « les rapports » sans préciser l'étape. Le POC ne montre aux profils externes que les rapports validés, jamais les brouillons ni les synthèses du portefeuille entier.
25. Contrepartie — EXO-07 demande d'alerter « en cas d'écart » sans tolérance. Le POC alerte dès que les inscriptions cumulées de l'année sont inférieures aux besoins cumulés à date.
26. Alertes — le § 2.4 mesure les alertes critiques « prises en charge dans le délai paramétré », mais aucun délai de prise en charge n'est paramétré. L'indicateur du POC compte les alertes critiques prises en compte ou traitées, sans délai.
27. Alertes — le classement par gravité de la question 22 est étendu aux alertes du lot P2 : ANO, exonération, contrepartie et circuit de la dépense en gravité haute ; recommandation échue en gravité moyenne.
28. Rapports des UGP — le film (décision du maître d'ouvrage du 24/11/2026) annonce que « l'UGP transmet en un seul clic ses rapports harmonisés à tous les acteurs à qui elle rend compte ». La plateforme ne le fait pas encore : l'UGP n'a pas de droit sur le module Rapports et aucune diffusion multi-destinataires n'existe. À arbitrer : liste des destinataires, format harmonisé (dix indicateurs communs ?), validation DSEPPP avant envoi.
29. Prestataires techniques (DT-25) — rôle externe ajouté à la demande du 26/11/2026 (bureau d'études, entreprise, mission de contrôle), absent du § 4.3. Droits retenus en attendant l'arbitrage : consultation du projet et de ses marchés, dépôt de documents, courriers (GED CL, courriers CL, projets L, marchés L), sur son seul projet. À valider : périmètre (projet ou marché), saisie de l'avancement physique des marchés.
30. Indicateur 6 — calculé depuis le 26/11/2026 comme moyenne des taux d'exécution physique des activités du PTBA de l'année, pondérée par le poids de l'activité ou, à défaut, par son montant prévu (définition de l'atelier : « moyenne pondérée des activités du PTBA »). La base de pondération reste à valider (Q10). L'indicateur 10 est affiché sans valeur, « méthode à préciser » (Q11).
