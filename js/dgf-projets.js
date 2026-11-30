/* Fichier produit par outils/projets.py à partir des écrans. Ne pas modifier à la main.
   Liste en lecture seule : elle n'entre pas dans l'état enregistré. */
(function (racine) {
  'use strict';
  var DGF = racine.DGF = racine.DGF || {};
  DGF.projets = Object.freeze([
   {
    "n": 1,
    "nom": "Désenclavement des zones cacaoyères",
    "lieu": "Soubré",
    "portefeuille": "Afrique",
    "bailleurs": [
     "BAD"
    ],
    "etat": "Retard critique",
    "etatDetail": "+ 11 jours ouvrés",
    "critique": true,
    "echeance": "13/11/2026",
    "echeanceDetail": "Condition préalable n° 3, compte spécial, dépassée",
    "decaisse": 22,
    "secteur": "Routes",
    "montant": "85,0 Md FCFA",
    "lieuComplet": "Soubré, Nawa",
    "suiviCharge": true,
    "tempsEcoule": 71
   },
   {
    "n": 2,
    "nom": "Eau potable des villes du Nord",
    "lieu": "Korhogo",
    "portefeuille": "Afrique",
    "bailleurs": [
     "Banque mondiale",
     "AFD"
    ],
    "etat": "En retard",
    "etatDetail": "+ 2 jours ouvrés",
    "critique": false,
    "echeance": "15/12/2026",
    "echeanceDetail": "Mise en vigueur du prêt AFD",
    "decaisse": 48,
    "secteur": "Eau",
    "montant": "70,0 Md FCFA",
    "lieuComplet": "Korhogo, Poro",
    "suiviCharge": true,
    "tempsEcoule": 60,
    "suiviUgp": true
   },
   {
    "n": 3,
    "nom": "Centres de santé du Gôh",
    "lieu": "Gagnoa",
    "portefeuille": "Afrique",
    "bailleurs": [
     "BID"
    ],
    "etat": "À surveiller",
    "etatDetail": "Date limite dans 28 jours",
    "critique": false,
    "echeance": "28/12/2026",
    "echeanceDetail": "Date limite de décaissement BID",
    "decaisse": 59,
    "secteur": "Santé",
    "montant": "24,0 Md FCFA",
    "lieuComplet": "Gagnoa, Goh",
    "suiviCharge": true,
    "tempsEcoule": 96
   },
   {
    "n": 4,
    "nom": "Réhabilitation des lycées techniques",
    "lieu": "Bouaké",
    "portefeuille": "Europe",
    "bailleurs": [
     "AFD"
    ],
    "etat": "En retard",
    "etatDetail": "+ 7 jours ouvrés",
    "critique": false,
    "echeance": "19/11/2026",
    "echeanceDetail": "Visa du dossier n° 2026-0398, dépassée",
    "decaisse": 37
   },
   {
    "n": 5,
    "nom": "Pont de la Marahoué",
    "lieu": "Bouaflé",
    "portefeuille": "Asie",
    "bailleurs": [
     "JICA"
    ],
    "etat": "En retard",
    "etatDetail": "+ 5 jours ouvrés",
    "critique": false,
    "echeance": "23/11/2026",
    "echeanceDetail": "Avis de non-objection JICA, dépassée",
    "decaisse": 41
   },
   {
    "n": 6,
    "nom": "Assainissement de San-Pédro",
    "lieu": "San-Pédro",
    "portefeuille": "Amériques",
    "bailleurs": [
     "BID Amériques"
    ],
    "etat": "En retard",
    "etatDetail": "Depuis le 25/11/2026",
    "critique": false,
    "echeance": "25/11/2026",
    "echeanceDetail": "Déclaration d'octobre de l'UGP, dépassée",
    "decaisse": 29
   },
   {
    "n": 7,
    "nom": "Électrification rurale du Centre-Est",
    "lieu": "Abengourou",
    "portefeuille": "Afrique",
    "bailleurs": [
     "BOAD"
    ],
    "etat": "Dans les délais",
    "etatDetail": "",
    "critique": false,
    "echeance": "14/12/2026",
    "echeanceDetail": "Revue semestrielle BOAD",
    "decaisse": 63,
    "secteur": "Énergie",
    "montant": "27,0 Md FCFA",
    "lieuComplet": "Abengourou, Indenie-Djuablin",
    "suiviCharge": true,
    "tempsEcoule": 60
   },
   {
    "n": 8,
    "nom": "Formation professionnelle des jeunes",
    "lieu": "Abidjan",
    "portefeuille": "Amériques",
    "bailleurs": [
     "Banque mondiale"
    ],
    "etat": "Dans les délais",
    "etatDetail": "",
    "critique": false,
    "echeance": "18/01/2027",
    "echeanceDetail": "Revue à mi-parcours",
    "decaisse": 71
   },
   {
    "n": 9,
    "nom": "Route Man-Danané",
    "lieu": "Man",
    "portefeuille": "Afrique",
    "bailleurs": [
     "BAD",
     "BOAD"
    ],
    "etat": "En retard",
    "etatDetail": "+ 4 jours ouvrés",
    "critique": false,
    "echeance": "24/11/2026",
    "echeanceDetail": "Rapport d'avancement pour la BAD, dépassée",
    "decaisse": 34,
    "secteur": "Routes",
    "montant": "96,0 Md FCFA",
    "lieuComplet": "Man, Tonkpi",
    "suiviCharge": true,
    "tempsEcoule": 58
   },
   {
    "n": 10,
    "nom": "Périmètres rizicoles du Kabadougou",
    "lieu": "Odienné",
    "portefeuille": "Asie",
    "bailleurs": [
     "Eximbank Inde"
    ],
    "etat": "Dans les délais",
    "etatDetail": "",
    "critique": false,
    "echeance": "22/01/2027",
    "echeanceDetail": "Revue semestrielle Eximbank Inde",
    "decaisse": 55
   },
   {
    "n": 11,
    "nom": "Hôpital régional de Bondoukou",
    "lieu": "Bondoukou",
    "portefeuille": "Asie",
    "bailleurs": [
     "Eximbank Chine"
    ],
    "etat": "Retard critique",
    "etatDetail": "+ 16 jours ouvrés",
    "critique": true,
    "echeance": "06/11/2026",
    "echeanceDetail": "Paiement du décompte n° 2, dépassée",
    "decaisse": 12
   },
   {
    "n": 12,
    "nom": "Voiries de Yamoussoukro",
    "lieu": "Yamoussoukro",
    "portefeuille": "Europe",
    "bailleurs": [
     "AFD"
    ],
    "etat": "Dans les délais",
    "etatDetail": "",
    "critique": false,
    "echeance": "21/12/2026",
    "echeanceDetail": "Réception des travaux, lot 2",
    "decaisse": 66
   },
   {
    "n": 13,
    "nom": "Université de Daloa, extension",
    "lieu": "Daloa",
    "portefeuille": "Europe",
    "bailleurs": [
     "KfW"
    ],
    "etat": "Dans les délais",
    "etatDetail": "",
    "critique": false,
    "echeance": "08/12/2026",
    "echeanceDetail": "Revue semestrielle KfW",
    "decaisse": 44
   },
   {
    "n": 14,
    "nom": "Pistes rurales du Worodougou",
    "lieu": "Séguéla",
    "portefeuille": "Afrique",
    "bailleurs": [
     "BAD"
    ],
    "etat": "Dans les délais",
    "etatDetail": "",
    "critique": false,
    "echeance": "11/01/2027",
    "echeanceDetail": "Démarrage des travaux, lot 3",
    "decaisse": 38,
    "secteur": "Routes",
    "montant": "21,0 Md FCFA",
    "lieuComplet": "Séguéla, Worodougou",
    "suiviCharge": true,
    "tempsEcoule": 36
   },
   {
    "n": 15,
    "nom": "Adduction d'eau de Katiola",
    "lieu": "Katiola",
    "portefeuille": "Europe",
    "bailleurs": [
     "Union européenne"
    ],
    "etat": "Dans les délais",
    "etatDetail": "",
    "critique": false,
    "echeance": "30/06/2027",
    "echeanceDetail": "Date limite de décaissement",
    "decaisse": 52
   },
   {
    "n": 16,
    "nom": "Centres de santé du Bounkani",
    "lieu": "Bouna",
    "portefeuille": "Afrique",
    "bailleurs": [
     "BID"
    ],
    "etat": "À surveiller",
    "etatDetail": "Déclaration d'octobre non reçue",
    "critique": false,
    "echeance": "25/11/2026",
    "echeanceDetail": "Déclaration d'octobre de l'UGP, dépassée",
    "decaisse": 27,
    "secteur": "Santé",
    "montant": "16,5 Md FCFA",
    "lieuComplet": "Bouna, Bounkani",
    "suiviCharge": true,
    "tempsEcoule": 44
   },
   {
    "n": 17,
    "nom": "Pont d'Aboisso",
    "lieu": "Aboisso",
    "portefeuille": "Asie",
    "bailleurs": [
     "JICA"
    ],
    "etat": "Dans les délais",
    "etatDetail": "",
    "critique": false,
    "echeance": "31/03/2027",
    "echeanceDetail": "Clôture du financement JICA",
    "decaisse": 78
   },
   {
    "n": 18,
    "nom": "Marchés de gros de Divo",
    "lieu": "Divo",
    "portefeuille": "Europe",
    "bailleurs": [
     "BEI"
    ],
    "etat": "Dans les délais",
    "etatDetail": "",
    "critique": false,
    "echeance": "10/12/2026",
    "echeanceDetail": "Revue semestrielle BEI",
    "decaisse": 49
   },
   {
    "n": 19,
    "nom": "Lycée professionnel d'Agboville",
    "lieu": "Agboville",
    "portefeuille": "Europe",
    "bailleurs": [
     "AFD"
    ],
    "etat": "Dans les délais",
    "etatDetail": "",
    "critique": false,
    "echeance": "15/12/2026",
    "echeanceDetail": "Réception définitive",
    "decaisse": 83
   },
   {
    "n": 20,
    "nom": "Électrification du N'Zi",
    "lieu": "Dimbokro",
    "portefeuille": "Afrique",
    "bailleurs": [
     "BOAD"
    ],
    "etat": "Dans les délais",
    "etatDetail": "",
    "critique": false,
    "echeance": "17/12/2026",
    "echeanceDetail": "Revue semestrielle BOAD",
    "decaisse": 57,
    "secteur": "Énergie",
    "montant": "19,0 Md FCFA",
    "lieuComplet": "Dimbokro, N'Zi",
    "suiviCharge": true,
    "tempsEcoule": 55
   },
   {
    "n": 21,
    "nom": "Route Touba-Odienné",
    "lieu": "Touba",
    "portefeuille": "Asie",
    "bailleurs": [
     "Eximbank Chine"
    ],
    "etat": "À surveiller",
    "etatDetail": "Avis de non-objection attendu depuis 12 jours",
    "critique": false,
    "echeance": "10/12/2026",
    "echeanceDetail": "Avis de non-objection Eximbank Chine",
    "decaisse": 31
   },
   {
    "n": 22,
    "nom": "Filière coton de la Bagoué",
    "lieu": "Boundiali",
    "portefeuille": "Afrique",
    "bailleurs": [
     "Banque mondiale"
    ],
    "etat": "Dans les délais",
    "etatDetail": "",
    "critique": false,
    "echeance": "09/12/2026",
    "echeanceDetail": "Revue semestrielle Banque mondiale",
    "decaisse": 61,
    "secteur": "Agriculture",
    "montant": "26,0 Md FCFA",
    "lieuComplet": "Boundiali, Bagoue",
    "suiviCharge": true,
    "tempsEcoule": 58
   },
   {
    "n": 23,
    "nom": "Cohésion sociale du Cavally",
    "lieu": "Guiglo",
    "portefeuille": "Europe",
    "bailleurs": [
     "Union européenne"
    ],
    "etat": "Dans les délais",
    "etatDetail": "",
    "critique": false,
    "echeance": "30/09/2027",
    "echeanceDetail": "Date limite de décaissement",
    "decaisse": 68
   },
   {
    "n": 24,
    "nom": "Port de pêche de Sassandra",
    "lieu": "Sassandra",
    "portefeuille": "Asie",
    "bailleurs": [
     "JICA"
    ],
    "etat": "Dans les délais",
    "etatDetail": "",
    "critique": false,
    "echeance": "15/01/2027",
    "echeanceDetail": "Revue semestrielle JICA",
    "decaisse": 46
   },
   {
    "n": 25,
    "nom": "Écoles primaires de l'Iffou",
    "lieu": "Daoukro",
    "portefeuille": "Amériques",
    "bailleurs": [
     "MCC"
    ],
    "etat": "Dans les délais",
    "etatDetail": "",
    "critique": false,
    "echeance": "29/01/2027",
    "echeanceDetail": "Audit annuel MCC",
    "decaisse": 74
   },
   {
    "n": 26,
    "nom": "Eau potable d'Adzopé",
    "lieu": "Adzopé",
    "portefeuille": "Afrique",
    "bailleurs": [
     "Banque mondiale"
    ],
    "etat": "Dans les délais",
    "etatDetail": "",
    "critique": false,
    "echeance": "09/12/2026",
    "echeanceDetail": "Revue semestrielle Banque mondiale",
    "decaisse": 58,
    "secteur": "Eau",
    "montant": "17,0 Md FCFA",
    "lieuComplet": "Adzopé, Me",
    "suiviCharge": true,
    "tempsEcoule": 55
   },
   {
    "n": 27,
    "nom": "Zone industrielle de Toumodi",
    "lieu": "Toumodi",
    "portefeuille": "Asie",
    "bailleurs": [
     "Eximbank Inde"
    ],
    "etat": "À surveiller",
    "etatDetail": "Condition préalable non levée",
    "critique": false,
    "echeance": "18/12/2026",
    "echeanceDetail": "Condition préalable n° 2",
    "decaisse": 19
   },
   {
    "n": 28,
    "nom": "Transport lagunaire d'Abidjan",
    "lieu": "Abidjan",
    "portefeuille": "Europe",
    "bailleurs": [
     "AFD",
     "BEI"
    ],
    "etat": "Dans les délais",
    "etatDetail": "",
    "critique": false,
    "echeance": "07/12/2026",
    "echeanceDetail": "Avis de non-objection BEI, lot 4",
    "decaisse": 43
   },
   {
    "n": 29,
    "nom": "Assainissement de Grand-Bassam",
    "lieu": "Grand-Bassam",
    "portefeuille": "Amériques",
    "bailleurs": [
     "BID Amériques"
    ],
    "etat": "Dans les délais",
    "etatDetail": "",
    "critique": false,
    "echeance": "25/01/2027",
    "echeanceDetail": "Démarrage des travaux",
    "decaisse": 36
   },
   {
    "n": 30,
    "nom": "Pistes rurales de Tabou",
    "lieu": "Tabou",
    "portefeuille": "Afrique",
    "bailleurs": [
     "BAD"
    ],
    "etat": "Dans les délais",
    "etatDetail": "",
    "critique": false,
    "echeance": "22/12/2026",
    "echeanceDetail": "Réception des pistes, lot 1",
    "decaisse": 51,
    "secteur": "Routes",
    "montant": "15,0 Md FCFA",
    "lieuComplet": "Tabou, San Pedro",
    "suiviCharge": true,
    "tempsEcoule": 49
   },
   {
    "n": 31,
    "nom": "Barrage agricole du Béré",
    "lieu": "Mankono",
    "portefeuille": "Afrique",
    "bailleurs": [
     "BOAD",
     "BID"
    ],
    "etat": "Dans les délais",
    "etatDetail": "",
    "critique": false,
    "echeance": "29/01/2027",
    "echeanceDetail": "Mise en vigueur du prêt BID",
    "decaisse": 33,
    "secteur": "Agriculture",
    "montant": "28,0 Md FCFA",
    "lieuComplet": "Mankono, Bere",
    "suiviCharge": true,
    "tempsEcoule": 30
   }
  ].map(Object.freeze));
})(typeof window !== 'undefined' ? window : globalThis);
