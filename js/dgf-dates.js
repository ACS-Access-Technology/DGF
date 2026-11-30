/* Dates du POC : chaînes « AAAA-MM-JJ », calculs en UTC, jours ouvrés.
   Aucun accès au DOM : ce fichier se teste avec node. */
(function (racine) {
  'use strict';
  var DGF = racine.DGF = racine.DGF || {};

  var MOTIF = /^(\d{4})-(\d{2})-(\d{2})$/;
  var JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août',
    'septembre', 'octobre', 'novembre', 'décembre'];
  var UN_JOUR = 86400000;
  /* Garde-fou : aucun calcul ne parcourt plus de jours que cela (environ 11 ans). */
  var PARCOURS_MAX = 4000;
  var ANNEE_MIN = 2000;
  var ANNEE_MAX = 2100;

  function deux(n) { return n < 10 ? '0' + n : String(n); }

  /** Temps UTC d'une date « AAAA-MM-JJ », ou NaN si la chaîne n'est pas une date réelle. */
  function versTemps(iso) {
    var m = typeof iso === 'string' ? MOTIF.exec(iso) : null;
    if (!m || +m[1] < ANNEE_MIN || +m[1] > ANNEE_MAX) { return NaN; }
    var temps = Date.UTC(+m[1], +m[2] - 1, +m[3]);
    var d = new Date(temps);
    if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) { return NaN; }
    return temps;
  }

  function estDate(iso) { return !isNaN(versTemps(iso)); }

  function versIso(temps) {
    var d = new Date(temps);
    return d.getUTCFullYear() + '-' + deux(d.getUTCMonth() + 1) + '-' + deux(d.getUTCDate());
  }

  function ajouterJours(iso, n) { return versIso(versTemps(iso) + n * UN_JOUR); }

  function estOuvre(iso, feries) {
    var jour = new Date(versTemps(iso)).getUTCDay();
    return jour !== 0 && jour !== 6 && (feries || []).indexOf(iso) === -1;
  }

  /** Date atteinte après n jours ouvrés, en comptant à partir du lendemain. */
  function ajouterJoursOuvres(iso, n, feries) {
    var date = iso;
    var reste = n;
    var tours = 0;
    if (!estDate(iso)) { throw new Error('Date invalide.'); }
    while (reste > 0) {
      if ((tours += 1) > PARCOURS_MAX) { throw new Error('Intervalle de dates trop long.'); }
      date = ajouterJours(date, 1);
      if (estOuvre(date, feries)) { reste -= 1; }
    }
    return date;
  }

  /** Nombre de jours ouvrés du lendemain de « debut » jusqu'à « fin » compris. */
  function joursOuvresEntre(debut, fin, feries) {
    /* Calcul direct, sans parcourir les jours : semaines pleines, reste, puis jours fériés tombant en semaine. */
    var t0 = versTemps(debut);
    var t1 = versTemps(fin);
    if (isNaN(t0) || isNaN(t1)) { throw new Error('Date invalide.'); }
    if (t1 <= t0) { return 0; }
    var total = Math.round((t1 - t0) / UN_JOUR);
    var n = Math.floor(total / 7) * 5;
    var premier = new Date(t0).getUTCDay();
    for (var i = 1; i <= total % 7; i += 1) {
      var jour = (premier + i) % 7;
      if (jour !== 0 && jour !== 6) { n += 1; }
    }
    (feries || []).forEach(function (f, rang, tous) {
      if (tous.indexOf(f) !== rang || f <= debut || f > fin) { return; }
      var jourFerie = new Date(versTemps(f)).getUTCDay();
      if (jourFerie !== 0 && jourFerie !== 6) { n -= 1; }
    });
    return n;
  }

  function parties(iso) {
    var d = new Date(versTemps(iso));
    return { jour: d.getUTCDate(), mois: d.getUTCMonth(), annee: d.getUTCFullYear(), semaine: d.getUTCDay() };
  }

  /** 30/11 */
  function court(iso) { var p = parties(iso); return deux(p.jour) + '/' + deux(p.mois + 1); }
  /** 30/11/2026 */
  function complet(iso) { var p = parties(iso); return court(iso) + '/' + p.annee; }
  /** lundi 30 novembre 2026 */
  function enLettres(iso) { var p = parties(iso); return JOURS[p.semaine] + ' ' + p.jour + ' ' + MOIS[p.mois] + ' ' + p.annee; }
  /** lundi 30/11/2026 */
  function jourEtDate(iso) { return JOURS[parties(iso).semaine] + ' ' + complet(iso); }

  DGF.dates = {
    estDate: estDate,
    ajouterJours: ajouterJours,
    estOuvre: estOuvre,
    ajouterJoursOuvres: ajouterJoursOuvres,
    joursOuvresEntre: joursOuvresEntre,
    court: court,
    complet: complet,
    enLettres: enLettres,
    jourEtDate: jourEtDate
  };
})(typeof window !== 'undefined' ? window : globalThis);
