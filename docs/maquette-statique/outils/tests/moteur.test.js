/* Tests du cœur du POC. Lancer : node --test outils/tests/ */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const js = path.join(__dirname, '..', '..', 'maquette', 'js');
['dgf-dates.js', 'dgf-donnees.js', 'dgf-moteur.js', 'dgf-stockage.js'].forEach((f) => require(path.join(js, f)));
const { dates, moteur, stockage } = globalThis.DGF;
const origine = () => moteur.rejouer(globalThis.DGF.jeuInitial());
const envois = (etat, numero) => etat.notifications.filter((n) => n.dossier === numero).map((n) => `${n.type} ${n.date} j${n.jour}`);

test('jours ouvrés : week-end et jour férié sautés', () => {
  assert.equal(dates.joursOuvresEntre('2026-11-19', '2026-11-30', []), 7);
  assert.equal(dates.ajouterJoursOuvres('2026-11-19', 5, []), '2026-11-26');
  assert.equal(dates.ajouterJoursOuvres('2026-12-24', 1, ['2026-12-25']), '2026-12-28');
  assert.equal(dates.joursOuvresEntre('2026-11-30', '2026-11-30', []), 0);
  /* Le calcul direct donne le même résultat que le parcours jour par jour. */
  const feries = ['2026-12-25', '2026-12-25', '2027-01-01', '2027-01-02', '2027-05-01'];
  ['2026-11-19', '2026-11-21', '2026-11-22', '2026-12-24'].forEach((debut) => {
    let fin = debut; let attendu = 0;
    for (let i = 0; i < 400; i += 1) {
      fin = dates.ajouterJours(fin, 1);
      if (dates.estOuvre(fin, feries)) { attendu += 1; }
      assert.equal(dates.joursOuvresEntre(debut, fin, feries), attendu, debut + ' ' + fin);
    }
  });
  assert.throws(() => dates.joursOuvresEntre('0999-01-01', '2026-11-30', []), /invalide/);
  assert.equal(dates.estDate('2026-02-30'), false);
  assert.equal(dates.enLettres('2026-11-30'), 'lundi 30 novembre 2026');
});

test('le jeu d\'origine redonne les chiffres des écrans validés', () => {
  const etat = origine();
  assert.deepEqual(envois(etat, '2026-0412'), ['relance 2026-11-25 j4', 'escalade 2026-11-27 j6']);
  assert.deepEqual(envois(etat, '2026-0398'), ['relance 2026-11-18 j4', 'escalade 2026-11-20 j6']);
  assert.deepEqual(envois(etat, '2026-0377'), ['relance 2026-11-12 j4']);
  assert.deepEqual(envois(etat, '2026-0361'), ['relance 2026-10-26 j4', 'escalade 2026-10-28 j6']);
  assert.equal(etat.notifications.length, 7);
  const lignes = moteur.aViser(etat);
  assert.deepEqual(lignes.map((l) => `${l.dossier.numero} j${l.situation.jours} +${l.situation.retard}`),
    ['2026-0398 j12 +7', '2026-0412 j7 +2', '2026-0428 j3 +0', '2026-0421 j2 +0']);
  assert.equal(lignes[1].situation.attendu, '2026-11-26');
  assert.equal(moteur.alertes(etat, 'controleur'), 2);
  assert.equal(moteur.alertes(etat, 'dg'), 5);
  assert.equal(moteur.alertes(etat, 'charge'), null);
  const c = moteur.circuit(etat, moteur.dossier(etat, '2026-0412'));
  assert.deepEqual([c.passes[0], c.passes[1], c.depuisFacture, c.finPrevue], [2, 7, 9, 16]);
  const t = moteur.traites(etat);
  assert.equal(t.length, 8);
  assert.equal(t[0].dossier.numero, '2026-0405');
  assert.equal(t.filter((l) => !l.situation.enRetard).length, 7);
});

test('avancer d\'un jour : relance au jour 4, puis escalade au jour 6', () => {
  const etat = origine();
  let nouveaux = moteur.avancer(etat, 1);
  assert.equal(etat.dateSimulee, '2026-12-01');
  assert.deepEqual(nouveaux.map((n) => `${n.type} ${n.dossier}`), ['relance 2026-0428']);
  assert.equal(nouveaux[0].message, 'Le dossier 2026-0428 attend votre visa. Il reste 1 jour.');
  nouveaux = moteur.avancer(etat, 2);
  assert.deepEqual(nouveaux.map((n) => `${n.type} ${n.dossier} ${n.date}`),
    ['relance 2026-0421 2026-12-02', 'escalade 2026-0428 2026-12-03']);
  assert.equal(moteur.alertes(etat, 'dg'), 6);
  assert.deepEqual(moteur.avancer(origine(), 1).length, 1);
});

