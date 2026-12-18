/* Jeu de données d'origine du POC. Tout est fictif, sauf les délais du circuit
   (atelier d'Assinie, décret n° 2015-475) et les noms des bailleurs.
   Les relances et escalades déjà parties ne sont pas écrites ici : le moteur les
   rejoue à partir des dates de réception, avec les règles ci-dessous. */
(function (racine) {
  'use strict';
  var DGF = racine.DGF = racine.DGF || {};

  DGF.VERSION_JEU = 1;

  DGF.jeuInitial = function () {
    return {
      version: DGF.VERSION_JEU,
      dateOrigine: '2026-11-30',
      dateSimulee: '2026-11-30',
      /* Jours fériés à date fixe. Hypothèse à valider : fêtes mobiles et report au lundi non repris. */
      feries: ['2026-12-25', '2027-01-01', '2027-05-01', '2027-08-07', '2027-08-15', '2027-11-01', '2027-11-15', '2027-12-25'],
      circuit: {
        cible: 15,
        etapes: [
          { cle: 'transmission', acteur: 'Coordonnateur d\'UGP', geste: 'Transmet le mandat et les pièces', icone: 'send', delai: 3 },
          { cle: 'visa', acteur: 'Contrôle financier', geste: 'Vise, diffère ou rejette', icone: 'stamp', delai: 5 },
          { cle: 'signature', acteur: 'Coordonnateur d\'UGP', geste: 'Signe et transmet', icone: 'file-text', delai: 2 },
          { cle: 'paiement', acteur: 'Agent comptable', geste: 'Prend en charge et paie', icone: 'hand-coins', delai: 5 }
        ]
      },
      regles: {
        visa: {
          relanceJour: 4,
          escaladeJour: 6,
          relanceMessage: 'Le dossier {numéro} attend votre visa. Il reste {jours restants} jour.',
          escaladeMessage: 'Le dossier {numéro} attend le visa du Contrôle financier depuis {jours} jours ouvrés, au-delà du délai de {délai} jours.'
        }
      },
      personnes: {
        controleur: 'Mamadou Sylla',
        dg: 'Henri Kacou'
      },
      /* Décisions de prorogation en attente à la Direction générale : pas encore gérées par le moteur. */
      prorogationsADecider: 3,
      dossiers: [
        {
          numero: '2026-0398', projet: 'Réhabilitation des lycées techniques', lieu: 'Bouaké',
          portefeuille: 'Europe', charge: 'Serge Aka', bailleur: 'AFD', financement: 'AFD',
          montant: 78400000, objet: 'Décompte n° 2, ateliers du lycée technique de Bouaké',
          transmisPar: 'Coordonnateur d\'UGP', facture: '2026-11-09', recu: '2026-11-12',
          pieces: [
            { nom: 'Mandat de paiement', date: '2026-11-12' },
            { nom: 'Facture et décompte', date: '2026-11-09' },
            { nom: 'Attestation de service fait', date: '2026-11-10' },
            { nom: 'Avis de non-objection du bailleur', date: '2026-11-11' }
          ]
        },
        {
          numero: '2026-0412', projet: 'Eau potable des villes du Nord', lieu: 'Korhogo',
          portefeuille: 'Afrique', charge: 'Awa Koné', bailleur: 'Banque mondiale', financement: 'Banque mondiale, guichet IDA',
          financementNote: 'Prêt signé le 14/03/2024, en vigueur depuis le 02/07/2024',
          projetNote: 'Korhogo. Financé par la Banque mondiale, l\'AFD et l\'État',
          montant: 186400000, objet: 'Décompte n° 4, travaux du château d\'eau de Ferkessédougou',
          transmisPar: 'Ibrahim Touré', facture: '2026-11-17', recu: '2026-11-19',
          pieces: [
            { nom: 'Mandat de paiement', date: '2026-11-19' },
            { nom: 'Facture et décompte', date: '2026-11-17' },
            { nom: 'Attestation de service fait', date: '2026-11-18' },
            { nom: 'Avis de non-objection du bailleur', date: null }
          ]
        },
        {
          numero: '2026-0428', projet: 'Pistes rurales de Tabou', lieu: 'Tabou',
          portefeuille: 'Afrique', charge: 'Awa Koné', bailleur: 'BAD', financement: 'BAD',
          montant: 94750000, objet: 'Décompte n° 1, reprofilage des pistes de Tabou',
          transmisPar: 'Coordonnateur d\'UGP', facture: '2026-11-23', recu: '2026-11-25',
          pieces: [
            { nom: 'Mandat de paiement', date: '2026-11-25' },
            { nom: 'Facture et décompte', date: '2026-11-23' },
            { nom: 'Attestation de service fait', date: '2026-11-24' },
            { nom: 'Avis de non-objection du bailleur', date: '2026-11-24' }
          ]
        },
        {
          numero: '2026-0421', projet: 'Électrification rurale du Centre-Est', lieu: 'Abengourou',
          portefeuille: 'Afrique', charge: 'Awa Koné', bailleur: 'BOAD', financement: 'BOAD',
          montant: 212300000, objet: 'Décompte n° 3, lignes moyenne tension',
          transmisPar: 'Coordonnateur d\'UGP', facture: '2026-11-24', recu: '2026-11-26',
          pieces: [
            { nom: 'Mandat de paiement', date: '2026-11-26' },
            { nom: 'Facture et décompte', date: '2026-11-24' },
            { nom: 'Attestation de service fait', date: '2026-11-25' },
            { nom: 'Avis de non-objection du bailleur', date: '2026-11-25' }
          ]
        },
        { numero: '2026-0405', projet: 'Route Man-Danané', bailleur: 'BAD', financement: 'BAD', montant: 642800000,
          recu: '2026-11-24', decide: '2026-11-27', decision: 'vise' },
        { numero: '2026-0424', projet: 'Transport lagunaire d\'Abidjan', bailleur: 'AFD', financement: 'AFD', montant: 312000000,
          recu: '2026-11-23', decide: '2026-11-25', decision: 'differe', motif: 'Attestation de service fait non signée' },
        { numero: '2026-0409', projet: 'Centres de santé du Gôh', bailleur: 'BID', financement: 'BID', montant: 318000000,
          recu: '2026-11-19', decide: '2026-11-24', decision: 'vise' },
        { numero: '2026-0417', projet: 'Électrification du N\'Zi', bailleur: 'BOAD', financement: 'BOAD', montant: 145200000,
          recu: '2026-11-18', decide: '2026-11-23', decision: 'vise' },
        { numero: '2026-0377', projet: 'Lycée professionnel d\'Agboville', bailleur: 'AFD', financement: 'AFD', montant: 38500000,
          recu: '2026-11-06', decide: '2026-11-13', decision: 'vise' },
        { numero: '2026-0386', projet: 'Assainissement de San-Pédro', bailleur: 'BID Amériques', financement: 'BID Amériques', montant: 47300000,
          recu: '2026-11-09', decide: '2026-11-11', decision: 'rejete', motif: 'Montant supérieur à celui du marché signé' },
        { numero: '2026-0361', projet: 'Route Man-Danané', bailleur: 'BAD', financement: 'BAD', montant: 205800000,
          recu: '2026-10-20', decide: '2026-10-29', decision: 'vise' },
        { numero: '2026-0354', projet: 'Électrification rurale du Centre-Est', bailleur: 'BOAD', financement: 'BOAD', montant: 71400000,
          recu: '2026-10-14', decide: '2026-10-16', decision: 'vise' }
      ],
      /* Envois d'autres règles, pas encore produits par le moteur : repris tels quels dans le journal. */
      autresEnvois: [
        { date: '2026-11-27', titre: 'Relance au coordonnateur d\'UGP, Assainissement de San-Pédro', texte: 'Déclaration d\'octobre non reçue.' },
        { date: '2026-11-23', titre: 'Relance au coordonnateur d\'UGP, Désenclavement des zones cacaoyères', texte: 'Compte spécial non ouvert, condition n° 3, deuxième envoi.' },
        { date: '2026-11-16', titre: 'Relance au coordonnateur d\'UGP, Désenclavement des zones cacaoyères', texte: 'Compte spécial non ouvert, condition n° 3, premier envoi.' }
      ],
      notifications: []
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
