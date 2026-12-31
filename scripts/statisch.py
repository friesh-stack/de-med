#!/usr/bin/env python3
"""Schreibt die Klinikliste fest ins HTML (für Google) und erzeugt je Stadt eine eigene Seite aus index.html."""
import html, json, os, re
B = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STAEDTE = ["Berlin", "Hamburg", "München", "Köln", "Frankfurt", "Essen", "Hannover", "Stuttgart", "Düsseldorf", "Leipzig", "Nürnberg", "Dresden", "Bremen", "Heidelberg", "Oldenburg"]
e = html.escape
def slug(s):
    for a, b in (("ä", "ae"), ("ö", "oe"), ("ü", "ue"), ("ß", "ss")): s = s.lower().replace(a, b)
    return re.sub(r"[^a-z0-9]+", "-", s)
liste = lambda ks: "<ul>" + "".join(f'<li><b>{e(k["n"])}</b>, {e(k["o"])}: {k["b"]} Betten</li>' for k in ks) + "</ul>"
def main():
    ks = json.load(open(f"{B}/kliniken.json", encoding="utf-8"))["kliniken"]
    s = open(f"{B}/index.html", encoding="utf-8").read()
    setze = lambda t, l: re.sub(r"<!--LISTE-->.*?<!--/LISTE-->", lambda m: "<!--LISTE-->" + l + "<!--/LISTE-->", t, flags=re.S)
    s = setze(s, liste([k for k in ks if k.get("u")])); open(f"{B}/index.html", "w", encoding="utf-8").write(s)
    for st in STAEDTE:
        l = [k for k in ks if k["o"] == st]; b = f'{sum(k["b"] for k in l):,}'.replace(",", ".")
        t = setze(s, liste(l)).replace('data-stadt=""', f'data-stadt="{st}"')
        t = t.replace('rel="canonical" href="https://de-med.de/"', f'rel="canonical" href="https://de-med.de/krankenhaeuser-{slug(st)}.html"')
        t = re.sub(r"<title>.*?</title>", f"<title>Krankenhäuser und Ärzte in {st}</title>", t)
        t = re.sub(r'(<meta name="description" content=")[^"]*', rf"\g<1>{len(l)} Krankenhäuser in {st} nach Größe mit Notfallstufe und Karte, dazu Hausärzte und Fachärzte und die aktuelle Grippewelle.", t)
        t = re.sub(r'(<h1 id="h1">).*?(</h1>)', rf"\g<1>Krankenhäuser und Ärzte in {st}\g<2>", t)
        t = re.sub(r'(<p id="heroP">).*?(</p>)', rf"\g<1>{len(l)} Krankenhäuser mit zusammen {b} Betten, dazu Hausärzte und Fachärzte auf der Karte.\g<2>", t)
        open(f"{B}/krankenhaeuser-{slug(st)}.html", "w", encoding="utf-8").write(t)
if __name__ == "__main__": main()