test('une règle modifiée s\'applique aussitôt, les envois partis restent', () => {
  const etat = origine();
  const nouveaux = moteur.enregistrerRegleVisa(etat, { relanceJour: 2, escaladeJour: 9 });
  assert.deepEqual(nouveaux.map((n) => `${n.type} ${n.dossier}`).sort(), ['relance 2026-0421', 'relance 2026-0428']);
  assert.equal(envois(etat, '2026-0412').length, 2);
  assert.match(nouveaux.find((n) => n.dossier === '2026-0421').message, /Il reste 3 jours\./);
  assert.throws(() => moteur.enregistrerRegleVisa(etat, { relanceJour: 6, escaladeJour: 6 }), /après la relance/);
  assert.throws(() => moteur.enregistrerRegleVisa(etat, { relanceJour: '4; alert(1)', escaladeJour: 6 }), /entier/);
  moteur.enregistrerDelais(etat, [3, 7, 2, 5]);
  assert.equal(moteur.alertes(etat, 'controleur'), 1);
  assert.equal(etat.circuit.cible, 17);
  /* Les dossiers déjà décidés gardent le délai de leur décision. */
  assert.equal(moteur.traites(etat).filter((l) => !l.situation.enRetard).length, 7);
  assert.equal(moteur.situation(etat, moteur.dossier(etat, '2026-0361')).delai, 5);
  assert.equal(moteur.apercu(etat, 'Projet {projet}, délai {délai}, reste {jours restants} jour', '2026-0412', 4).message,
    'Projet Eau potable des villes du Nord, délai 7, reste 3 jours');
});

test('décision : motif obligatoire, dossier sorti de la liste, escalade fermée', () => {
  const etat = origine();
  assert.throws(() => moteur.decider(etat, '2026-0412', 'rejete', '   '), /motif/);
  assert.throws(() => moteur.decider(etat, '2026-0412', 'supprime', 'x'), /inconnue/);
  moteur.decider(etat, '2026-0412', 'vise');
  assert.throws(() => moteur.decider(etat, '2026-0412', 'vise'), /déjà/);
  assert.equal(moteur.aViser(etat).length, 3);
  assert.equal(moteur.escaladesOuvertes(etat).length, 1);
  assert.equal(moteur.traites(etat)[0].dossier.numero, '2026-0412');
  moteur.avancer(etat, 5);
  assert.equal(envois(etat, '2026-0412').length, 2);
});

test('revenir en arrière défait envois et décisions postérieurs', () => {
  const etat = origine();
  moteur.avancer(etat, 3);
  moteur.decider(etat, '2026-0428', 'differe', 'Pièce manquante');
  moteur.allerA(etat, '2026-11-30');
  assert.deepEqual(etat, origine());
  assert.equal(moteur.allerA(etat, '2026-12-05').length, 4);
  assert.throws(() => moteur.allerA(etat, '2026-13-01'), /invalide/);
  assert.throws(() => moteur.allerA(etat, '0202-12-01'), /invalide/);
  assert.throws(() => moteur.allerA(etat, '2026-11-27'), /Choisissez/);
  assert.throws(() => moteur.allerA(etat, '2030-01-01'), /Choisissez/);
  assert.throws(() => moteur.avancer(origine(), 60) && moteur.avancer(etat, 60) && [1, 2, 3, 4, 5, 6, 7, 8, 9].forEach(() => moteur.avancer(etat, 60)), /au-delà/);
});

