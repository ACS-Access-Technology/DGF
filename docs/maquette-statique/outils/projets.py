#!/usr/bin/env python3
"""Tire la liste des projets des écrans déjà validés et l'écrit en lecture seule
pour le JavaScript : maquette/js/dgf-projets.js.

Source : le tableau « Tous les projets » (vues/dg/projets.html, 31 lignes) complété
par les cartes du chargé de suivi (vues/charge/projets.html, son portefeuille).
Aucune valeur n'est inventée ici : un champ absent des écrans reste absent."""
import html
import json
import pathlib
import re

RACINE = pathlib.Path(__file__).resolve().parent.parent / "maquette"
PROJET_UGP = 2  # Le coordonnateur d'UGP de la maquette suit le projet n° 2.


def texte(fragment):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", fragment))).strip()


def du_tableau():
    source = (RACINE / "vues/dg/projets.html").read_text(encoding="utf-8")
    projets = {}
    for ligne in re.findall(r"<tr class=\"pa-[a-z]+\">.*?</tr>", source, re.S):
        tete = re.search(r"<th scope=\"row\"><a href=\"[^\"]*\">(.*?)</a><small>N° (\d+), (.*?)</small></th>", ligne, re.S)
        cellules = re.findall(r"<td[^>]*>(.*?)</td>", ligne, re.S)
        assert tete and len(cellules) == 5, ligne[:120]
        etat = re.search(r"<span class=\"pa-etat[^\"]*\">(.*?)</span>(?:<span class=\"pa-sous\">(.*?)</span>)?", cellules[2], re.S)
        echeance = re.match(r"(.*?)(?:<span class=\"pa-sous\">(.*?)</span>)?$", cellules[3], re.S)
        numero = int(tete.group(2))
        projets[numero] = {
            "n": numero, "nom": texte(tete.group(1)), "lieu": texte(tete.group(3)),
            "portefeuille": texte(cellules[0]), "bailleurs": [b.strip() for b in texte(cellules[1]).split(",")],
            "etat": texte(etat.group(1)), "etatDetail": texte(etat.group(2) or ""),
            "critique": "pa-etat-r" in cellules[2],
            "echeance": texte(echeance.group(1)), "echeanceDetail": texte(echeance.group(2) or ""),
            "decaisse": int(re.search(r"<span>(\d+) %</span>", cellules[4]).group(1)),
        }
    return projets


def des_cartes(projets):
    source = (RACINE / "vues/charge/projets.html").read_text(encoding="utf-8")
    suivis = []
    for carte in re.findall(r"<li class=\"pj-carte.*?</li>", source, re.S):
        nom = texte(re.search(r"<h3 class=\"pj-nom\">(.*?)</h3>", carte, re.S).group(1))
        reference = re.search(r"<span class=\"pj-ref\">N° (\d+), (.*?)</span>", carte)
        numero = int(reference.group(1))
        assert numero in projets and projets[numero]["nom"] == nom, (numero, nom)
        montant = re.search(r"<p class=\"pj-montant\">(.*?)</p>", carte, re.S)
        temps = re.search(r"<strong>(\d+) %</strong><span>Temps écoulé</span>", carte)
        lieu = re.search(r"<p class=\"pj-lieu\">.*?<span>(.*?)</span>", carte, re.S)
        projets[numero].update({"secteur": texte(reference.group(2)), "montant": texte(montant.group(1)),
                                "lieuComplet": texte(lieu.group(1)), "suiviCharge": True})
        if temps:
            projets[numero]["tempsEcoule"] = int(temps.group(1))
        suivis.append(numero)
    return suivis


def lire():
    projets = du_tableau()
    des_cartes(projets)
    projets[PROJET_UGP]["suiviUgp"] = True
    return [projets[n] for n in sorted(projets)]


def ecrire():
    liste = lire()
    corps = json.dumps(liste, ensure_ascii=False, indent=1)
    (RACINE / "js/dgf-projets.js").write_text(
        "/* Fichier produit par outils/projets.py à partir des écrans. Ne pas modifier à la main.\n"
        "   Liste en lecture seule : elle n'entre pas dans l'état enregistré. */\n"
        "(function (racine) {\n  'use strict';\n  var DGF = racine.DGF = racine.DGF || {};\n"
        "  DGF.projets = Object.freeze(" + corps.replace("\n", "\n  ") + ".map(Object.freeze));\n"
        "})(typeof window !== 'undefined' ? window : globalThis);\n", encoding="utf-8")
    return liste


if __name__ == "__main__":
    print(len(ecrire()), "projets écrits")
