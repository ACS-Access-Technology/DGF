#!/usr/bin/env python3
"""Assemble les pages de la maquette : gabarit commun + fragment <main> par écran.

Usage : python3 outils/assembler.py            (depuis la racine du projet)
Entrée : maquette/gabarit/profils.json, maquette/vues/<profil>/<page>.html
Sortie : maquette/<profil>-<page>.html et maquette/<profil>-<page>-sombre.html

Un fragment commence par un commentaire d'en-tête :
<!--
titre: Titre de l'onglet du navigateur
actif: page du menu à marquer comme courante (par défaut, la page elle-même)
options: carte        (facultatif : charge Leaflet et le script de la carte)
-->
puis contient uniquement <main class="contenu"> ... </main>.
"""
import hashlib
import html
import json
import re
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent / "maquette"
CSP = "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'"
CSP_CARTE = ("default-src 'self'; script-src 'self'; style-src 'self'; "
             "img-src 'self' data: https://tile.openstreetmap.org https://a.tile.opentopomap.org https://b.tile.opentopomap.org https://c.tile.opentopomap.org; "
             "connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'")
ENTETE = re.compile(r"\A\s*<!--(.*?)-->", re.S)


def lire_fragment(chemin):
    texte = chemin.read_text(encoding="utf-8")
    trouve = ENTETE.match(texte)
    if not trouve:
        sys.exit(f"{chemin} : commentaire d'en-tête manquant")
    meta = {}
    for ligne in trouve.group(1).strip().splitlines():
        cle, _, valeur = ligne.partition(":")
        meta[cle.strip()] = valeur.strip()
    corps = texte[trouve.end():].strip()
    if not corps.startswith("<main") or not corps.endswith("</main>"):
        sys.exit(f"{chemin} : le fragment doit contenir un seul <main> ... </main>")
    if "titre" not in meta:
        sys.exit(f"{chemin} : « titre: » manquant")
    return meta, corps


def menu(cle_profil, profil, actif, pages):
    lignes = []
    for groupe in profil["menu"]:
        lignes.append(f'      <p class="menu-titre">{html.escape(groupe["titre"])}</p>')
        for lien in groupe["liens"]:
            cible = f'{cle_profil}-{lien["page"]}.html' if (cle_profil, lien["page"]) in pages else "#"
            courant = ' aria-current="page"' if lien["page"] == actif else ""
            compte = f'<span class="compte">{lien["compte"]}</span>' if lien.get("compte") else ""
            lignes.append(
                f'      <a href="{cible}"{courant}><span class="icone i-{lien["icone"]}" aria-hidden="true"></span>'
                f'{html.escape(lien["libelle"])}{compte}</a>')
    return "\n".join(lignes)


def empreinte(feuille):
    """Empreinte courte du contenu : l'adresse change quand la feuille change, le navigateur ne ressert plus une ancienne copie."""
    return hashlib.sha256((RACINE / feuille).read_bytes()).hexdigest()[:10]


SCRIPTS_POC = ["js/dgf-dates.js", "js/dgf-donnees.js", "js/dgf-projets.js", "js/dgf-moteur.js", "js/dgf-stockage.js", "js/dgf-ecrans.js"]


def scripts_poc():
    """Scripts du POC, toujours en fichiers (jamais en ligne : la CSP l'interdit)."""
    return "".join(f'<script src="{f}?v={empreinte(f)}"></script>\n' for f in SCRIPTS_POC)


def page(cle_profil, cle_page, profil, meta, corps, date, pages, sombre):
    carte = "carte" in meta.get("options", "")
    feuilles = ["dgf.css", "dgf-ajouts.css"] + (["carte/leaflet.css", "carte/carte.css"] if carte else [])
    if sombre:
        feuilles += ["dgf-sombre.css"] + (["carte/carte-sombre.css"] if carte else [])
    liens = "\n".join(f'  <link rel="stylesheet" href="{f}?v={empreinte(f)}">' for f in feuilles)
    alertes = profil["alertes"]
    cloche = (f'<a class="entete-cloche" href="{cle_profil}-alertes.html" data-dgf="cloche" aria-label="{alertes} alertes ouvertes">'
              if (cle_profil, "alertes") in pages else
              f'<a class="entete-cloche" href="{cle_profil}-{"accueil" if (cle_profil, "accueil") in pages else profil["menu"][0]["liens"][0]["page"]}.html" data-dgf="cloche" aria-label="{alertes} alertes ouvertes">')
    pastille = f'<span class="pastille" aria-hidden="true">{alertes}</span>' if alertes else ""
    scripts = ('<script src="carte/leaflet.js"></script>\n<script src="carte/carte.js"></script>\n' if carte else "") + scripts_poc()
    colonne = ' class="colonne-carte"' if carte else ""
    sortie = f"""<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="{CSP_CARTE if carte else CSP}">
  <link rel="icon" href="data:,">
  <title>{html.escape(meta["titre"])} · Suivi des projets DGF</title>
{liens}
</head>
<body>
<div class="application">

  <aside class="barre">
    <div class="barre-marque">
      <span class="barre-logo"><img src="images/dgf.png" alt="DGF"></span>
      <span>Suivi des projets<small>DSEPPP</small></span>
    </div>
    <nav class="menu" aria-label="Menu principal">
{menu(cle_profil, profil, meta.get("actif", cle_page), pages)}
    </nav>
    <div class="barre-pied">
      <span class="initiales" aria-hidden="true">{html.escape(profil["initiales"])}</span>
      <span><strong>{html.escape(profil["personne"])}</strong>{html.escape(profil["role"])}</span>
    </div>
  </aside>

  <div{colonne}>
    <header class="entete">
      <div class="entete-groupe">Profil <strong>{html.escape(profil["profil"])}</strong><a class="entete-bouton" href="profils.html">Changer</a></div>
      <div class="entete-groupe">
        <span class="icone icone-petite i-calendar" aria-hidden="true"></span>
        Date simulée <strong data-dgf="date-simulee">{html.escape(date)}</strong>
        <button type="button" data-dgf="avancer">Avancer d'un jour</button>
      </div>
      <span class="entete-espace"></span>
      <span class="entete-demo" data-dgf="annonce" aria-live="polite">Démonstration, données fictives</span>
      {cloche}
        <span class="icone i-bell" aria-hidden="true"></span>{pastille}
      </a>
    </header>

    {corps}
  </div>
</div>
{scripts}</body>
</html>
"""
    if sombre:
        noms = {f"{p}-{q}" for p, q in pages} | {"profils", "systeme"}
        sortie = re.sub(r'(href|data-fiche)="([a-z0-9-]+)\.html([?#][^"]*)?"',
                        lambda m: f'{m.group(1)}="{m.group(2)}-sombre.html{m.group(3) or ""}"' if m.group(2) in noms else m.group(0),
                        sortie)
    return sortie


