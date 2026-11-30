/* Carte des projets (maquette). Leaflet 1.9.4, rendu SVG.
   Règle de sécurité : aucun texte de donnée n'est inséré comme HTML (ni innerHTML, ni bindPopup,
   voir CVE-2025-69993). Tout passe par textContent. Les couleurs sont dans carte.css. */
(function () {
  'use strict';

  var NIVEAUX = {
    district: { fichier: 'carte/districts.geojson', nom: 'District', etiquettes: true },
    region: { fichier: 'carte/regions.geojson', nom: 'Région', etiquettes: true },
    sp: { fichier: 'carte/sous-prefectures.geojson', nom: 'Sous-préfecture', etiquettes: false }
  };

  var FONDS = {
    aucun: null,
    osm: {
      url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      zoomMaxi: 19,
      mention: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
    },
    topo: {
      url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
      zoomMaxi: 17,
      mention: 'Donn&eacute;es : &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, SRTM. ' +
        'Style : &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)'
    }
  };

  var MENTION_LIMITES = 'Limites : <a href="https://www.geoboundaries.org">geoBoundaries</a> (CC BY)';
  var LIBELLES_ETAT = { vert: 'Dans les délais', orange: 'En retard ou à surveiller', rouge: 'Retard critique' };
  var NB_CLASSES = 5;

  function somme(projets, champ) {
    return projets.reduce(function (total, p) { return total + p[champ]; }, 0);
  }
  function tauxDecaisse(projets) {
    var cout = somme(projets, 'cout');
    if (cout === 0) { return 0; }
    return projets.reduce(function (total, p) { return total + p.cout * p.decaisse; }, 0) / cout;
  }
  function enRetard(projets) {
    return projets.filter(function (p) { return p.etat !== 'vert'; }).length;
  }

  var INDICATEURS = {
    nombre: { titre: 'Nombre de projets', unite: '', calcul: function (ps) { return ps.length; } },
    montant: { titre: 'Montant des projets', unite: ' Md FCFA', calcul: function (ps) { return somme(ps, 'cout'); } },
    decaisse: { titre: 'Taux de décaissement', unite: ' %', calcul: tauxDecaisse },
    retard: { titre: 'Projets en retard', unite: '', calcul: enRetard }
  };

  var nombre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });

  var etat = {
    niveau: 'region',
    indicateur: 'aucun',
    fond: 'aucun',
    etats: { vert: true, orange: true, rouge: true },
    portefeuille: '',
    bailleur: '',
    zoneChoisie: null,
    projetChoisi: null
  };

  var projets = [];
  var limites = {};
  var coucheZones = null;
  var coucheFond = null;
  var marqueurs = {};
  var emprisePays = null;

  function parId(id) { return document.getElementById(id); }

  /* Crée un élément ; le texte est toujours posé par textContent. */
  function creer(balise, classe, texte) {
    var element = document.createElement(balise);
    if (classe) { element.className = classe; }
    if (texte !== undefined && texte !== null) { element.textContent = String(texte); }
    return element;
  }
  function vider(element) {
    while (element.firstChild) { element.removeChild(element.firstChild); }
  }
  function ligne(liste, terme, valeur) {
    liste.appendChild(creer('dt', '', terme));
    liste.appendChild(creer('dd', '', valeur));
  }
  function signaler(message) {
    var boite = parId('cp-erreur');
    boite.textContent = message;
    boite.hidden = false;
  }
  function nomCourt(nom) {
    return nom.replace(/^District Autonome D[e']\s*/i, '');
  }

  /* ---------- Carte ---------- */
  var carte = L.map('carte', {
    zoomControl: false,
    zoomSnap: 0.25,
    zoomDelta: 0.5,
    maxZoom: 17,
    renderer: L.svg({ padding: 0.5 })
  });
  carte.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
  carte.attributionControl.addAttribution(MENTION_LIMITES);
  L.control.zoom({ position: 'bottomright', zoomInTitle: 'Zoomer', zoomOutTitle: 'Dézoomer' }).addTo(carte);
  carte.createPane('etiquettes').style.zIndex = 420;
  carte.createPane('points').style.zIndex = 450;
  var couchePoints = L.layerGroup().addTo(carte);

  var ZOOM_MAXI_ZONE = 10;
  function marges(avecVolet) {
    var large = window.innerWidth > 900;
    var replie = parId('cp-donnees').classList.contains('replie');
    return {
      paddingTopLeft: [large && !replie ? 300 : 20, 20],
      paddingBottomRight: [large ? (avecVolet ? 490 : 80) : 20, 30],
      maxZoom: ZOOM_MAXI_ZONE
    };
  }

  /* ---------- Projets visibles et regroupement par zone ---------- */
  function visibles() {
    return projets.filter(function (p) {
      return etat.etats[p.etat] === true &&
        (etat.portefeuille === '' || p.portefeuille === etat.portefeuille) &&
        (etat.bailleur === '' || p.bailleurs.indexOf(etat.bailleur) !== -1);
    });
  }
  function parZone() {
    var groupes = Object.create(null); /* pas de prototype : un nom de zone ne peut pas viser « constructor » */
    visibles().forEach(function (p) {
      var zone = p[etat.niveau];
      if (!groupes[zone]) { groupes[zone] = []; }
      groupes[zone].push(p);
    });
    return groupes;
  }

  /* ---------- Classes de couleur ---------- */
  function classer(valeurs) {
    var triees = valeurs.filter(function (v) { return v > 0; }).sort(function (a, b) { return a - b; });
    var uniques = triees.filter(function (v, i) { return i === 0 || v !== triees[i - 1]; });
    var seuils = [];
    var rang;
    if (uniques.length <= NB_CLASSES) {
      rang = function (v) {
        var position = uniques.indexOf(v);
        if (uniques.length === 1) { return 3; }
        return 1 + Math.round(position * (NB_CLASSES - 1) / (uniques.length - 1));
      };
    } else {
      for (var i = 1; i < NB_CLASSES; i += 1) {
        var seuil = triees[Math.floor(i * triees.length / NB_CLASSES)];
        if (seuils.indexOf(seuil) === -1) { seuils.push(seuil); }
      }
      rang = function (v) {
        return 1 + seuils.filter(function (s) { return s <= v; }).length;
      };
    }
    var bornes = {};
    triees.forEach(function (v) {
      var r = rang(v);
      if (!bornes[r]) { bornes[r] = { mini: v, maxi: v }; }
      bornes[r].maxi = v;
    });
    return { rang: function (v) { return v > 0 ? rang(v) : 0; }, bornes: bornes };
  }

  function colorer() {
    if (!coucheZones) { return; }
    var indicateur = INDICATEURS[etat.indicateur];
    var groupes = parZone();
    var classes = null;
    if (indicateur) {
      classes = classer(Object.keys(groupes).map(function (zone) { return indicateur.calcul(groupes[zone]); }));
    }
    coucheZones.eachLayer(function (couche) {
      var trace = couche.getElement();
      if (!trace) { return; }
      for (var i = 1; i <= NB_CLASSES; i += 1) { trace.classList.remove('cl-' + i); }
      var ici = groupes[couche.feature.properties.nom] || [];
      var r = 0;
      if (classes && ici.length > 0) {
        r = classes.rang(indicateur.calcul(ici));
        if (r > 0) { trace.classList.add('cl-' + r); }
      }
      /* Nom posé sur un aplat pâle : la feuille sombre lui donne une encre foncée. */
      var bulle = couche.getTooltip();
      if (bulle && bulle.getElement()) { bulle.getElement().classList.toggle('cp-etiquette-pale', r >= 1 && r <= 3); }
      trace.classList.toggle('zone-choisie', etat.zoneChoisie === couche.feature.properties.nom);
    });
    dessinerLegende(indicateur, classes);
  }

  function dessinerLegende(indicateur, classes) {
    var bloc = parId('cp-legende-zones');
    var liste = parId('cp-legende-classes');
    vider(liste);
    bloc.hidden = !indicateur;
    parId('cp-legende').hidden = !indicateur;
    if (!indicateur) { return; }
    parId('cp-legende-titre').textContent = indicateur.titre + ', par ' + NIVEAUX[etat.niveau].nom.toLowerCase();
    Object.keys(classes.bornes).sort().forEach(function (r) {
      var borne = classes.bornes[r];
      var texte = borne.mini === borne.maxi ?
        nombre.format(borne.mini) + indicateur.unite :
        nombre.format(borne.mini) + ' à ' + nombre.format(borne.maxi) + indicateur.unite;
      var item = creer('li');
      item.appendChild(creer('span', 'cp-case cl-' + r));
      item.appendChild(creer('span', '', texte));
      liste.appendChild(item);
    });
    var vide = creer('li');
    vide.appendChild(creer('span', 'cp-case'));
    vide.appendChild(creer('span', '', etat.indicateur === 'retard' ? 'Aucun retard ou aucun projet' : 'Aucun projet'));
    liste.appendChild(vide);
  }

  /* ---------- Encart de survol ---------- */
  function encartRepos() {
    var encart = parId('cp-encart');
    vider(encart);
    encart.appendChild(creer('p', '', 'Survolez une zone ou un projet.'));
  }
  function encartZone(nom) {
    var ici = parZone()[nom] || [];
    var encart = parId('cp-encart');
    vider(encart);
    encart.appendChild(creer('p', 'cp-encart-sur', NIVEAUX[etat.niveau].nom));
    encart.appendChild(creer('p', 'cp-encart-nom', nomCourt(nom)));
    var liste = creer('dl');
    ligne(liste, 'Projets', ici.length);
    if (ici.length > 0) {
      ligne(liste, 'Montant', nombre.format(somme(ici, 'cout')) + ' Md FCFA');
      ligne(liste, 'Décaissé', nombre.format(tauxDecaisse(ici)) + ' %');
      ligne(liste, 'En retard', enRetard(ici));
    }
    encart.appendChild(liste);
  }
  function encartProjet(p) {
    var encart = parId('cp-encart');
    vider(encart);
    encart.appendChild(creer('p', 'cp-encart-sur', 'Projet, ' + p.ville));
    encart.appendChild(creer('p', 'cp-encart-nom', p.nom));
    var liste = creer('dl');
    ligne(liste, 'Bailleurs', p.bailleurs.join(', '));
    ligne(liste, 'Coût', nombre.format(p.cout) + ' Md FCFA');
    ligne(liste, 'Décaissé', nombre.format(p.decaisse) + ' %');
    ligne(liste, 'État', p.note);
    encart.appendChild(liste);
  }

  /* ---------- Volet de droite ---------- */
  var SECTIONS = { fonds: 'Fonds de carte', tableau: 'Tableau par zone', detail: 'Détail' };
  function ouvrirVolet(section, titre) {
    Object.keys(SECTIONS).forEach(function (cle) {
      parId('cp-volet-' + cle).hidden = cle !== section;
      var bouton = parId('cp-outil-' + cle);
      if (bouton) { bouton.setAttribute('aria-pressed', String(cle === section)); }
    });
    parId('cp-volet-titre').textContent = titre || SECTIONS[section];
    parId('cp-volet').hidden = false;
  }
  function fermerVolet() {
    parId('cp-volet').hidden = true;
    Object.keys(SECTIONS).forEach(function (cle) {
      var bouton = parId('cp-outil-' + cle);
      if (bouton) { bouton.setAttribute('aria-pressed', 'false'); }
    });
  }
  function boutonProjet(p) {
    var bouton = creer('button', 'cp-lien');
    bouton.type = 'button';
    bouton.appendChild(creer('span', 'cp-pastille point-' + p.etat));
    var texte = creer('span', '', p.nom);
    texte.appendChild(creer('small', '', p.ville + '. ' + p.note));
    bouton.appendChild(texte);
    bouton.addEventListener('click', function () { choisirProjet(p, true); });
    return bouton;
  }

  function detailZone(nom) {
    var ici = parZone()[nom] || [];
    var corps = parId('cp-volet-detail');
    vider(corps);
    corps.appendChild(creer('h3', '', nomCourt(nom)));
    corps.appendChild(creer('p', '', ici.length === 0 ?
      'Aucun projet affiché dans cette zone avec les critères en cours.' :
      ici.length + (ici.length > 1 ? ' projets, ' : ' projet, ') + nombre.format(somme(ici, 'cout')) +
      ' Md FCFA, décaissés à ' + nombre.format(tauxDecaisse(ici)) + ' %.'));
    var liste = creer('ul', 'cp-liste');
    ici.forEach(function (p) {
      var item = creer('li');
      item.appendChild(boutonProjet(p));
      liste.appendChild(item);
    });
    corps.appendChild(liste);
    ouvrirVolet('detail', NIVEAUX[etat.niveau].nom);
  }

  function detailProjet(p) {
    var corps = parId('cp-volet-detail');
    vider(corps);
    corps.appendChild(creer('h3', '', p.nom));
    corps.appendChild(creer('p', '', p.note));
    var liste = creer('dl');
    ligne(liste, 'Lieu', p.ville + ', région ' + p.region);
    ligne(liste, 'District', nomCourt(p.district));
    ligne(liste, 'Portefeuille', p.portefeuille);
    ligne(liste, 'Bailleurs', p.bailleurs.join(', '));
    ligne(liste, 'Coût total', nombre.format(p.cout) + ' Md FCFA');
    ligne(liste, 'Décaissé depuis l\'origine', nombre.format(p.decaisse) + ' %');
    ligne(liste, 'État', LIBELLES_ETAT[p.etat]);
    corps.appendChild(liste);
    /* L'adresse de la fiche ne vient jamais des données : la page la fixe, et seul un nom de page local est accepté. */
    var pageFiche = parId('carte').dataset.fiche || '';
    if (p.fiche === true && /^[a-z0-9-]+\.html$/.test(pageFiche)) {
      var lien = creer('a', 'bouton bouton-principal', 'Ouvrir la fiche du projet');
      lien.href = pageFiche;
      corps.appendChild(lien);
    } else {
      corps.appendChild(creer('p', '', 'Fiche de ce projet pas encore maquettée.'));
    }
    ouvrirVolet('detail', 'Projet');
  }

  function dessinerTableau() {
    var groupes = parZone();
    var corps = parId('cp-table-corps');
    vider(corps);
    var noms = Object.keys(groupes).sort(function (a, b) {
      return groupes[b].length - groupes[a].length || a.localeCompare(b, 'fr');
    });
    noms.forEach(function (nom) {
      var ici = groupes[nom];
      var rangee = creer('tr');
      var tete = creer('th');
      tete.scope = 'row';
      var bouton = creer('button', 'cp-lien', nomCourt(nom));
      bouton.type = 'button';
      bouton.addEventListener('click', function () { choisirZone(nom); });
      tete.appendChild(bouton);
      rangee.appendChild(tete);
      rangee.appendChild(creer('td', '', ici.length));
      rangee.appendChild(creer('td', '', nombre.format(somme(ici, 'cout'))));
      rangee.appendChild(creer('td', '', nombre.format(tauxDecaisse(ici)) + ' %'));
      rangee.appendChild(creer('td', '', enRetard(ici)));
      corps.appendChild(rangee);
    });
    var total = limites[etat.niveau] ? limites[etat.niveau].features.length : 0;
    parId('cp-table-note').textContent = noms.length + ' ' + NIVEAUX[etat.niveau].nom.toLowerCase() +
      (noms.length > 1 ? 's' : '') + ' avec au moins un projet affiché, sur ' + total + '. Montants en milliards de FCFA.';
  }

  /* ---------- Sélections ---------- */
  function choisirZone(nom) {
    etat.zoneChoisie = nom;
    etat.projetChoisi = null;
    coucheZones.eachLayer(function (couche) {
      if (couche.feature.properties.nom === nom) {
        carte.fitBounds(couche.getBounds(), marges(true));
        couche.bringToFront();
      }
    });
    colorer();
    marquerProjetChoisi();
    detailZone(nom);
  }
  function choisirProjet(p, centrer) {
    etat.projetChoisi = p.id;
    marquerProjetChoisi();
    if (centrer) { carte.setView([p.lat, p.lon], Math.max(carte.getZoom(), 9)); }
    detailProjet(p);
  }
  function marquerProjetChoisi() {
    Object.keys(marqueurs).forEach(function (id) {
      var trace = marqueurs[id].getElement();
      if (trace) { trace.classList.toggle('point-choisi', Number(id) === etat.projetChoisi); }
    });
  }
  function vueEnsemble() {
    etat.zoneChoisie = null;
    etat.projetChoisi = null;
    if (emprisePays) { carte.fitBounds(emprisePays, marges()); }
    colorer();
    marquerProjetChoisi();
    fermerVolet();
  }

  /* Un nom de zone recouvert par un point de projet est masqué ; il reste lisible au survol. */
  function degagerEtiquettes() {
    if (!coucheZones) { return; }
    var cadres = Object.keys(marqueurs).map(function (id) {
      var trace = marqueurs[id].getElement();
      return trace ? trace.getBoundingClientRect() : null;
    }).filter(Boolean);
    coucheZones.eachLayer(function (couche) {
      var bulle = couche.getTooltip();
      var element = bulle ? bulle.getElement() : null;
      if (!element) { return; }
      var e = element.getBoundingClientRect();
      var recouverte = cadres.some(function (c) {
        return c.left < e.right && c.right > e.left && c.top < e.bottom && c.bottom > e.top;
      });
      element.classList.toggle('cp-etiquette-cachee', recouverte);
    });
  }
  carte.on('zoomend', degagerEtiquettes);

  /* ---------- Dessin ---------- */
  function dessinerPoints() {
    couchePoints.clearLayers();
    marqueurs = {};
    visibles().forEach(function (p) {
      var marqueur = L.circleMarker([p.lat, p.lon], {
        pane: 'points', radius: 7, className: 'point point-' + p.etat, bubblingMouseEvents: false
      });
      marqueur.on('mouseover', function () { marqueur.setRadius(9); encartProjet(p); });
      marqueur.on('mouseout', function () { marqueur.setRadius(7); encartRepos(); });
      marqueur.on('click', function () { choisirProjet(p, false); });
      marqueur.addTo(couchePoints);
      marqueurs[p.id] = marqueur;
    });
    marquerProjetChoisi();
    degagerEtiquettes();
    var liste = visibles();
    var bilan = parId('cp-bilan');
    vider(bilan);
    bilan.appendChild(creer('strong', '', liste.length + (liste.length > 1 ? ' projets affichés' : ' projet affiché')));
    bilan.appendChild(document.createTextNode(' sur ' + projets.length + ', ' + nombre.format(somme(liste, 'cout')) + ' Md FCFA.'));
  }

  function dessinerZones() {
    if (coucheZones) { carte.removeLayer(coucheZones); }
    var niveau = NIVEAUX[etat.niveau];
    carte.getContainer().classList.toggle('niveau-sp', etat.niveau === 'sp');
    coucheZones = L.geoJSON(limites[etat.niveau], {
      style: { className: 'zone' },
      onEachFeature: function (entite, couche) {
        var nom = entite.properties.nom;
        couche.on('mouseover', function () {
          var trace = couche.getElement();
          if (trace) { trace.classList.add('zone-survol'); }
          encartZone(nom);
        });
        couche.on('mouseout', function () {
          var trace = couche.getElement();
          if (trace) { trace.classList.remove('zone-survol'); }
          encartRepos();
        });
        couche.on('click', function () { choisirZone(nom); });
        if (niveau.etiquettes) {
          couche.bindTooltip(creer('span', '', nomCourt(nom)), {
            permanent: true, direction: 'center', className: 'cp-etiquette', pane: 'etiquettes', interactive: false
          });
        }
      }
    }).addTo(carte);
    if (!emprisePays) {
      emprisePays = coucheZones.getBounds();
      carte.fitBounds(emprisePays, marges());
      carte.setMaxBounds(emprisePays.pad(0.6));
      carte.setMinZoom(Math.floor(carte.getZoom()) - 1);
    }
    colorer();
    degagerEtiquettes();
  }

  function chargerNiveau() {
    etat.zoneChoisie = null;
    if (limites[etat.niveau]) {
      dessinerZones();
      rafraichirVolet();
      return Promise.resolve();
    }
    return fetch(NIVEAUX[etat.niveau].fichier)
      .then(function (reponse) {
        if (!reponse.ok) { throw new Error('HTTP ' + reponse.status); }
        return reponse.json();
      })
      .then(function (donnees) {
        limites[etat.niveau] = donnees;
        dessinerZones();
        rafraichirVolet();
      })
      .catch(function () {
        signaler('Les limites administratives n\'ont pas pu être chargées. Ouvrez la page par le serveur local, pas comme fichier.');
      });
  }

  function rafraichirVolet() {
    if (!parId('cp-volet').hidden && !parId('cp-volet-tableau').hidden) { dessinerTableau(); }
    if (!parId('cp-volet').hidden && !parId('cp-volet-detail').hidden) { fermerVolet(); }
  }

  function changerFond(cle) {
    if (coucheFond) { carte.removeLayer(coucheFond); coucheFond = null; }
    etat.fond = cle;
    var fond = FONDS[cle];
    carte.getContainer().classList.toggle('avec-fond', Boolean(fond));
    if (!fond) { return; }
    var alerteFaite = false;
    coucheFond = L.tileLayer(fond.url, { maxZoom: 17, maxNativeZoom: fond.zoomMaxi, attribution: fond.mention });
    coucheFond.on('tileerror', function () {
      if (alerteFaite) { return; }
      alerteFaite = true;
      signaler('Fond en ligne indisponible : vérifiez la connexion. La carte « Sans fond » reste utilisable.');
    });
    coucheFond.addTo(carte);
  }

  /* ---------- Commandes ---------- */
  function ecouterRadios(nom, action) {
    Array.prototype.forEach.call(document.querySelectorAll('input[name="' + nom + '"]'), function (radio) {
      radio.addEventListener('change', function () { if (radio.checked) { action(radio.value); } });
    });
  }
  function remplirListe(id, valeurs) {
    var liste = parId(id);
    valeurs.sort(function (a, b) { return a.localeCompare(b, 'fr'); }).forEach(function (valeur) {
      var option = creer('option', '', valeur);
      option.value = valeur;
      liste.appendChild(option);
    });
  }
  function filtresChanges() {
    dessinerPoints();
    colorer();
    rafraichirVolet();
  }

  function brancher() {
    ecouterRadios('niveau', function (valeur) {
      if (!NIVEAUX[valeur]) { return; }
      etat.niveau = valeur;
      chargerNiveau();
    });
    ecouterRadios('indicateur', function (valeur) {
      etat.indicateur = INDICATEURS[valeur] ? valeur : 'aucun';
      colorer();
    });
    ecouterRadios('fond', function (valeur) {
      parId('cp-erreur').hidden = true;
      changerFond(Object.prototype.hasOwnProperty.call(FONDS, valeur) ? valeur : 'aucun');
    });
    Array.prototype.forEach.call(document.querySelectorAll('input[name="etat"]'), function (case_) {
      case_.addEventListener('change', function () {
        etat.etats[case_.value] = case_.checked;
        filtresChanges();
      });
    });
    parId('cp-portefeuille').addEventListener('change', function (evenement) {
      etat.portefeuille = evenement.target.value;
      filtresChanges();
    });
    parId('cp-bailleur').addEventListener('change', function (evenement) {
      etat.bailleur = evenement.target.value;
      filtresChanges();
    });
    parId('cp-replier').addEventListener('click', function () {
      var replie = parId('cp-donnees').classList.toggle('replie');
      parId('cp-replier').setAttribute('aria-expanded', String(!replie));
      parId('cp-legende').classList.toggle('replie-voisin', replie);
    });
    parId('cp-outil-tableau').addEventListener('click', function () {
      if (!parId('cp-volet').hidden && !parId('cp-volet-tableau').hidden) { fermerVolet(); return; }
      dessinerTableau();
      ouvrirVolet('tableau');
    });
    parId('cp-outil-fonds').addEventListener('click', function () {
      if (!parId('cp-volet').hidden && !parId('cp-volet-fonds').hidden) { fermerVolet(); return; }
      ouvrirVolet('fonds');
    });
    parId('cp-outil-ensemble').addEventListener('click', vueEnsemble);
    parId('cp-outil-imprimer').addEventListener('click', function () { window.print(); });
    parId('cp-volet-fermer').addEventListener('click', fermerVolet);
  }

  /* Le navigateur peut restaurer les choix au rechargement : l'état part des commandes affichées. */
  function lireCommandes() {
    function coche(nom) {
      var radio = document.querySelector('input[name="' + nom + '"]:checked');
      return radio ? radio.value : '';
    }
    if (NIVEAUX[coche('niveau')]) { etat.niveau = coche('niveau'); }
    if (INDICATEURS[coche('indicateur')]) { etat.indicateur = coche('indicateur'); }
    Array.prototype.forEach.call(document.querySelectorAll('input[name="etat"]'), function (case_) {
      etat.etats[case_.value] = case_.checked;
    });
    etat.portefeuille = parId('cp-portefeuille').value;
    etat.bailleur = parId('cp-bailleur').value;
    if (FONDS[coche('fond')]) { changerFond(coche('fond')); }
  }

  /* Une entrée mal formée est écartée seule, sans faire tomber la carte. */
  function valide(p) {
    return p && typeof p.nom === 'string' && typeof p.portefeuille === 'string' &&
      isFinite(p.lat) && typeof p.lat === 'number' && isFinite(p.lon) && typeof p.lon === 'number' &&
      typeof p.cout === 'number' && isFinite(p.cout) && typeof p.decaisse === 'number' &&
      Array.isArray(p.bailleurs) && Object.prototype.hasOwnProperty.call(LIBELLES_ETAT, p.etat);
  }

  /* ---------- Démarrage ---------- */
  encartRepos();
  brancher();
  fetch('carte/projets.json')
    .then(function (reponse) {
      if (!reponse.ok) { throw new Error('HTTP ' + reponse.status); }
      return reponse.json();
    })
    .then(function (donnees) {
      /* Périmètre de la page (maquette) : simple filtre d'affichage, PAS une protection. Le fichier complet est
         téléchargé par le navigateur. Dans l'application, le serveur ne renvoie que le périmètre de la session. */
      var perimetre = parId('carte').dataset;
      projets = donnees.filter(valide).filter(function (p) {
        return (!perimetre.portefeuille || p.portefeuille === perimetre.portefeuille) &&
          (!perimetre.projet || String(p.id) === perimetre.projet);
      });
      if (perimetre.portefeuille || perimetre.projet) { parId('cp-portefeuille').parentNode.hidden = true; }
      if (perimetre.projet) { parId('cp-bailleur').parentNode.hidden = true; }
      var portefeuilles = [];
      var bailleurs = [];
      projets.forEach(function (p) {
        if (portefeuilles.indexOf(p.portefeuille) === -1) { portefeuilles.push(p.portefeuille); }
        p.bailleurs.forEach(function (b) { if (bailleurs.indexOf(b) === -1) { bailleurs.push(b); } });
      });
      remplirListe('cp-portefeuille', portefeuilles);
      remplirListe('cp-bailleur', bailleurs);
      lireCommandes();
      return chargerNiveau();
    })
    .then(dessinerPoints)
    .catch(function () {
      signaler('Les projets n\'ont pas pu être chargés. Ouvrez la page par le serveur local, pas comme fichier.');
    });
}());
