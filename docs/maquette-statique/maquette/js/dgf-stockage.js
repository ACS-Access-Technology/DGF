/* Stockage du POC : un seul état, dans localStorage, sous une seule clé.
   Tout ce qui est lu (stockage ou fichier importé) passe par « valider », qui
   reconstruit l'état champ par champ : rien d'inconnu n'est gardé, rien n'est exécuté. */
(function (racine) {
  'use strict';
  var DGF = racine.DGF = racine.DGF || {};
  var dates = DGF.dates;

  var CLE = 'dgf-poc-etat';
  var TAILLE_MAX = 500000;
  var INTERDITES = ['__proto__', 'constructor', 'prototype'];
  var memoire = null;
  var repli = false;

  function refus(message) { throw new Error('Fichier refusé : ' + message); }

  function sansCleInterdite(valeur, profondeur) {
    if (profondeur > 8) { refus('structure trop profonde.'); }
    if (valeur === null || typeof valeur !== 'object') { return; }
    Object.keys(valeur).forEach(function (cle) {
      if (INTERDITES.indexOf(cle) !== -1) { refus('clé interdite « ' + cle + ' ».'); }
      sansCleInterdite(valeur[cle], profondeur + 1);
    });
  }

  function objet(v, nom) {
    if (v === null || typeof v !== 'object' || Array.isArray(v)) { refus(nom + ' manquant.'); }
    return v;
  }
  function liste(v, nom, max) {
    if (!Array.isArray(v) || v.length > max) { refus(nom + ' invalide.'); }
    return v;
  }
  function texte(v, nom, max) {
    if (typeof v !== 'string' || !v.length || v.length > max) { refus(nom + ' invalide.'); }
    return v;
  }
  function texteOuRien(v, nom, max) { return v === undefined || v === null ? undefined : texte(v, nom, max); }
  function entier(v, nom, min, max) {
    if (!Number.isInteger(v) || v < min || v > max) { refus(nom + ' invalide.'); }
    return v;
  }
  function date(v, nom) {
    if (!dates.estDate(v)) { refus(nom + ' invalide.'); }
    return v;
  }
  function dateOuRien(v, nom) { return v === undefined || v === null ? undefined : date(v, nom); }
  function parmi(v, valeurs, nom) {
    if (valeurs.indexOf(v) === -1) { refus(nom + ' invalide.'); }
    return v;
  }
  function poser(cible, cle, valeur) { if (valeur !== undefined) { cible[cle] = valeur; } }

  /* Fenêtre de dates acceptée autour de l'origine : au-delà, les calculs jour par jour gèleraient la page. */
  var fenetre = null;
  function dansFenetre(v, nom) {
    if (v !== undefined && v !== null && (v < fenetre.debut || v > fenetre.fin)) { refus(nom + ' hors de la période de démonstration.'); }
    return v;
  }

  function validerDossier(d) {
    objet(d, 'dossier');
    var propre = {
      numero: texte(d.numero, 'numéro de dossier', 20),
      projet: texte(d.projet, 'projet', 120),
      bailleur: texte(d.bailleur, 'bailleur', 60),
      financement: texte(d.financement, 'financement', 120),
      montant: entier(d.montant, 'montant', 1, 1e13),
      recu: dansFenetre(date(d.recu, 'date de réception'), 'date de réception')
    };
    if (!/^\d{4}-\d{4}$/.test(propre.numero)) { refus('numéro de dossier invalide.'); }
    ['lieu', 'portefeuille', 'charge', 'transmisPar'].forEach(function (cle) { poser(propre, cle, texteOuRien(d[cle], cle, 80)); });
    ['objet', 'financementNote', 'projetNote'].forEach(function (cle) { poser(propre, cle, texteOuRien(d[cle], cle, 200)); });
    poser(propre, 'facture', dansFenetre(dateOuRien(d.facture, 'date de facture'), 'date de facture'));
    if (d.decide !== undefined && d.decide !== null) {
      propre.decide = dansFenetre(date(d.decide, 'date de décision'), 'date de décision');
      if (propre.decide < propre.recu) { refus('décision avant la réception.'); }
      propre.decision = parmi(d.decision, ['vise', 'differe', 'rejete'], 'décision');
      poser(propre, 'motif', texteOuRien(d.motif, 'motif', 500));
      if (d.delaiVisa !== undefined && d.delaiVisa !== null) { propre.delaiVisa = entier(d.delaiVisa, 'délai du visa', 1, 60); }
    }
    if (d.pieces !== undefined) {
      propre.pieces = liste(d.pieces, 'pièces', 20).map(function (p) {
        objet(p, 'pièce');
        return { nom: texte(p.nom, 'nom de pièce', 120), date: dansFenetre(dateOuRien(p.date, 'date de pièce'), 'date de pièce') || null };
      });
    }
    return propre;
  }

  /** Reconstruit un état sûr à partir d'une valeur quelconque, ou lève une erreur. */
  function valider(brut) {
    objet(brut, 'jeu de données');
    sansCleInterdite(brut, 0);
    if (brut.version !== DGF.VERSION_JEU) { refus('version du jeu inconnue.'); }
    var circuit = objet(brut.circuit, 'circuit');
    var visa = objet(objet(brut.regles, 'règles').visa, 'règle du visa');
    var personnes = objet(brut.personnes, 'personnes');
    var bornes = DGF.moteur.BORNES;
    var origineJeu = date(brut.dateOrigine, 'date d\'origine');
    fenetre = { debut: dates.ajouterJours(origineJeu, -bornes.FENETRE_JOURS), fin: dates.ajouterJours(origineJeu, bornes.FENETRE_JOURS) };
    if (!dates.estDate(fenetre.debut) || !dates.estDate(fenetre.fin)) { refus('date d\'origine hors limites.'); }
    var etat = {
      version: DGF.VERSION_JEU,
      dateOrigine: date(brut.dateOrigine, 'date d\'origine'),
      dateSimulee: date(brut.dateSimulee, 'date simulée'),
      feries: liste(brut.feries, 'jours fériés', 200).map(function (f) { return date(f, 'jour férié'); }),
      circuit: {
        cible: entier(circuit.cible, 'cible du circuit', 1, bornes.ETAPES_MAX * bornes.DELAI_MAX),
        etapes: liste(circuit.etapes, 'étapes', bornes.ETAPES_MAX).map(function (e) {
          objet(e, 'étape');
          return {
            cle: parmi(e.cle, ['transmission', 'visa', 'signature', 'paiement'], 'clé d\'étape'),
            acteur: texte(e.acteur, 'acteur', 80),
            geste: texte(e.geste, 'geste', 120),
            icone: parmi(e.icone, ['send', 'stamp', 'file-text', 'hand-coins'], 'icône'),
            delai: entier(e.delai, 'délai', 1, bornes.DELAI_MAX)
          };
        })
      },
      regles: {
        visa: {
          relanceJour: entier(visa.relanceJour, 'jour de relance', 1, 30),
          escaladeJour: entier(visa.escaladeJour, 'jour d\'escalade', 1, 30),
          relanceMessage: texte(visa.relanceMessage, 'message de relance', 500),
          escaladeMessage: texte(visa.escaladeMessage, 'message d\'escalade', 500)
        }
      },
      personnes: {
        controleur: texte(personnes.controleur, 'contrôleur', 80),
        dg: texte(personnes.dg, 'Direction générale', 80)
      },
      prorogationsADecider: entier(brut.prorogationsADecider, 'prorogations', 0, 99),
      dossiers: liste(brut.dossiers, 'dossiers', 500).map(validerDossier),
      autresEnvois: liste(brut.autresEnvois, 'autres envois', 500).map(function (a) {
        objet(a, 'envoi');
        return { date: dansFenetre(date(a.date, 'date d\'envoi'), 'date d\'envoi'), titre: texte(a.titre, 'titre d\'envoi', 200), texte: texte(a.texte, 'texte d\'envoi', 500) };
      }),
      notifications: liste(brut.notifications, 'notifications', 5000).map(function (n) {
        objet(n, 'notification');
        return {
          date: dansFenetre(date(n.date, 'date de notification'), 'date de notification'),
          type: parmi(n.type, ['relance', 'escalade'], 'type de notification'),
          regle: parmi(n.regle, ['visa'], 'règle'),
          dossier: texte(n.dossier, 'dossier notifié', 20),
          destinataire: parmi(n.destinataire, ['controleur', 'dg'], 'destinataire'),
          canal: parmi(n.canal, ['sms'], 'canal'),
          jour: entier(n.jour, 'jour', 0, bornes.JOUR_MAX),
          message: texte(n.message, 'message', 600)
        };
      })
    };
    if (etat.dateSimulee < etat.dateOrigine || etat.dateSimulee > fenetre.fin) { refus('date simulée hors de la période de démonstration.'); }
    if (etat.dossiers.some(function (d) { return d.decide && d.decide > etat.dateSimulee; })) { refus('décision postérieure à la date simulée.'); }
    if (etat.notifications.some(function (n) { return n.date > etat.dateSimulee; })) { refus('notification postérieure à la date simulée.'); }
    if (etat.regles.visa.escaladeJour <= etat.regles.visa.relanceJour) { refus('escalade avant la relance.'); }
    if (!etat.circuit.etapes.some(function (e) { return e.cle === 'visa'; })) { refus('étape de visa absente.'); }
    var numeros = {};
    etat.dossiers.forEach(function (d) {
      if (numeros['n' + d.numero]) { refus('dossier en double.'); }
      numeros['n' + d.numero] = true;
    });
    etat.notifications.forEach(function (n) {
      if (!numeros['n' + n.dossier]) { refus('notification sans dossier.'); }
    });
    return etat;
  }

  function origine() { return DGF.moteur.rejouer(DGF.jeuInitial()); }

  function magasin() {
    try { return racine.localStorage || null; } catch (erreur) { return null; }
  }

  /** État courant. Stockage absent, illisible ou invalide : on repart du jeu d'origine. */
  function charger() {
    var m = magasin();
    var brut = null;
    try { brut = m ? m.getItem(CLE) : memoire; } catch (erreur) { brut = memoire; }
    if (brut) {
      try { repli = false; return valider(JSON.parse(brut)); } catch (erreur) { repli = true; /* état illisible : jeu d'origine, signalé à l'écran */ }
    }
    return origine();
  }

  /** Enregistre l'état. Renvoie false si le navigateur refuse l'écriture (l'état reste en mémoire). */
  function enregistrer(etat) {
    var texteEtat = JSON.stringify(etat);
    memoire = texteEtat;
    var m = magasin();
    if (!m) { return false; }
    try { m.setItem(CLE, texteEtat); return true; } catch (erreur) { return false; }
  }

  function reinitialiser() {
    var etat = origine();
    enregistrer(etat);
    return etat;
  }

  function exporter(etat) { return JSON.stringify(etat, null, 2); }

  /** Lit le texte d'un fichier exporté. Lève une erreur lisible s'il n'est pas conforme. */
  function importer(texteFichier) {
    if (typeof texteFichier !== 'string' || texteFichier.length > TAILLE_MAX) { refus('fichier trop volumineux.'); }
    var brut;
    try { brut = JSON.parse(texteFichier); } catch (erreur) { refus('ce n\'est pas un fichier JSON.'); }
    /* Rattrapage à la date simulée seulement : un dossier importé déjà au-delà d'un seuil reçoit son envoi,
       et l'historique d'un état exporté n'est jamais réécrit. */
    var etat = valider(brut);
    DGF.moteur.appliquerRegles(etat, etat.dateSimulee);
    enregistrer(etat);
    return etat;
  }

  DGF.stockage = {
    CLE: CLE,
    /** Vrai si le dernier état lu était illisible et a été remplacé par le jeu d'origine. */
    repliSurOrigine: function () { return repli; },
    TAILLE_MAX: TAILLE_MAX,
    valider: valider,
    charger: charger,
    enregistrer: enregistrer,
    reinitialiser: reinitialiser,
    exporter: exporter,
    importer: importer
  };
})(typeof window !== 'undefined' ? window : globalThis);
