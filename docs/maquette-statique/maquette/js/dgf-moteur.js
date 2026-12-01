/* Moteur du POC : situation des dossiers, relances, escalades, décisions, temps simulé.
   Aucun accès au DOM ni au stockage : toutes les fonctions reçoivent l'état et le modifient.
   Les seuils viennent toujours de l'état (règles et circuit), jamais du code. */
(function (racine) {
  'use strict';
  var DGF = racine.DGF = racine.DGF || {};
  var dates = DGF.dates;

  var DECISIONS = ['vise', 'differe', 'rejete'];
  var MOTIF_MAX = 500;
  var JOURS_MAX = 60;
  /* Bornes partagées avec le contrôle des fichiers importés (dgf-stockage.js). */
  var BORNES = { FENETRE_JOURS: 730, ETAPES_MAX: 12, DELAI_MAX: JOURS_MAX, JOUR_MAX: 1500 };

  /** Dernière date simulée permise : la démonstration reste à deux ans de son origine. */
  function dateLimite(etat) { return dates.ajouterJours(etat.dateOrigine, BORNES.FENETRE_JOURS); }

  function etapeVisa(etat) {
    for (var i = 0; i < etat.circuit.etapes.length; i += 1) {
      if (etat.circuit.etapes[i].cle === 'visa') { return etat.circuit.etapes[i]; }
    }
    throw new Error('Le circuit n\'a pas d\'étape de visa.');
  }

  function dossier(etat, numero) {
    for (var i = 0; i < etat.dossiers.length; i += 1) {
      if (etat.dossiers[i].numero === numero) { return etat.dossiers[i]; }
    }
    return null;
  }

  function envois(etat, numero, type) {
    return etat.notifications.filter(function (n) {
      return n.dossier === numero && (!type || n.type === type);
    });
  }

  /** Situation d'un dossier à l'étape du visa, à la date simulée ou à sa date de décision. */
  function situation(etat, d) {
    /* Un dossier décidé garde le délai en vigueur le jour de sa décision. */
    var delai = d.decide && d.delaiVisa ? d.delaiVisa : etapeVisa(etat).delai;
    var fin = d.decide || etat.dateSimulee;
    var jours = dates.joursOuvresEntre(d.recu, fin, etat.feries);
    var relances = envois(etat, d.numero, 'relance');
    var escalades = envois(etat, d.numero, 'escalade');
    return {
      delai: delai,
      jours: jours,
      attendu: dates.ajouterJoursOuvres(d.recu, delai, etat.feries),
      retard: Math.max(0, jours - delai),
      restants: Math.max(0, delai - jours),
      enRetard: jours > delai,
      enCours: !d.decide,
      relance: relances.length ? relances[0] : null,
      escalade: escalades.length ? escalades[0] : null
    };
  }

  function composer(modele, valeurs) {
    return modele
      .split('{numéro}').join(valeurs.numero)
      .split('{projet}').join(valeurs.projet)
      .split('{délai}').join(String(valeurs.delai))
      .split('{jours restants}').join(String(valeurs.restants))
      .split('{jours}').join(String(valeurs.jours))
      /* Accord du mot « jour » avec le nombre qui le précède. */
      .replace(/(\d+) jours?(?![a-zà-ÿ])/g, function (tout, n) { return n + (Number(n) > 1 ? ' jours' : ' jour'); });
  }

  /** Envoie les relances et escalades dues à la date donnée. Renvoie les nouveaux envois. */
  function appliquerRegles(etat, date) {
    var regle = etat.regles.visa;
    var delai = etapeVisa(etat).delai;
    var nouveaux = [];
    /* Index des envois déjà partis : un dossier relancé et escaladé ne coûte plus rien. */
    var partis = Object.create(null);
    etat.notifications.forEach(function (n) { partis[n.type + ' ' + n.dossier] = true; });
    etat.dossiers.forEach(function (d) {
      if (d.recu >= date || (d.decide && d.decide <= date)) { return; }
      if (partis['relance ' + d.numero] && partis['escalade ' + d.numero]) { return; }
      var jours = dates.joursOuvresEntre(d.recu, date, etat.feries);
      var valeurs = { numero: d.numero, projet: d.projet, delai: delai, jours: jours, restants: Math.max(0, delai - jours) };
      [
        { type: 'relance', seuil: regle.relanceJour, destinataire: 'controleur', modele: regle.relanceMessage },
        { type: 'escalade', seuil: regle.escaladeJour, destinataire: 'dg', modele: regle.escaladeMessage }
      ].forEach(function (envoi) {
        if (jours < envoi.seuil || partis[envoi.type + ' ' + d.numero]) { return; }
        var notification = {
          date: date, type: envoi.type, regle: 'visa', dossier: d.numero,
          destinataire: envoi.destinataire, canal: 'sms', jour: jours,
          message: composer(envoi.modele, valeurs)
        };
        etat.notifications.push(notification);
        partis[envoi.type + ' ' + d.numero] = true;
        nouveaux.push(notification);
      });
    });
    return nouveaux;
  }

  /** Message et date qu'un modèle donnerait pour un dossier, au jour donné de l'étape. Rien n'est envoyé. */
  function apercu(etat, modele, numero, jour) {
    var d = dossier(etat, numero);
    if (!d) { return null; }
    var delai = etapeVisa(etat).delai;
    return {
      date: dates.ajouterJoursOuvres(d.recu, jour, etat.feries),
      message: composer(String(modele).slice(0, MOTIF_MAX), { numero: d.numero, projet: d.projet, delai: delai, jours: jour, restants: Math.max(0, delai - jour) })
    };
  }

  /** Rejoue les règles jour après jour, du premier dossier reçu jusqu'à la date simulée. */
  function rejouer(etat) {
    var debut = etat.dossiers.reduce(function (min, d) { return d.recu < min ? d.recu : min; }, etat.dateSimulee);
    for (var date = debut; date <= etat.dateSimulee; date = dates.ajouterJours(date, 1)) {
      if (dates.estOuvre(date, etat.feries)) { appliquerRegles(etat, date); }
    }
    return etat;
  }

  /** Avance de n jours ouvrés. Renvoie les envois partis en chemin. */
  function avancer(etat, n) {
    if (!Number.isInteger(n) || n < 1 || n > JOURS_MAX) { throw new Error('Nombre de jours invalide.'); }
    var nouveaux = [];
    if (dates.ajouterJoursOuvres(etat.dateSimulee, n, etat.feries) > dateLimite(etat)) {
      throw new Error('La démonstration ne va pas au-delà du ' + dates.complet(dateLimite(etat)) + '.');
    }
    for (var i = 0; i < n; i += 1) {
      etat.dateSimulee = dates.ajouterJoursOuvres(etat.dateSimulee, 1, etat.feries);
      nouveaux = nouveaux.concat(appliquerRegles(etat, etat.dateSimulee));
    }
    return nouveaux;
  }

  /** Place la date simulée. Vers le passé : les envois et décisions postérieurs sont défaits. */
  function allerA(etat, date) {
    if (!dates.estDate(date)) { throw new Error('Date invalide.'); }
    if (date < etat.dateOrigine || date > dateLimite(etat)) {
      throw new Error('Choisissez une date du ' + dates.complet(etat.dateOrigine) + ' au ' + dates.complet(dateLimite(etat)) + '.');
    }
    var nouveaux = [];
    if (date < etat.dateSimulee) {
      etat.dateSimulee = date;
      etat.notifications = etat.notifications.filter(function (n) { return n.date <= date; });
      etat.dossiers.forEach(function (d) {
        if (d.decide && d.decide > date) { delete d.decide; delete d.decision; delete d.motif; delete d.delaiVisa; }
      });
      return nouveaux;
    }
    while (etat.dateSimulee < date) {
      etat.dateSimulee = dates.ajouterJours(etat.dateSimulee, 1);
      if (dates.estOuvre(etat.dateSimulee, etat.feries)) {
        nouveaux = nouveaux.concat(appliquerRegles(etat, etat.dateSimulee));
      }
    }
    return nouveaux;
  }

  /** Décision du contrôleur financier. Motif obligatoire pour différer ou rejeter. */
  function decider(etat, numero, decision, motif) {
    var d = dossier(etat, numero);
    if (!d) { throw new Error('Dossier inconnu.'); }
    if (d.decide) { throw new Error('Ce dossier a déjà reçu une décision.'); }
    if (DECISIONS.indexOf(decision) === -1) { throw new Error('Décision inconnue.'); }
    var texte = typeof motif === 'string' ? motif.trim().slice(0, MOTIF_MAX) : '';
    if (decision !== 'vise' && !texte) { throw new Error('Le motif est obligatoire.'); }
    d.decide = etat.dateSimulee;
    d.decision = decision;
    d.delaiVisa = etapeVisa(etat).delai;
    if (texte && decision !== 'vise') { d.motif = texte; }
    return d;
  }

  function entier(valeur, min, max, nom) {
    var n = Number(valeur);
    if (!Number.isInteger(n) || n < min || n > max) {
      throw new Error(nom + ' : un nombre entier de ' + min + ' à ' + max + ' est attendu.');
    }
    return n;
  }

  /** Enregistre la règle du visa, puis envoie aussitôt ce qui devient dû. */
  function enregistrerRegleVisa(etat, saisie) {
    var relance = entier(saisie.relanceJour, 1, 30, 'Jour de la relance');
    var escalade = entier(saisie.escaladeJour, 1, 30, 'Jour de l\'escalade');
    if (escalade <= relance) { throw new Error('L\'escalade doit venir après la relance.'); }
    etat.regles.visa.relanceJour = relance;
    etat.regles.visa.escaladeJour = escalade;
    ['relanceMessage', 'escaladeMessage'].forEach(function (cle) {
      if (typeof saisie[cle] === 'string' && saisie[cle].trim()) {
        etat.regles.visa[cle] = saisie[cle].trim().slice(0, MOTIF_MAX);
      }
    });
    return appliquerRegles(etat, etat.dateSimulee);
  }

  /** Enregistre les délais des étapes du circuit, dans l'ordre des étapes. */
  function enregistrerDelais(etat, delais) {
    if (!Array.isArray(delais) || delais.length !== etat.circuit.etapes.length) { throw new Error('Délais incomplets.'); }
    var valeurs = delais.map(function (v, i) { return entier(v, 1, JOURS_MAX, 'Délai de l\'étape ' + (i + 1)); });
    var ancien = etapeVisa(etat).delai;
    etat.dossiers.forEach(function (d) { if (d.decide && !d.delaiVisa) { d.delaiVisa = ancien; } });
    etat.circuit.etapes.forEach(function (etape, i) { etape.delai = valeurs[i]; });
    /* La cible du circuit est la somme des délais des étapes. */
    etat.circuit.cible = valeurs.reduce(function (somme, v) { return somme + v; }, 0);
    return appliquerRegles(etat, etat.dateSimulee);
  }

  /** Dossiers qui attendent le visa, du plus en retard au moins avancé. */
  function aViser(etat) {
    return etat.dossiers
      .filter(function (d) { return !d.decide && d.recu <= etat.dateSimulee; })
      .map(function (d) { return { dossier: d, situation: situation(etat, d) }; })
      .sort(function (a, b) { return b.situation.jours - a.situation.jours || (a.dossier.numero < b.dossier.numero ? -1 : 1); });
  }

  /** Dossiers décidés, de la décision la plus récente à la plus ancienne. */
  function traites(etat) {
    return etat.dossiers
      .filter(function (d) { return !!d.decide; })
      .map(function (d) { return { dossier: d, situation: situation(etat, d) }; })
      .sort(function (a, b) {
        if (a.dossier.decide !== b.dossier.decide) { return a.dossier.decide < b.dossier.decide ? 1 : -1; }
        return a.dossier.recu < b.dossier.recu ? 1 : -1;
      });
  }

  /** Escalades encore ouvertes : dossier escaladé et toujours sans décision. */
  function escaladesOuvertes(etat) {
    return aViser(etat).filter(function (ligne) { return !!ligne.situation.escalade; });
  }

  /** Circuit complet d'un dossier : jours passés par étape et fin prévue. */
  function circuit(etat, d) {
    var s = situation(etat, d);
    var etapes = etat.circuit.etapes;
    var rangVisa = etapes.indexOf(etapeVisa(etat));
    var passes = etapes.map(function (etape, i) {
      if (i < rangVisa) { return i === 0 && d.facture ? dates.joursOuvresEntre(d.facture, d.recu, etat.feries) : 0; }
      return i === rangVisa ? s.jours : 0;
    });
    var fin = d.decide || etat.dateSimulee;
    var depuisFacture = d.facture ? dates.joursOuvresEntre(d.facture, fin, etat.feries) : s.jours;
    var reste = etapes.slice(rangVisa + 1).reduce(function (somme, etape) { return somme + etape.delai; }, 0);
    return {
      rangVisa: rangVisa,
      passes: passes,
      depuisFacture: depuisFacture,
      finPrevue: depuisFacture + reste,
      cible: etat.circuit.cible
    };
  }

  /** Nombre d'alertes de la cloche pour les profils que le moteur couvre ; null sinon. */
  function alertes(etat, profil) {
    if (profil === 'controleur') {
      return aViser(etat).filter(function (ligne) { return ligne.situation.enRetard; }).length;
    }
    if (profil === 'dg') { return escaladesOuvertes(etat).length + etat.prorogationsADecider; }
    return null;
  }

  DGF.moteur = {
    DECISIONS: DECISIONS,
    BORNES: BORNES,
    dateLimite: dateLimite,
    etapeVisa: etapeVisa,
    dossier: dossier,
    situation: situation,
    appliquerRegles: appliquerRegles,
    apercu: apercu,
    rejouer: rejouer,
    avancer: avancer,
    allerA: allerA,
    decider: decider,
    enregistrerRegleVisa: enregistrerRegleVisa,
    enregistrerDelais: enregistrerDelais,
    aViser: aViser,
    traites: traites,
    escaladesOuvertes: escaladesOuvertes,
    circuit: circuit,
    alertes: alertes
  };
})(typeof window !== 'undefined' ? window : globalThis);
