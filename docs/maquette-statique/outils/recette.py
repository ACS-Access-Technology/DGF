#!/usr/bin/env python3
"""Recette statique de la maquette. Usage : python3 outils/recette.py [profil ...]
Contrôle les fragments de maquette/vues et les pages assemblées :
 - chaque classe utilisée existe dans dgf.css (ou carte.css, leaflet.css pour la carte) ;
 - chaque lien interne mène à un fichier existant ;
 - aucun <script>, aucun attribut style=, aucun gestionnaire on...= dans un fragment ;
 - la politique de sécurité de contenu est présente dans chaque page assemblée ;
 - chaque icône utilisée a son fichier et sa règle.
Code de sortie 0 si tout passe, 1 sinon."""
import re
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent / "maquette"


def classes_definies(*fichiers):
    trouvees = set()
    for f in fichiers:
        css = re.sub(r"/\*.*?\*/", "", (RACINE / f).read_text(encoding="utf-8"), flags=re.S)
        css = re.sub(r"\{[^{}]*\}", "{}", css)
        trouvees |= set(re.findall(r"\.(-?[A-Za-z_][\w-]*)", css))
    return trouvees


ONGLETS = {"financements", "ptba", "sigobe", "conditions", "dossiers", "decaissements", "marches", "echeances", "visites", "historique"}


def main():
    profils = sys.argv[1:]
    base = classes_definies("dgf.css", "dgf-ajouts.css")
    carte = base | classes_definies("carte/carte.css", "carte/leaflet.css")
    erreurs = []
    fragments = sorted(RACINE.glob("vues/*/*.html"))
    if profils:
        fragments = [f for f in fragments if f.parent.name in profils]
    for f in fragments:
        nom = f"vues/{f.parent.name}/{f.name}"
        texte = f.read_text(encoding="utf-8")
        connues = carte if "options: carte" in texte else base
        for attribut in re.findall(r'class="([^"]*)"', texte):
            for classe in attribut.split():
                if classe not in connues:
                    erreurs.append(f"{nom} : classe inconnue « {classe} »")
        if re.search(r"<script|<style|<meta|<iframe|<base|<object|<embed|\sstyle\s*=|\son[a-z]+\s*=", texte, re.I):
            erreurs.append(f"{nom} : script, style en ligne, balise ou gestionnaire d'événement interdit")
        if re.search(r"(?:href|src|action)\s*=\s*(?:'|[^\s\"'])", texte, re.I):
            erreurs.append(f"{nom} : attribut d'adresse sans guillemets doubles")
        for cible in re.findall(r'(?:href|src)="([^"#][^"]*)"', texte, re.I):
            if re.match(r"(https?:|data:|mailto:)", cible):
                erreurs.append(f"{nom} : lien externe « {cible} »")
            elif not (RACINE / re.split(r"[?#]", cible)[0]).exists():
                erreurs.append(f"{nom} : lien cassé « {cible} »")
            elif "?" in cible and not re.fullmatch(r"[a-z-]+\.html\?(p=\d{1,2}|n=\d{4}-\d{4}|b=[A-Za-z+]+|pf=[A-Za-zé]+)(#[a-z]+)?", cible):
                erreurs.append(f"{nom} : paramètre d'adresse inattendu « {cible} »")
        if re.search(r'href="#"', texte):
            erreurs.append(f"{nom} : lien sans destination (href=\"#\")")
        for ancre in re.findall(r'href="#([^"]+)"', texte):
            if ancre not in ONGLETS and f'id="{ancre}"' not in texte:
                erreurs.append(f"{nom} : ancre sans cible « #{ancre} »")
        for icone in re.findall(r"\bi-([a-z0-9-]+)", " ".join(re.findall(r'class="([^"]*)"', texte))):
            if not (RACINE / "icones" / f"{icone}.svg").exists():
                erreurs.append(f"{nom} : icône sans fichier « {icone} »")
        for suffixe in ("", "-sombre"):
            page = RACINE / f"{f.parent.name}-{f.stem}{suffixe}.html"
            if not page.exists():
                erreurs.append(f"{nom} : page assemblée absente ({page.name}), lancer outils/assembler.py")
            elif "Content-Security-Policy" not in page.read_text(encoding="utf-8"):
                erreurs.append(f"{page.name} : politique de sécurité de contenu absente")
            else:
                assemblee = page.read_text(encoding="utf-8")
                if 'href="#"' in assemblee:
                    erreurs.append(f"{page.name} : lien sans destination (href=\"#\")")
                for cible in re.findall(r'href="([a-z0-9-]+\.html)[^"]*"', assemblee):
                    if not (RACINE / cible).exists():
                        erreurs.append(f"{page.name} : lien cassé « {cible} »")
                    elif suffixe and not cible.endswith("-sombre.html"):
                        erreurs.append(f"{page.name} : lien qui quitte le thème sombre « {cible} »")
    for e in sorted(set(erreurs)):
        print(e)
    print(f"{len(fragments)} fragments contrôlés, {len(set(erreurs))} anomalies")
    sys.exit(1 if erreurs else 0)


if __name__ == "__main__":
    main()
