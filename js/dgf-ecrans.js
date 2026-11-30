/* Liaison des écrans : lit l'état, remplit les ancres data-dgf, branche les boutons.
   Règles : jamais de innerHTML, uniquement textContent et createElement ;
   aucune adresse ni classe ne vient des données. */
(function (racine) {
  'use strict';
  var DGF = racine.DGF;
  var dates = DGF.dates;
  var moteur = DGF.moteur;
  var stockage = DGF.stockage;
  var document = racine.document;

  var fichier = racine.location.pathname.split('/').pop() || '';
  var sombre = /-sombre\.html$/.test(fichier);
  var page = fichier.replace(/(-sombre)?\.html$/, '');
  var profil = page.split('-')[0];
  var NUMERO = /^\d{4}-\d{4}$/;
  var PROJET = /^\d{1,2}$/;
  var DOSSIER_PAR_DEFAUT = '2026-0412';
  var PROJET_EXEMPLE = 2;
  var PROROGATION_EXEMPLE = 3;
  var vous = profil === 'controleur';
  var parametres = new racine.URLSearchParams(racine.location.search);
  var BAILLEURS = ['Banque mondiale', 'BAD', 'AFD', 'BOAD', 'BIDC', 'BID', 'KfW', 'JICA', 'Eximbank Chine'];
  var PORTEFEUILLES = ['Afrique', 'Europe', 'Asie', 'Amériques'];
  var LISTE_DOSSIERS = { charge: 'charge-dossiers', dg: 'dg-accueil', responsable: 'responsable-alertes', ugp: 'ugp-dossiers', controleur: 'controleur-accueil' };
  var LISTE_PROJETS = { charge: 'charge-projets', dg: 'dg-projets', responsable: 'responsable-projets', ugp: 'ugp-accueil' };
  var ONGLETS = { financements: 'fp-o1', ptba: 'fp-o5', sigobe: 'fp-o2', conditions: 'fp-o3', dossiers: 'fp-o4',
    decaissements: 'fj-o6', marches: 'fj-o7', echeances: 'fj-o8', visites: 'fj-o9', historique: 'fj-o10' };
  var EXTRAIT_JOURNAL = 6;
  var DECISIONS = {
    vise: { nom: 'Visé', phrase: 'Dossier visé', suite: 'Le coordonnateur d\'UGP est prévenu ; le dossier passe à sa signature.' },
    differe: { nom: 'Différé', phrase: 'Dossier différé', suite: 'Le dossier est retourné à l\'UGP avec votre motif.' },
    rejete: { nom: 'Rejeté', phrase: 'Dossier rejeté', suite: 'Le dossier est retourné à l\'UGP avec votre motif.' }
  };

  var etat = stockage.charger();

  /* ---------- petits outils du DOM ---------- */

  function ajouter(noeud, contenu) {
    if (contenu === null || contenu === undefined || contenu === false) { return; }
    if (Array.isArray(contenu)) { contenu.forEach(function (c) { ajouter(noeud, c); }); return; }
    noeud.appendChild(typeof contenu === 'object' ? contenu : document.createTextNode(String(contenu)));
  }
  function el(balise, classe, contenu) {
    var noeud = document.createElement(balise);
    if (classe) { noeud.className = classe; }
    ajouter(noeud, contenu);
    return noeud;
  }
  function remplir(noeud, contenu) {
    if (!noeud) { return; }
    while (noeud.firstChild) { noeud.removeChild(noeud.firstChild); }
    ajouter(noeud, contenu);
  }
  function ancre(nom, depuis) { return (depuis || document).querySelector('[data-dgf="' + nom + '"]'); }
  function ancres(nom) { return Array.prototype.slice.call(document.querySelectorAll('[data-dgf="' + nom + '"]')); }
  function icone(nom, classes) {
    var noeud = el('span', 'icone ' + (classes ? classes + ' ' : '') + 'i-' + nom);
    noeud.setAttribute('aria-hidden', 'true');
    return noeud;
  }
  function ico(nom, orange) {
    var noeud = el('span', orange ? 'ico orange' : 'ico', icone(nom));
    noeud.setAttribute('aria-hidden', 'true');
    return noeud;
  }
  function adresse(nomPage, numero) {
    return nomPage + (sombre ? '-sombre' : '') + '.html' + (numero ? '?n=' + encodeURIComponent(numero) : '');
  }
  function lien(href, classe, contenu) {
    var a = el('a', classe, contenu);
    a.setAttribute('href', href);
    return a;
  }
  function horodate(iso) {
    var t = el('time', '', dates.complet(iso));
    t.setAttribute('datetime', iso);
    return t;
  }
  function simulation() { return el('span', 'simulation', 'SMS simulé'); }

  /* ---------- mise en mots ---------- */

  function milliers(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function fcfa(n) { return milliers(n) + ' FCFA'; }
  function decimale(n) {
    var texte = (Math.round(n * 10) / 10).toFixed(1);
    var morceaux = texte.split('.');
    return milliers(morceaux[0]) + (morceaux[1] === '0' ? '' : ',' + morceaux[1]);
  }
  function pluriel(n, mot) { return n + ' ' + mot + (n > 1 ? 's' : ''); }
  function joursOuvres(n) { return n + (n > 1 ? ' jours ouvrés' : ' jour ouvré'); }

  /* ---------- cloisonnement : ce que le profil a le droit d'ouvrir ---------- */

  function projetNomme(nom) { return DGF.projets.filter(function (p) { return p.nom === nom; })[0] || null; }
  /** Le chargé de suivi ne voit que son portefeuille, le coordonnateur d'UGP que son projet. */
  function projetVisible(p) {
    if (!p) { return false; }
    if (profil === 'charge') { return p.suiviCharge === true; }
    if (profil === 'ugp') { return p.suiviUgp === true; }
    return profil === 'dg' || profil === 'responsable';
  }
  function dossierVisible(d) {
    return profil === 'controleur' || profil === 'dg' || profil === 'responsable' || projetVisible(projetNomme(d.projet));
  }
  /** Dossier demandé par l'adresse, ou null s'il est inconnu ou hors du périmètre du profil. Jamais de repli sur un autre dossier. */
  function numeroDemande() {
    var n = parametres.get('n');
    if (n === null) { n = DOSSIER_PAR_DEFAUT; }
    var d = NUMERO.test(n) ? moteur.dossier(etat, n) : null;
    return d && dossierVisible(d) ? d : null;
  }
  /** Projet demandé par l'adresse : undefined sans paramètre, null si inconnu ou hors périmètre. */
  function projetDemande() {
    var brut = parametres.get('p');
    if (brut === null) { return undefined; }
    var p = PROJET.test(brut) ? DGF.projets.filter(function (x) { return x.n === Number(brut); })[0] : null;
    return p && projetVisible(p) ? p : null;
  }
  function adresseProjet(n, onglet) {
    return profil + '-fiche-projet' + (sombre ? '-sombre' : '') + '.html?p=' + encodeURIComponent(n) + (onglet ? '#' + onglet : '');
  }
  function lienProjet(nom) {
    var p = projetNomme(nom);
    return p && LISTE_PROJETS[profil] && projetVisible(p) ? lien(adresseProjet(p.n), '', nom) : nom;
  }
  /** Remplace le corps de l'écran par un message et un lien de retour : rien de l'élément refusé n'est affiché. */
  function refuser(titre, message, retour, libelle) {
    var principal = document.querySelector('main.contenu');
    if (!principal) { return; }
    var tete = principal.querySelector('.entete-page');
    document.title = titre + ' · Suivi des projets DGF';
    Array.prototype.slice.call(principal.children).forEach(function (n) { if (n !== tete) { principal.removeChild(n); } });
    Array.prototype.slice.call(principal.querySelectorAll('.entete-page .boutons, .entete-page-carte')).forEach(function (n) { n.parentNode.removeChild(n); });
    remplir(principal.querySelector('.titre-page'), titre);
    remplir(principal.querySelector('.sous-titre'), 'Situation au ' + dates.complet(etat.dateSimulee) + '.');
    principal.appendChild(el('p', 'fp-alerte', [ico('triangle-alert', true), el('span', '', message), lien(adresse(retour), 'bouton', libelle)]));
  }
  var minuterieAvis = null;
  /** Message non modal en bas d'écran, pour les actions simulées. */
  function avis(message) {
    var zone = document.getElementById('dgf-avis');
    if (!zone) {
      zone = el('div', 'avis-demo');
      zone.id = 'dgf-avis';
      zone.setAttribute('role', 'status');
      document.body.appendChild(zone);
    }
    zone.textContent = message;
    zone.classList.add('avis-visible');
    racine.clearTimeout(minuterieAvis);
    minuterieAvis = racine.setTimeout(function () { zone.classList.remove('avis-visible'); }, 5000);
  }
  function resumeEnvois(nouveaux) {
    var jour = dates.court(etat.dateSimulee);
    if (!nouveaux.length) { return jour + ' : aucun nouvel envoi'; }
    /* Cloisonnement : seuls les envois des dossiers du périmètre du profil sont nommés. */
    var visibles = nouveaux.filter(function (n) {
      var d = moteur.dossier(etat, n.dossier);
      return !!d && dossierVisible(d);
    });
    var autres = nouveaux.length - visibles.length;
    var parties = visibles.map(function (n) {
      return (n.type === 'relance' ? 'relance' : 'escalade') + ' n° ' + n.dossier;
    });
    if (autres) { parties.push(pluriel(autres, 'envoi') + ' hors de votre périmètre'); }
    return jour + ' : ' + parties.join(', ');
  }

  /* ---------- en-tête et ancres communes ---------- */

  function annoncer(message) { var zone = ancre('annonce'); if (zone && message) { zone.textContent = message; zone.setAttribute('title', message); } }

  function enregistrer() {
    if (!stockage.enregistrer(etat)) {
      annoncer('Ce navigateur n\'enregistre pas les saisies : elles seront perdues en changeant d\'écran');
    }
  }

  function entete() {
    var date = ancre('date-simulee') || ancre('date-profils');
    if (date) { date.textContent = dates.enLettres(etat.dateSimulee); }
    var n = moteur.alertes(etat, profil);
    var cloche = ancre('cloche');
    if (cloche && n !== null) {
      cloche.setAttribute('aria-label', n + (n > 1 ? ' alertes ouvertes' : ' alerte ouverte'));
      var pastille = cloche.querySelector('.pastille');
      if (n && !pastille) {
        pastille = el('span', 'pastille');
        pastille.setAttribute('aria-hidden', 'true');
        cloche.appendChild(pastille);
      }
      if (pastille && !n) { cloche.removeChild(pastille); } else if (pastille) { pastille.textContent = n; }
    }
    var compte = document.querySelector('.menu .compte');
    if (compte && n !== null) { compte.textContent = profil === 'controleur' ? moteur.aViser(etat).length : n; }
  }

  function communes() {
    var visa = etat.regles.visa;
    ancres('date').forEach(function (a) { a.textContent = dates.complet(etat.dateSimulee); });
    ancres('delai').forEach(function (a) { a.textContent = joursOuvres(moteur.etapeVisa(etat).delai); });
    ancres('relance-jour').forEach(function (a) { a.textContent = visa.relanceJour; });
    ancres('escalade-jour').forEach(function (a) { a.textContent = visa.escaladeJour; });
    ancres('cible').forEach(function (a) { a.textContent = joursOuvres(etat.circuit.cible); });
  }

  /* ---------- contrôleur financier : dossiers à viser ---------- */

  function texteRelances(s) {
    if (!s.relance) { return 'Aucune relance pour l\'instant'; }
    var texte = 'Relance reçue le ' + dates.court(s.relance.date) + ', au jour ' + s.relance.jour + '. ';
    texte += s.escalade
      ? 'Escalade à la Direction générale le ' + dates.court(s.escalade.date) + ', au jour ' + s.escalade.jour + '.'
      : 'Escalade à la Direction générale au jour ' + etat.regles.visa.escaladeJour + ' sans visa.';
    return [texte, simulation()];
  }

  function ligneAViser(ligne, principal) {
    var d = ligne.dossier;
    var s = ligne.situation;
    var fiche = adresse('controleur-fiche-dossier', d.numero);
    var jours = s.enRetard
      ? el('p', 'bloque-jours', ['+ ' + s.retard + ' j', el('small', '', 'de retard')])
      : el('p', 'bloque-jours ' + (s.restants <= 2 ? 'attente' : 'calme'), [s.restants + ' j', el('small', '', s.restants > 1 ? 'restants' : 'restant')]);
    return el('li', 'blocage', [
      el('p', 'blocage-nom', [
        ico('file-text', s.enRetard),
        lien(fiche, '', 'Dossier n° ' + d.numero),
        el('small', '', [d.projet + (d.lieu && d.projet.indexOf(d.lieu) === -1 ? ', ' + d.lieu : ''), el('br'), fcfa(d.montant) + ', financement ' + d.bailleur])
      ]),
      el('p', 'blocage-ou', [
        'Reçu le ' + dates.court(d.recu) + ', visa attendu le ', el('strong', '', dates.court(s.attendu)),
        el('small', '', texteRelances(s))
      ]),
      jours,
      el('div', 'blocage-action', [
        lien(fiche, principal ? 'bouton bouton-principal' : 'bouton', [icone('stamp', 'icone-petite'), 'Ouvrir le dossier']),
        el('small', '', 'Jour ' + s.jours + ' sur ' + s.delai + ' accordés')
      ])
    ]);
  }

  function panneau(nom, intro, lignes) {
    var zone = ancre(nom);
    if (!zone) { return; }
    remplir(zone.querySelector('p'), intro);
    remplir(zone.querySelector('ul'), lignes);
  }

  function controleurAccueil() {
    var lignes = moteur.aViser(etat);
    var retard = lignes.filter(function (l) { return l.situation.enRetard; });
    var delai = lignes.filter(function (l) { return !l.situation.enRetard; });
    var n = lignes.length;
    remplir(ancre('titre'), n === 0 ? 'Aucun dossier n\'attend votre visa'
      : n === 1 ? '1 dossier attend votre visa' : n + ' dossiers attendent votre visa');
    remplir(ancre('n-retard'), retard.length);
    remplir(ancre('n-delai'), delai.length);
    var accordes = joursOuvres(moteur.etapeVisa(etat).delai);
    var prevenue = retard.some(function (l) { return !!l.situation.escalade; });
    var relance = retard.some(function (l) { return !!l.situation.relance; });
    var introRetard = retard.length === 0 ? 'Aucun dossier en retard.'
      : (retard.length === 1 ? 'Ce dossier a dépassé les ' : 'Ces ' + retard.length + ' dossiers ont dépassé les ') + accordes + ' accordés.'
        + (relance ? ' Vous avez été relancé par SMS' + (prevenue ? ' et la Direction générale a été prévenue.' : '.') : '');
    var introDelai = delai.length === 0 ? 'Aucun dossier dans le délai.'
      : (delai.length === 1 ? 'Ce dossier est encore dans le délai.' : 'Ces ' + delai.length + ' dossiers sont encore dans le délai.')
        + ' Une relance vous sera envoyée par SMS au jour ' + etat.regles.visa.relanceJour + '.';
    panneau('retard', introRetard, retard.map(function (l, i) { return ligneAViser(l, i === 0); }));
    panneau('dans-delai', introDelai, delai.map(function (l, i) { return ligneAViser(l, retard.length === 0 && i === 0); }));
  }

  /* ---------- contrôleur financier : fiche d'un dossier ---------- */

  function repere(titre, valeur, orange, note) {
    return el('div', '', [el('dt', '', titre), el('dd', orange ? 'orange' : '', valeur), el('p', '', note)]);
  }

  function classeJauge(passes, delai) {
    if (passes <= 0) { return 'j-0'; }
    if (passes >= delai) { return 'j-100'; }
    var part = passes / delai;
    return part <= 0.3 ? 'j-20' : part <= 0.5 ? 'j-40' : part <= 0.63 ? 'j-60' : part <= 0.7 ? 'j-66' : 'j-80';
  }

  function etapeCircuit(etape, rang, c, s, d) {
    var passes = c.passes[rang];
    var depasse = passes - etape.delai;
    var classe = 'etape';
    var libelle;
    var note;
    if (rang < c.rangVisa || (rang === c.rangVisa && d.decide)) {
      classe += ' etape-faite pa-etape-faite';
      libelle = 'terminée';
      note = depasse > 0 ? el('span', 'etat etat-retard', 'En retard de ' + pluriel(depasse, 'jour'))
        : el('span', 'etat etat-delais', 'Dans les délais');
      if (rang === c.rangVisa && d.decision !== 'vise') { note = el('span', 'etat etat-neutre', DECISIONS[d.decision].nom); }
    } else if (rang === c.rangVisa) {
      classe += s.enRetard ? ' etape-retard' : '';
      libelle = vous ? 'chez vous' : 'en cours';
      note = s.enRetard ? el('span', 'etat etat-retard', 'En retard de ' + pluriel(s.retard, 'jour'))
        : el('span', 'etat etat-delais', 'Dans les délais');
    } else {
      classe += ' etape-avenir pa-etape-avenir';
      libelle = 'à venir';
      note = el('span', 'etat etat-neutre', 'Pas commencée');
    }
    var li = el('li', classe, [
      el('p', 'etape-rang', 'Étape ' + (rang + 1) + ', ' + libelle),
      el('p', 'etape-acteur', [ico(etape.icone, false), etape.acteur]),
      el('p', 'etape-geste', etape.geste),
      el('p', 'etape-jours', [passes + ' ', el('small', '', (passes > 1 ? 'jours' : 'jour') + ' sur ' + etape.delai)]),
      el('div', 'jauge', el('span', classeJauge(passes, etape.delai))),
      el('p', 'etape-note', note)
    ]);
    if (rang === c.rangVisa && !d.decide) { li.setAttribute('aria-current', 'step'); }
    return li;
  }

  function entreeJournal(iso, pictogramme, titre, detail) {
    return el('li', '', [horodate(iso), pictogramme, el('p', '', [titre, el('small', '', detail)])]);
  }

  function journalDossier(d, s) {
    var entrees = [];
    if (d.decide) {
      entrees.push(entreeJournal(d.decide, icone('check', 'vert'), DECISIONS[d.decision].phrase,
        'Par ' + etat.personnes.controleur + ', au jour ' + s.jours + '.' + (d.motif ? ' Motif : ' + d.motif : '')));
    }
    if (s.escalade) {
      entrees.push(entreeJournal(s.escalade.date, icone('triangle-alert', 'rouge'), 'Escalade à la Direction générale',
        ['Jour ' + s.escalade.jour + ' sans visa. Message envoyé à ' + etat.personnes.dg + ', Direction générale.', simulation()]));
    }
    if (s.relance) {
      entrees.push(entreeJournal(s.relance.date, icone('message-square', 'ambre'), vous ? 'Relance reçue' : 'Relance du Contrôle financier',
        ['Jour ' + s.relance.jour + ', à ' + etat.personnes.controleur + ' : « ' + s.relance.message + ' »', simulation()]));
    }
    entrees.push(entreeJournal(d.recu, icone('clock'), 'Dossier reçu par le Contrôle financier',
      'Le délai de ' + joursOuvres(s.delai) + ' commence.'));
    if (d.facture) {
      var attente = dates.joursOuvresEntre(d.facture, d.recu, etat.feries);
      entrees.push(entreeJournal(d.recu, icone('check', 'vert'), 'Mandat et pièces transmis par l\'UGP',
        (d.transmisPar === 'Coordonnateur d\'UGP' ? 'Par le coordonnateur d\'UGP' : 'Par ' + d.transmisPar) + ', ' + pluriel(attente, 'jour') + ' après la facture.'));
      entrees.push(entreeJournal(d.facture, icone('file-text'), 'Facture reçue par l\'UGP', d.objet + '.'));
    }
    return entrees;
  }

  function suiteDecision(d) {
    var suite = DECISIONS[d.decision].suite;
    return vous ? suite : suite.replace('votre motif', 'le motif du Contrôle financier');
  }

  function alerteDossier(d, s, manquante) {
    var fort;
    var suite = '';
    if (d.decide) {
      fort = DECISIONS[d.decision].phrase + ' le ' + dates.complet(d.decide) + '.';
      suite = ' ' + suiteDecision(d) + (d.motif ? ' Motif : ' + d.motif : '');
      return [el('strong', '', fort), suite];
    }
    if (s.enRetard) {
      fort = 'En retard de ' + pluriel(s.retard, 'jour') + '.';
    } else {
      fort = 'Dans le délai.';
      suite = (vous ? ' Il vous reste ' : ' Il reste au Contrôle financier ') + joursOuvres(s.restants) + ', visa attendu le ' + dates.complet(s.attendu) + '.';
    }
    if (s.relance) { suite += (vous ? ' Vous avez reçu une relance le ' : ' Contrôle financier relancé le ') + dates.complet(s.relance.date) + ', au jour ' + s.relance.jour + '.'; }
    if (s.escalade) { suite += ' Le dossier a été signalé à la Direction générale le ' + dates.complet(s.escalade.date) + ', au jour ' + s.escalade.jour + '.'; }
    if (manquante) { suite += ' Une pièce manque : ' + manquante.nom.charAt(0).toLowerCase() + manquante.nom.slice(1) + '.'; }
    return [el('strong', '', fort), suite];
  }

  function ficheDossier() {
    var d = numeroDemande();
    if (!d) {
      refuser('Dossier introuvable', 'Ce dossier n\'existe pas dans le jeu de données ou n\'appartient pas à votre périmètre.',
        LISTE_DOSSIERS[profil], 'Revenir à la liste');
      return;
    }
    var escalade = page === 'dg-decision-escalade';
    var s = moteur.situation(etat, d);
    var c = moteur.circuit(etat, d);
    var pieces = d.pieces || [];
    var manquante = pieces.filter(function (p) { return !p.date; })[0];
    var titre = (escalade ? 'Escalade reçue : dossier n° ' : 'Dossier de dépense n° ') + d.numero;
    document.title = titre + ' · Suivi des projets DGF';
    remplir(ancre('titre'), titre);
    remplir(ancre('sous-titre'), (d.objet ? d.objet + '. ' : '') + 'Projet ' + d.projet + (d.portefeuille ? ', portefeuille ' + d.portefeuille : '') + '. Situation au ' + dates.complet(etat.dateSimulee) + '.');

    var montant = repere('Montant', [decimale(d.montant / 1e6) + ' ', el('small', '', 'millions FCFA')], false, fcfa(d.montant));
    remplir(ancre('reperes'), escalade ? [
      d.decide ? repere('Décision', DECISIONS[d.decision].nom, false, 'Le ' + dates.complet(d.decide))
        : repere('Retard', s.enRetard ? ['+ ' + s.retard + ' ', el('small', '', s.retard > 1 ? 'jours ouvrés' : 'jour ouvré')] : 'Aucun', s.enRetard,
          pluriel(s.jours, 'jour') + ' sur ' + s.delai + ' au Contrôle financier'),
      repere('Ce qui bloque', manquante ? 'Pièce manquante' : d.decide ? 'Rien' : 'Visa non rendu', false, manquante ? manquante.nom : 'Aucune pièce manquante signalée'),
      repere('Chez qui', 'Contrôle financier', false, etat.personnes.controleur + ', depuis le ' + dates.complet(d.recu)),
      montant
    ] : [
      montant,
      repere(d.decide ? 'Traité en' : vous ? 'Chez vous depuis' : 'Au visa depuis', [s.jours + ' ', el('small', '', (s.jours > 1 ? 'jours' : 'jour') + ' sur ' + s.delai)],
        s.enRetard, 'Reçu le ' + dates.complet(d.recu) + ', en jours ouvrés'),
      d.decide
        ? repere('Décision', DECISIONS[d.decision].nom, false, 'Le ' + dates.complet(d.decide))
        : repere('Visa attendu le', dates.court(s.attendu), s.enRetard,
          s.enRetard ? 'Dépassé de ' + joursOuvres(s.retard) : s.restants ? 'Dans ' + joursOuvres(s.restants) : 'Aujourd\'hui'),
      repere('Financement imputé', d.bailleur, false, d.financementNote || (d.financement !== d.bailleur ? d.financement : 'Financement unique du dossier'))
    ]);

    if (escalade && d.numero !== DOSSIER_PAR_DEFAUT) {
      var suites = document.querySelectorAll('.dg-option small');
      remplir(suites[0], etat.personnes.controleur + ' reçoit votre motif, au sujet du dossier n° ' + d.numero + '.');
      remplir(suites[1], 'Le coordonnateur du projet reçoit la demande de la pièce manquante.');
    }
    var alerte = ancre('alerte');
    if (alerte) {
      remplir(alerte.children[1], alerteDossier(d, s, manquante));
      var suiteAlerte = alerte.children[2];
      if (suiteAlerte && escalade && suiteAlerte.tagName === 'A') { suiteAlerte.setAttribute('href', adresse('dg-fiche-dossier', d.numero)); }
      if (suiteAlerte && !escalade && d.decide) { alerte.removeChild(suiteAlerte); }
    }
    remplir(ancre('financement'), d.financement);

    var decision = ancre('decision');
    if (decision && d.decide) {
      remplir(decision.querySelector('.carte-tete p'), 'Décision enregistrée');
      remplir(decision.querySelector('.carte-corps'), el('p', 'cf-aide',
        DECISIONS[d.decision].phrase + ' le ' + dates.complet(d.decide) + ', au jour ' + s.jours + ' sur ' + s.delai + '. '
        + suiteDecision(d) + (d.motif ? ' Motif : ' + d.motif : '')));
    }

    remplir(ancre('pieces-compte'), pieces.length ? pieces.filter(function (p) { return !!p.date; }).length + ' sur ' + pieces.length + ' fournies' : 'Non détaillées dans ce jeu de données');
    remplir(ancre('pieces'), pieces.map(function (p) {
      return el('li', '', [p.date ? icone('check') : icone('triangle-alert', 'manque'), p.nom,
        el('span', '', p.date ? dates.complet(p.date) : 'manquante')]);
    }));

    var transmis = d.transmisPar === 'Coordonnateur d\'UGP' ? 'Le ' + dates.complet(d.recu) : 'Coordonnateur d\'UGP, le ' + dates.complet(d.recu);
    var noteProjet = d.projetNote || d.lieu;
    remplir(ancre('detail'), [
      el('dt', '', 'Montant'), el('dd', '', fcfa(d.montant)),
      d.objet ? [el('dt', '', 'Objet'), el('dd', '', d.objet)] : null,
      el('dt', '', 'Projet'), el('dd', '', [lienProjet(d.projet), noteProjet ? el('small', '', noteProjet) : null]),
      el('dt', '', 'Financement imputé'), el('dd', '', [d.financement, d.financementNote ? el('small', '', d.financementNote) : null]),
      d.transmisPar ? [el('dt', '', 'Transmis par'), el('dd', '', [d.transmisPar, el('small', '', transmis)])] : null
    ]);

    remplir(ancre('circuit'), etat.circuit.etapes.map(function (etape, rang) { return etapeCircuit(etape, rang, c, s, d); }));
    var ecart = c.finPrevue - c.cible;
    remplir(ancre('bilan'), [
      el('span', '', ['Depuis la facture : ', el('strong', '', joursOuvres(c.depuisFacture))]),
      el('span', '', ['Cible du circuit : ', el('strong', '', joursOuvres(c.cible))]),
      el('span', '', ['Fin prévue au rythme actuel : ', ecart > 0
        ? el('strong', 'rouge', pluriel(c.finPrevue, 'jour') + ', soit ' + ecart + ' de trop')
        : el('strong', '', pluriel(c.finPrevue, 'jour') + ', dans la cible')])
    ]);
    remplir(ancre('journal'), journalDossier(d, s));
  }

  function brancherDecision() {
    var carte = ancre('decision');
    if (!carte) { return; }
    function decider(decision) {
      var d = numeroDemande();
      if (!d) { return; }
      var motif = carte.querySelector('.cf-motif');
      try {
        moteur.decider(etat, d.numero, decision, motif ? motif.value : '');
      } catch (erreur) {
        annoncer(erreur.message);
        if (motif && decision !== 'vise') { motif.focus(); }
        return;
      }
      enregistrer();
      rendre(DECISIONS[decision].phrase + ' : n° ' + d.numero);
    }
    var boutons = [['.cf-suite-viser button', 'vise'], ['.cf-b-differer', 'differe'], ['.cf-b-rejeter', 'rejete']];
    boutons.forEach(function (paire) {
      var bouton = carte.querySelector(paire[0]);
      if (bouton) { bouton.addEventListener('click', function () { decider(paire[1]); }); }
    });
  }

  /* ---------- contrôleur financier : dossiers traités ---------- */

  function noteDecision(d, s) {
    if (d.motif) { return d.motif; }
    if (s.relance && s.escalade) { return 'Après la relance du ' + dates.court(s.relance.date) + ' et l\'escalade du ' + dates.court(s.escalade.date); }
    if (s.relance) { return 'Après la relance du ' + dates.court(s.relance.date) + ', au jour ' + s.relance.jour; }
    return null;
  }

  function controleurTraites() {
    var lignes = moteur.traites(etat);
    var vises = lignes.filter(function (l) { return l.dossier.decision === 'vise'; });
    var nombre = function (cle) { return lignes.filter(function (l) { return l.dossier.decision === cle; }).length; };
    var delai = moteur.etapeVisa(etat).delai;
    var tenus = lignes.filter(function (l) { return !l.situation.enRetard; }).length;
    var premier = lignes.reduce(function (min, l) { return l.dossier.recu < min ? l.dossier.recu : min; }, etat.dateSimulee);
    var joursVises = vises.reduce(function (somme, l) { return somme + l.situation.jours; }, 0);
    var montantVise = vises.reduce(function (somme, l) { return somme + l.dossier.montant; }, 0);
    remplir(ancre('titre'), lignes.length > 1 ? 'Vos ' + lignes.length + ' dernières décisions' : 'Votre dernière décision');
    remplir(ancre('reperes'), [
      repere('Dossiers traités', lignes.length, false,
        pluriel(nombre('vise'), 'visé') + ', ' + pluriel(nombre('differe'), 'différé') + ', ' + pluriel(nombre('rejete'), 'rejeté')
        + ', du ' + dates.court(premier) + ' au ' + dates.complet(etat.dateSimulee)),
      repere('Délai moyen de visa', [vises.length ? decimale(joursVises / vises.length) + ' ' : '0 ', el('small', '', lignes.every(function (l) { return l.situation.delai === delai; }) ? 'jours sur ' + delai : 'jours')], false,
        'Jours ouvrés entre réception et visa, divisés par les ' + pluriel(vises.length, 'dossier') + ' visés'),
      repere('Délai tenu', [tenus + ' ', el('small', '', 'sur ' + lignes.length)], false,
        lignes.every(function (l) { return l.situation.delai === delai; })
          ? 'Décisions prises en ' + joursOuvres(delai) + ' ou moins'
          : 'Décisions prises dans le délai en vigueur à leur date'),
      repere('Montant visé', [decimale(montantVise / 1e6) + ' ', el('small', '', 'millions FCFA')], false,
        'Somme des ' + pluriel(vises.length, 'dossier') + ' visés')
    ]);
    remplir(ancre('lignes'), lignes.map(function (l) {
      var d = l.dossier;
      var s = l.situation;
      var note = noteDecision(d, s);
      var entete = el('th', '', [
        lien(adresse('controleur-fiche-dossier', d.numero), '', 'N° ' + d.numero), el('small', '', d.projet)]);
      entete.setAttribute('scope', 'row');
      return el('tr', '', [
        entete,
        el('td', '', [fcfa(d.montant), el('span', 'pa-sous', d.bailleur)]),
        el('td', '', [el('span', d.decision === 'vise' ? 'pa-etat' : 'pa-etat pa-etat-o', DECISIONS[d.decision].nom),
          note ? el('span', 'pa-sous', note) : null]),
        el('td', '', horodate(d.recu)),
        el('td', '', horodate(d.decide)),
        el('td', s.enRetard ? 'en-retard' : '', [pluriel(s.jours, 'jour') + ' sur ' + s.delai,
          el('span', 'pa-sous', s.enRetard ? 'Délai dépassé de ' + pluriel(s.retard, 'jour') : 'Délai tenu')])
      ]);
    }));
  }

  /* ---------- Direction générale : escalades reçues ---------- */

  function dgAccueil() {
    var escalades = moteur.escaladesOuvertes(etat);
    var total = escalades.length + etat.prorogationsADecider;
    remplir(ancre('titre'), total > 1 ? total + ' décisions vous attendent' : total === 1 ? '1 décision vous attend' : 'Aucune décision ne vous attend');
    remplir(ancre('n-escalades'), escalades.length);
    var visa = etat.regles.visa;
    var principalPose = false;
    var numeroPrincipal = escalades.some(function (l) { return l.dossier.numero === DOSSIER_PAR_DEFAUT; }) ? DOSSIER_PAR_DEFAUT
      : escalades.length ? escalades[0].dossier.numero : null;
    var memesJours = escalades.every(function (l) {
      return l.situation.relance && l.situation.relance.jour === visa.relanceJour && l.situation.escalade.jour === visa.escaladeJour;
    });
    panneau('escalades', escalades.length
      ? 'Le Contrôle financier n\'a pas visé ' + (escalades.length > 1 ? 'ces dossiers' : 'ce dossier') + (memesJours
        ? ' malgré la relance du jour ' + visa.relanceJour + '. L\'escalade vous est parvenue au jour ' + visa.escaladeJour + '.'
        : ' malgré la relance. Le jour de chaque escalade est indiqué sur sa ligne.')
      : 'Aucune escalade en attente.',
    escalades.map(function (l) {
      var d = l.dossier;
      var s = l.situation;
      var principal = d.numero === numeroPrincipal && !principalPose;
      if (principal) { principalPose = true; }
      return el('li', 'blocage', [
        el('p', 'blocage-nom', [ico('flag', true), lienProjet(d.projet),
          el('small', '', d.portefeuille && d.charge ? 'Portefeuille ' + d.portefeuille + ', suivi par ' + d.charge : d.bailleur)]),
        el('p', 'blocage-ou', [
          lien(adresse('dg-fiche-dossier', d.numero), '', 'Dossier n° ' + d.numero),
          ', chez ', el('strong', '', 'le Contrôle financier'),
          el('small', '', fcfa(d.montant) + ', reçu le ' + dates.court(d.recu) + (s.relance ? ', relancé le ' + dates.court(s.relance.date) : ''))]),
        el('p', 'bloque-jours', ['+ ' + s.retard + ' j', el('small', '', 'de retard')]),
        el('div', 'blocage-action', [
          lien(adresse('dg-decision-escalade', d.numero), principal ? 'bouton bouton-principal' : 'bouton',
            [icone('flag', 'icone-petite'), 'Traiter l\'escalade']),
          el('small', '', 'Escaladée le ' + dates.court(s.escalade.date) + ', au jour ' + s.escalade.jour)])
      ]);
    }));
  }

  /* ---------- administrateur : relances, circuits ---------- */

  function champ(id) { return document.getElementById(id); }
  function poserValeur(id, valeur) { var c = champ(id); if (c && document.activeElement !== c) { c.value = valeur; } }

  function adminRelances() {
    var visa = etat.regles.visa;
    poserValeur('rl1-relance-jour', visa.relanceJour);
    poserValeur('rl1-escalade-jour', visa.escaladeJour);
    poserValeur('rl1-relance-message', visa.relanceMessage);
    poserValeur('rl1-escalade-message', visa.escaladeMessage);
    apercuMessages();
  }

  /* Aperçu des deux SMS, recalculé à chaque frappe à partir des champs. */
  function apercuMessages() {
    ['relance', 'escalade'].forEach(function (type) {
      var jour = Number(champ('rl1-' + type + '-jour').value);
      var modele = champ('rl1-' + type + '-message').value;
      if (!Number.isInteger(jour) || jour < 1 || jour > 30) { return; }
      var essai = moteur.apercu(etat, modele, DOSSIER_PAR_DEFAUT, jour);
      if (!essai) { return; }
      remplir(ancre('apercu-' + type + '-date'), dates.complet(essai.date));
      remplir(ancre('apercu-' + type), essai.message);
    });
  }

  function brancherRelances() {
    var bouton = ancre('enregistrer-visa');
    if (!bouton) { return; }
    ['rl1-relance-jour', 'rl1-escalade-jour', 'rl1-relance-message', 'rl1-escalade-message'].forEach(function (id) {
      if (champ(id)) { champ(id).addEventListener('input', apercuMessages); }
    });
    bouton.addEventListener('click', function () {
      var escalade = champ('rl1-escalade-jour');
      var nouveaux;
      escalade.setCustomValidity('');
      try {
        nouveaux = moteur.enregistrerRegleVisa(etat, {
          relanceJour: champ('rl1-relance-jour').value,
          escaladeJour: escalade.value,
          relanceMessage: champ('rl1-relance-message').value,
          escaladeMessage: champ('rl1-escalade-message').value
        });
      } catch (erreur) {
        escalade.setCustomValidity(erreur.message);
        escalade.reportValidity();
        return;
      }
      enregistrer();
      var fermer = champ('ad-r0');
      if (fermer) { fermer.checked = true; }
      rendre('Règle du visa enregistrée, ' + resumeEnvois(nouveaux));
    });
  }

  function adminCircuits() {
    var etapes = etat.circuit.etapes;
    ancres('delai-etape').forEach(function (c, i) { if (etapes[i] && document.activeElement !== c) { c.value = etapes[i].delai; } });
    var lecture = ancre('etapes');
    if (lecture) {
      Array.prototype.forEach.call(lecture.children, function (li, i) {
        var valeurs = li.querySelectorAll('.ad-valeur');
        if (etapes[i] && valeurs.length) { valeurs[valeurs.length - 1].textContent = pluriel(etapes[i].delai, 'jour'); }
      });
    }
    var exemple = moteur.dossier(etat, DOSSIER_PAR_DEFAUT);
    if (exemple && exemple.facture) {
      remplir(ancre('apercu-circuit'), [
        el('strong', '', 'Cible du circuit : ' + joursOuvres(etat.circuit.cible) + ', somme des délais des étapes'),
        'Une facture reçue le ' + dates.complet(exemple.facture) + ' doit être payée au plus tard le '
        + dates.complet(dates.ajouterJoursOuvres(exemple.facture, etat.circuit.cible, etat.feries)) + '.'
      ]);
    }
  }

  function brancherCircuits() {
    var bouton = ancre('enregistrer-circuit');
    if (!bouton) { return; }
    bouton.addEventListener('click', function () {
      var champs = ancres('delai-etape');
      var nouveaux;
      champs.forEach(function (c) { c.setCustomValidity(''); });
      try {
        nouveaux = moteur.enregistrerDelais(etat, champs.map(function (c) { return c.value; }));
      } catch (erreur) {
        if (champs[0]) { champs[0].setCustomValidity(erreur.message); champs[0].reportValidity(); }
        return;
      }
      enregistrer();
      var fermer = champ('ad-c0');
      if (fermer) { fermer.checked = true; }
      rendre('Circuit enregistré, ' + resumeEnvois(nouveaux));
    });
  }

  /* ---------- administrateur : démonstration ---------- */

  function nombreDeJours() {
    var saisie = ancre('nombre-jours');
    var n = saisie ? Number(saisie.value) : 1;
    return Number.isInteger(n) && n >= 1 && n <= 60 ? n : null;
  }

  function adminDemonstration() {
    remplir(ancre('jour-et-date'), dates.jourEtDate(etat.dateSimulee));
    var choix = ancre('choisir-date');
    if (choix) { choix.setAttribute('min', etat.dateOrigine); choix.setAttribute('max', moteur.dateLimite(etat)); }
    if (choix && document.activeElement !== choix) { choix.value = etat.dateSimulee; }
    remplir(ancre('revenir'), 'Revenir au ' + dates.complet(etat.dateOrigine));
    var n = nombreDeJours();
    var apercu = ancre('apercu-temps');
    if (!apercu) { return; }
    if (n === null) { remplir(apercu, [el('strong', '', 'Nombre de jours'), 'Saisissez un nombre entier de 1 à 60.']); return; }
    var essai;
    var nouveaux;
    try {
      essai = stockage.valider(JSON.parse(JSON.stringify(etat)));
      nouveaux = moteur.avancer(essai, n);
    } catch (erreur) {
      remplir(apercu, [el('strong', '', 'Aperçu indisponible'), erreur.message]);
      return;
    }
    remplir(apercu, [
      el('strong', '', 'En avançant ' + (n === 1 ? 'd\'un jour ouvré' : 'de ' + joursOuvres(n)) + ', au ' + dates.jourEtDate(essai.dateSimulee)),
      nouveaux.length
        ? nouveaux.map(function (envoi) {
          return (envoi.type === 'relance' ? 'Relance' : 'Escalade') + ' sur le dossier n° ' + envoi.dossier + ' le '
            + dates.complet(envoi.date) + ', au jour ' + envoi.jour + '.';
        }).join(' ')
        : 'Aucune relance ni escalade nouvelle sur les dossiers en attente de visa.'
    ]);
  }

  function noteJeu(message) { remplir(ancre('note-jeu'), message); }

  function brancherDemonstration() {
    if (page !== 'admin-demonstration') { return; }
    var saisie = ancre('nombre-jours');
    if (saisie) { saisie.addEventListener('input', adminDemonstration); }
    function ecouter(nom, evenement, action) { var a = ancre(nom); if (a) { a.addEventListener(evenement, action); } }

    ecouter('avancer-n', 'click', function () {
      var n = nombreDeJours();
      if (n === null) { saisie.reportValidity(); return; }
      var nouveaux;
      try { nouveaux = moteur.avancer(etat, n); } catch (erreur) { annoncer(erreur.message); return; }
      enregistrer();
      rendre(resumeEnvois(nouveaux));
    });
    ecouter('revenir', 'click', function () {
      moteur.allerA(etat, etat.dateOrigine);
      enregistrer();
      rendre('Retour au ' + dates.jourEtDate(etat.dateSimulee));
    });
    ecouter('choisir-date', 'change', function (evenement) {
      var nouveaux;
      try { nouveaux = moteur.allerA(etat, evenement.target.value); } catch (erreur) { annoncer(erreur.message); return; }
      enregistrer();
      rendre(resumeEnvois(nouveaux));
    });
    ecouter('exporter', 'click', function () {
      var blob = new racine.Blob([stockage.exporter(etat)], { type: 'application/json' });
      var url = racine.URL.createObjectURL(blob);
      var a = el('a');
      a.setAttribute('href', url);
      a.setAttribute('download', 'dgf-demonstration-' + etat.dateSimulee + '.json');
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      racine.setTimeout(function () { racine.URL.revokeObjectURL(url); }, 1000);
      noteJeu('Fichier exporté : jeu de données au ' + dates.complet(etat.dateSimulee) + '.');
    });
    var fichierImport = champ('ad-import');
    if (fichierImport) {
      fichierImport.addEventListener('change', function () {
        var f = fichierImport.files && fichierImport.files[0];
        if (!f) { return; }
        if (f.size > stockage.TAILLE_MAX) { noteJeu('Fichier refusé : fichier trop volumineux.'); fichierImport.value = ''; return; }
        var lecteur = new racine.FileReader();
        lecteur.onload = function () {
          try {
            etat = stockage.importer(String(lecteur.result));
            noteJeu('Fichier importé : jeu de données au ' + dates.complet(etat.dateSimulee) + '.');
            rendre('Jeu de données importé');
          } catch (erreur) {
            noteJeu(erreur.message);
          }
          fichierImport.value = '';
        };
        lecteur.onerror = function () { noteJeu('Fichier refusé : lecture impossible.'); };
        lecteur.readAsText(f);
      });
    }
    function reinitialiser() {
      var compris = ancre('compris');
      if (compris && !compris.checked) {
        compris.setCustomValidity('Cochez cette case pour confirmer.');
        compris.reportValidity();
        compris.setCustomValidity('');
        return;
      }
      etat = stockage.reinitialiser();
      if (compris) { compris.checked = false; }
      noteJeu('Jeu d\'origine rechargé, au ' + dates.complet(etat.dateSimulee) + '.');
      rendre('Démonstration réinitialisée');
    }
    ecouter('reinitialiser', 'click', reinitialiser);
    ecouter('recharger', 'click', reinitialiser);
  }

  /* ---------- administrateur : journal des SMS simulés ---------- */

  function adminSimulations() {
    var envois = etat.notifications.map(function (n) {
      return n.type === 'escalade'
        ? { date: n.date, rouge: true, titre: 'Escalade à ' + etat.personnes.dg + ', Direction générale', texte: 'Dossier n° ' + n.dossier + ' sans visa au jour ' + n.jour + '.' }
        : { date: n.date, rouge: false, titre: 'Relance à ' + etat.personnes.controleur + ', Contrôle financier', texte: '« ' + n.message + ' »' };
    }).concat(etat.autresEnvois.filter(function (a) { return a.date <= etat.dateSimulee; }).map(function (a) {
      return { date: a.date, rouge: false, titre: a.titre, texte: a.texte };
    })).sort(function (a, b) { return a.date === b.date ? (a.rouge ? -1 : 1) : (a.date < b.date ? 1 : -1); });
    var total = envois.length;
    remplir(ancre('n-envois'), total);
    if (total) {
      remplir(ancre('resume-sms'), pluriel(total, 'SMS simulé') + ' du ' + dates.complet(envois[total - 1].date) + ' au ' + dates.complet(envois[0].date));
    }
    remplir(ancre('journal-sms'), envois.slice(0, EXTRAIT_JOURNAL).map(function (e) {
      return entreeJournal(e.date, e.rouge ? icone('triangle-alert', 'rouge') : icone('message-square', 'ambre'), e.titre, [e.texte, simulation()]);
    }));
    remplir(ancre('note-sms'), 'Extrait : ' + Math.min(EXTRAIT_JOURNAL, total) + ' envois sur ' + total
      + '. Le journal complet est sur l\'écran Alertes du responsable DSEPPP.');
  }

  /* ---------- fiche d'un projet : exemple complet, ou projet de la liste ---------- */

  function ouvrirOnglet() {
    var cle = racine.location.hash.slice(1);
    if (!Object.prototype.hasOwnProperty.call(ONGLETS, cle)) { return; }
    var radio = document.getElementById(ONGLETS[cle]);
    if (radio) { radio.checked = true; }
  }

  function ongletVide() {
    return el('p', 'fp-vide', ['Cet onglet n\'est détaillé que pour le projet d\'exemple. ',
      lien(adresse(profil + '-fiche-projet'), '', 'Ouvrir Eau potable des villes du Nord')]);
  }

  function definitions(paires) {
    return el('dl', 'fiche', paires.filter(function (p) { return p[1] !== undefined && p[1] !== ''; }).map(function (p) {
      return [el('dt', '', p[0]), el('dd', '', p[1])];
    }));
  }

  function ficheProjet() {
    ouvrirOnglet();
    var p = projetDemande();
    if (p === undefined || (p && p.n === PROJET_EXEMPLE)) { return; }
    if (!p) {
      refuser('Projet introuvable', 'Ce projet n\'existe pas dans le jeu de données ou n\'appartient pas à votre périmètre.',
        LISTE_PROJETS[profil], 'Revenir à la liste');
      return;
    }
    var fiche = document.querySelector('.fp-fiche');
    if (!fiche) { return; }
    var dossiers = etat.dossiers.filter(function (d) { return d.projet === p.nom; });
    var auVisa = dossiers.filter(function (d) { return !d.decide; });
    var aLHeure = p.etat === 'Dans les délais';
    document.title = p.nom + ' · Suivi des projets DGF';
    remplir(document.querySelector('.titre-page'), p.nom);
    remplir(document.querySelector('.sous-titre'), (p.lieuComplet || p.lieu) + '. Portefeuille ' + p.portefeuille + '. Financé par '
      + p.bailleurs.join(', ') + '. Situation au ' + dates.complet(etat.dateSimulee) + '.');
    var carte = document.querySelector('.entete-page-carte');
    if (carte && p.portefeuille !== 'Afrique') { carte.parentNode.removeChild(carte); }

    remplir(document.querySelector('.fp-reperes'), [
      p.montant ? repere('Coût total', p.montant, false, p.secteur ? 'Secteur : ' + p.secteur : 'Projet n° ' + p.n)
        : repere('Portefeuille', p.portefeuille, false, 'Projet n° ' + p.n + ', ' + p.lieu),
      repere('Décaissé depuis l\'origine', [p.decaisse + ' ', el('small', '', '%')], false,
        p.tempsEcoule !== undefined ? 'Pour ' + p.tempsEcoule + ' % du temps écoulé' : 'Selon la liste des projets'),
      repere('État', p.etat, !aLHeure, p.etatDetail || 'Portefeuille ' + p.portefeuille),
      repere('Prochaine échéance', p.echeance, false, p.echeanceDetail || 'Selon la liste des projets')
    ]);

    var texteAlerte = [el('strong', '', p.etat + '.'), p.etatDetail ? ' ' + p.etatDetail + '.' : ''];
    if (auVisa.length) { texteAlerte.push(' ' + pluriel(auVisa.length, 'dossier') + ' de dépense au visa du Contrôle financier.'); }
    remplir(document.querySelector('.fp-alerte'), [ico(aLHeure ? 'check' : 'triangle-alert', !aLHeure), el('span', '', texteAlerte),
      auVisa.length ? lien(adresse(profil + '-fiche-dossier', auVisa[0].numero), 'bouton', 'Voir le dossier') : null]);

    var comptes = { 'fp-o1': p.bailleurs.length, 'fp-o4': dossiers.length };
    Array.prototype.slice.call(fiche.querySelectorAll('.onglets label')).forEach(function (label) {
      var compteur = label.querySelector('b');
      var n = comptes[label.getAttribute('for')];
      if (compteur) { label.removeChild(compteur); }
      if (n) { label.appendChild(el('b', '', n)); }
    });

    var contenus = {
      'fj-p0': definitions([['Projet', 'N° ' + p.n + ', ' + p.nom], ['Lieu', p.lieuComplet || p.lieu], ['Portefeuille', p.portefeuille], ['Secteur', p.secteur],
        ['Coût total', p.montant], ['Bailleurs', p.bailleurs.join(', ')], ['État', p.etat + (p.etatDetail ? ', ' + p.etatDetail : '')],
        ['Décaissé depuis l\'origine', p.decaisse + ' %'], ['Temps écoulé', p.tempsEcoule !== undefined ? p.tempsEcoule + ' %' : undefined],
        ['Prochaine échéance', p.echeance + (p.echeanceDetail ? ', ' + p.echeanceDetail : '')]]),
      'fp-p1': el('ul', 'pieces', p.bailleurs.map(function (b) { return el('li', '', [icone('landmark'), b, el('span', '', 'bailleur du projet')]); })),
      'fp-p4': dossiers.length ? el('ul', 'pieces', dossiers.map(function (d) {
        var s = moteur.situation(etat, d);
        return el('li', '', [icone('file-text'), lien(adresse(profil + '-fiche-dossier', d.numero), '', 'N° ' + d.numero), ' ' + fcfa(d.montant),
          el('span', '', d.decide ? DECISIONS[d.decision].nom + ' le ' + dates.court(d.decide) : 'Au visa, jour ' + s.jours + ' sur ' + s.delai)]);
      })) : el('p', 'fp-vide', 'Aucun dossier de dépense de ce projet dans le jeu de données.'),
      'fj-p8': definitions([['Prochaine échéance', p.echeance], ['Objet', p.echeanceDetail]])
    };
    Array.prototype.slice.call(fiche.querySelectorAll('.fp-panneau')).forEach(function (panneau) {
      var cle = panneau.className.split(' ').filter(function (c) { return /^f[pj]-p\d+$/.test(c); })[0];
      remplir(panneau, contenus[cle] || ongletVide());
    });
  }

  /* ---------- liste des projets : filtre par bailleur ou par portefeuille ---------- */

  function filtreProjets() {
    var b = parametres.get('b');
    var pf = parametres.get('pf');
    var parBailleur = BAILLEURS.indexOf(b) !== -1;
    if ((!parBailleur && PORTEFEUILLES.indexOf(pf) === -1) || ancre('filtre')) { return; }
    var garde = Object.create(null);
    DGF.projets.forEach(function (p) {
      if (projetVisible(p) && (parBailleur ? p.bailleurs.indexOf(b) !== -1 : p.portefeuille === pf)) { garde[p.n] = true; }
    });
    var comptes = Object.create(null);
    Array.prototype.slice.call(document.querySelectorAll('li.pj-carte, main table tbody tr')).forEach(function (ligne) {
      var reference = ligne.querySelector('.pj-ref, th small');
      var m = reference ? /N° (\d+)/.exec(reference.textContent) : null;
      var garder = !!m && garde[m[1]] === true;
      ligne.hidden = !garder;
      if (garder) { comptes[m[1]] = true; }
    });
    var montres = Object.keys(comptes).length;
    var texte = parBailleur
      ? (montres ? pluriel(montres, 'projet') + (montres > 1 ? ' financés par ' : ' financé par ') + b + '.' : 'Aucun projet de cette liste n\'est financé par ' + b + '.')
      : 'Portefeuille ' + pf + ' : ' + pluriel(montres, 'projet') + '.';
    var notice = el('p', 'fp-alerte', [ico('folder-kanban', false), el('span', '', el('strong', '', texte)), lien(adresse(page), 'bouton', 'Voir tous les projets')]);
    notice.setAttribute('data-dgf', 'filtre');
    var tete = document.querySelector('main.contenu .entete-page');
    if (tete) { tete.parentNode.insertBefore(notice, tete.nextSibling); }
  }

  /* ---------- Direction générale : prorogation d'un projet autre que l'exemple ---------- */

  function dgProrogation() {
    var p = projetDemande();
    if (p === undefined || (p && p.n === PROROGATION_EXEMPLE)) { return; }
    refuser(p ? 'Prorogation demandée : ' + p.nom : 'Demande introuvable',
      'Dans cette démonstration, seule la demande du projet Centres de santé du Gôh est détaillée.',
      'dg-decision-prorogation', 'Ouvrir la demande détaillée');
  }

  /* ---------- aiguillage ---------- */

  var ECRANS = {
    'controleur-accueil': controleurAccueil,
    'controleur-fiche-dossier': ficheDossier,
    'charge-fiche-dossier': ficheDossier,
    'dg-fiche-dossier': ficheDossier,
    'responsable-fiche-dossier': ficheDossier,
    'ugp-fiche-dossier': ficheDossier,
    'dg-decision-escalade': ficheDossier,
    'charge-fiche-projet': ficheProjet,
    'dg-fiche-projet': ficheProjet,
    'responsable-fiche-projet': ficheProjet,
    'ugp-fiche-projet': ficheProjet,
    'charge-projets': filtreProjets,
    'dg-projets': filtreProjets,
    'responsable-projets': filtreProjets,
    'dg-decision-prorogation': dgProrogation,
    'controleur-traites': controleurTraites,
    'dg-accueil': dgAccueil,
    'admin-relances': adminRelances,
    'admin-circuits': adminCircuits,
    'admin-demonstration': adminDemonstration,
    'admin-simulations': adminSimulations
  };

  function rendre(message) {
    entete();
    communes();
    if (ECRANS[page]) { ECRANS[page](); }
    annoncer(message);
  }

  var avancer = ancre('avancer');
  if (avancer) {
    avancer.addEventListener('click', function () {
      var nouveaux;
      try { nouveaux = moteur.avancer(etat, 1); } catch (erreur) { annoncer(erreur.message); return; }
      enregistrer();
      rendre(resumeEnvois(nouveaux));
    });
  }
  if (page === 'controleur-fiche-dossier') { brancherDecision(); }
  if (page === 'admin-relances') { brancherRelances(); }
  if (page === 'admin-circuits') { brancherCircuits(); }
  brancherDemonstration();
  racine.addEventListener('hashchange', ouvrirOnglet);

  /* Actions simulées : un message, jamais un bouton muet. Les boutons déjà branchés (data-dgf, décision, carte) sont laissés. */
  function actionSimulee(evenement) {
    var cible = evenement.target && evenement.target.closest ? evenement.target.closest('[data-dgf-action], button') : null;
    if (!cible || !document.contains(cible)) { return; }
    var message = cible.getAttribute('data-dgf-action');
    if (message === null) {
      if (cible.hasAttribute('data-dgf') || cible.id || cible.type !== 'button' || cible.disabled || /-carte$/.test(page)) { return; }
      if (cible.closest('[data-dgf="decision"], .leaflet-container')) { return; }
      var libelle = cible.textContent.replace(/\s+/g, ' ').trim();
      if (!libelle) { return; }
      if (/imprimable/i.test(libelle)) { racine.print(); return; }
      message = '« ' + libelle + ' » : action simulée, rien n\'est enregistré dans cette démonstration.';
    }
    evenement.preventDefault();
    avis(message);
  }
  document.addEventListener('click', actionSimulee);
  document.addEventListener('keydown', function (evenement) {
    if ((evenement.key === 'Enter' || evenement.key === ' ') && evenement.target && evenement.target.matches
      && evenement.target.matches('a[data-dgf-action]')) { actionSimulee(evenement); }
  });

  /* Un autre onglet a modifié l'état : on relit et on réaffiche. */
  racine.addEventListener('storage', function (evenement) {
    if (evenement.key !== null && evenement.key !== stockage.CLE) { return; }
    /* La fiche retire son formulaire après décision : on recharge pour le retrouver. */
    if (page === 'controleur-fiche-dossier') { racine.location.reload(); return; }
    etat = stockage.charger();
    rendre();
  });

  rendre(stockage.repliSurOrigine() ? 'État enregistré illisible : jeu d\'origine rechargé' : undefined);
})(window);