test('import : aller-retour fidèle, contenus hostiles refusés', () => {
  const etat = origine();
  assert.deepEqual(stockage.valider(JSON.parse(stockage.exporter(etat))), etat);
  const casse = (f) => { const e = JSON.parse(JSON.stringify(etat)); f(e); return JSON.stringify(e); };
  assert.throws(() => stockage.importer('pas du json'), /JSON/);
  assert.throws(() => stockage.importer('{"__proto__":{"x":1},"version":1}'), /interdite/);
  assert.throws(() => stockage.importer(casse((e) => { e.dossiers[0].constructor = { prototype: {} }; })), /interdite/);
  assert.throws(() => stockage.importer(casse((e) => { e.version = 99; })), /version/);
  assert.throws(() => stockage.importer(casse((e) => { e.dateSimulee = '2026-02-31'; })), /date simulée/);
  assert.throws(() => stockage.importer(casse((e) => { e.dossiers[0].montant = '1e3'; })), /montant/);
  assert.throws(() => stockage.importer(casse((e) => { e.dossiers[0].numero = '<img src=x>'; })), /numéro/);
  assert.throws(() => stockage.importer(casse((e) => { e.regles.visa.relanceJour = 9; })), /escalade/);
  assert.throws(() => stockage.importer(casse((e) => { e.notifications[0].dossier = '9999-9999'; })), /sans dossier/);
  assert.throws(() => stockage.importer(casse((e) => { e.dossiers.push(e.dossiers[0]); })), /double/);
  assert.throws(() => stockage.importer('x'.repeat(stockage.TAILLE_MAX + 1)), /volumineux/);
  /* Dates lointaines : refusées avant tout calcul jour par jour. */
  assert.throws(() => stockage.importer(casse((e) => { e.dossiers[0].recu = '2020-01-06'; })), /hors de la période|invalide/);
  assert.throws(() => stockage.importer(casse((e) => { e.dateSimulee = '2099-12-31'; })), /hors de la période/);
  assert.throws(() => stockage.importer(casse((e) => { e.dateOrigine = '2126-01-01'; })), /invalide|hors/);
  assert.throws(() => stockage.importer(casse((e) => { e.dossiers[4].decide = '2026-12-15'; })), /postérieure/);
  /* Un état produit par le moteur reste toujours relisible. */
  const loin = origine();
  moteur.enregistrerDelais(loin, [60, 60, 60, 60]);
  moteur.allerA(loin, moteur.dateLimite(loin));
  assert.deepEqual(stockage.valider(JSON.parse(stockage.exporter(loin))), loin);
  /* Un état de démonstration (jours avancés, décision, règle et délais changés) se restaure à l'identique. */
  const demo = origine();
  moteur.avancer(demo, 3); moteur.decider(demo, '2026-0428', 'vise');
  moteur.enregistrerRegleVisa(demo, { relanceJour: 2, escaladeJour: 9 });
  moteur.enregistrerDelais(demo, [3, 8, 2, 5]);
  const copie = JSON.parse(JSON.stringify(demo));
  assert.deepEqual(stockage.importer(stockage.exporter(demo)), copie);
  /* Pire fichier accepté (500 dossiers en attente sur quatre ans) : importé sans geler. */
  const pire = origine(); const modele = pire.dossiers.find((d) => !d.decide);
  const tot = dates.ajouterJours(pire.dateOrigine, -moteur.BORNES.FENETRE_JOURS);
  pire.notifications = [];
  pire.dossiers = Array.from({ length: 500 }, (_, i) => Object.assign({}, modele, { numero: '2026-' + (1000 + i), recu: tot, facture: tot, pieces: [] }));
  pire.dateSimulee = moteur.dateLimite(pire);
  const depart = Date.now();
  assert.equal(stockage.importer(JSON.stringify(pire)).notifications.length, 1000);
  assert.ok(Date.now() - depart < 3000, 'import trop lent : ' + (Date.now() - depart) + ' ms');
  /* Import : les envois dus sont rejoués. */
  const sansEnvoi = JSON.parse(JSON.stringify(etat)); sansEnvoi.notifications = [];
  /* Seuls les dossiers encore en attente et au-delà d'un seuil sont rattrapés : 0398 et 0412 (deux envois), 0428 n'en est qu'au jour 3. */
  assert.deepEqual(stockage.importer(JSON.stringify(sansEnvoi)).notifications.map((n) => `${n.type} ${n.dossier} ${n.date}`).sort(),
    ['escalade 2026-0398 2026-11-30', 'escalade 2026-0412 2026-11-30', 'relance 2026-0398 2026-11-30', 'relance 2026-0412 2026-11-30']);
  const inconnu = stockage.valider(JSON.parse(casse((e) => { e.surprise = 'x'; e.dossiers[0].surprise = 'x'; })));
  assert.equal('surprise' in inconnu, false);
  assert.equal('surprise' in inconnu.dossiers[0], false);
});

test('stockage absent : l\'état reste utilisable en mémoire', () => {
  const etat = stockage.charger();
  assert.equal(etat.dateSimulee, '2026-11-30');
  moteur.avancer(etat, 1);
  assert.equal(stockage.enregistrer(etat), false);
  assert.equal(stockage.charger().dateSimulee, '2026-12-01');
  assert.equal(stockage.reinitialiser().dateSimulee, '2026-11-30');
});