def page_profils(config, pages, sombre):
    """Page d'entrée : choix du profil de démonstration."""
    suffixe = "-sombre" if sombre else ""
    cartes = []
    for cle, profil in config["profils"].items():
        premiere = next((lien["page"] for groupe in profil["menu"] for lien in groupe["liens"]
                         if (cle, lien["page"]) in pages), None)
        cible = f"{cle}-{premiere}{suffixe}.html" if premiere else "#"
        cartes.append(f"""      <li><a class="profil-carte" href="{cible}">
        <span class="initiales" aria-hidden="true">{html.escape(profil["initiales"])}</span>
        <span class="profil-texte"><strong>{html.escape(profil["profil"])}</strong>
        <span>{html.escape(profil["personne"])}</span>
        <small>{html.escape(profil["mission"])}. {html.escape(profil["perimetre"])}.</small></span>
      </a></li>""")
    feuilles = ["dgf.css", "dgf-ajouts.css"] + (["dgf-sombre.css"] if sombre else [])
    liens = "\n".join(f'  <link rel="stylesheet" href="{f}?v={empreinte(f)}">' for f in feuilles)
    autre = ('<a href="profils.html">Thème clair</a>' if sombre else '<a href="profils-sombre.html">Thème sombre</a>')
    return f"""<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="{CSP}">
  <link rel="icon" href="data:,">
  <title>Choisir un profil · Suivi des projets DGF</title>
{liens}
</head>
<body>
<main class="profils">
  <div class="profils-tete">
    <span class="barre-logo"><img src="images/dgf.png" alt="DGF"></span>
    <div><h1 class="titre-page">Suivi des projets</h1>
    <p class="sous-titre">Démonstration, données fictives. Date simulée : <span data-dgf="date-profils">{html.escape(config["date_simulee"])}</span>. Choisissez un profil, dans l'ordre du circuit d'un dossier. Le bouton « Changer », en haut de chaque écran, ramène ici.</p></div>
  </div>
  <ul class="profils-liste">
{chr(10).join(cartes)}
  </ul>
  <p class="profils-pied"><a href="systeme{suffixe}.html">Design system de la plateforme</a> {autre}</p>
</main>
{scripts_poc()}</body>
</html>
"""


def main():
    config = json.loads((RACINE / "gabarit" / "profils.json").read_text(encoding="utf-8"))
    fragments = {}
    for chemin in sorted((RACINE / "vues").glob("*/*.html")):
        cle_profil = chemin.parent.name
        if cle_profil not in config["profils"]:
            sys.exit(f"{chemin} : profil inconnu « {cle_profil} »")
        fragments[(cle_profil, chemin.stem)] = lire_fragment(chemin)
    pages = set(fragments)
    ajouts = ["/* dgf-ajouts.css : fichier produit par outils/assembler.py à partir de gabarit/ajouts/*.css. Ne pas modifier ici. */\n"]
    for feuille in sorted((RACINE / "gabarit" / "ajouts").glob("*.css")):
        ajouts.append(f"\n/* ===== {feuille.name} ===== */\n" + feuille.read_text(encoding="utf-8"))
    (RACINE / "dgf-ajouts.css").write_text("".join(ajouts), encoding="utf-8")
    for (cle_profil, cle_page), (meta, corps) in fragments.items():
        profil = config["profils"][cle_profil]
        for sombre in (False, True):
            nom = f"{cle_profil}-{cle_page}{'-sombre' if sombre else ''}.html"
            (RACINE / nom).write_text(
                page(cle_profil, cle_page, profil, meta, corps, config["date_simulee"], pages, sombre),
                encoding="utf-8")
    for sombre in (False, True):
        (RACINE / f"profils{'-sombre' if sombre else ''}.html").write_text(page_profils(config, pages, sombre), encoding="utf-8")
    print(f"{len(fragments)} écrans assemblés, {2 * len(fragments)} pages écrites")


if __name__ == "__main__":
    main()
