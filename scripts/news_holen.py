#!/usr/bin/env python3
"""Sammelt täglich Medizin-Meldungen (nur Überschrift, Quelle, Datum, Link) und schreibt news.json. Nur Standardbibliothek."""
import json, os, re, sys, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
B = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STAEDTE = ["Berlin", "Hamburg", "München", "Köln", "Frankfurt", "Essen", "Hannover", "Stuttgart", "Düsseldorf", "Leipzig", "Nürnberg", "Dresden", "Bremen", "Heidelberg", "Oldenburg"]
PASST = re.compile(r"klinik|krankenh|\bärzt|\barzt|praxis|medizin|patient|krebs|tumor|protein|therapie|impf|grippe|influenza|virus|\brki\b|charité|dkfz|wirkstoff|medikament|gesundheit|diagnos|operation|herz|zell", re.I)
# Straftaten, Unfälle, Werbung und Heilsversprechen bleiben draußen
NICHT = re.compile(r"messer|attacke|mord|getötet|tödlich|missbrauch|vergewalt|razzia|überfall|festgenommen|staatsanwalt|unfall|verletzt|suizid|tierarzt|tierklinik|horoskop|böller|silvester|feuerwerk|\bbrand(?!enburg)|baugebiet|versteiger|gedicht|tankgut|surfer|aktie|börse|kurs(ziel|sprung)|wunder(mittel|pille)|abnehm|gewinnspiel|anzeige:", re.I)
def ort_von(t, q):
    t, q = (x.replace("Frankfurt (Oder)", "").replace("Frankfurter Allgemeine", "") for x in (t, q))
    return next((o for text in (t, q) for o in STAEDTE if re.search(r"\b" + o, text)), "")
def passt(t, q):
    return q not in ("Vietnam.vn", "KarloBag.eu") and bool(PASST.search(t)) and not NICHT.search(t)
def parse(xml, grenze):
    out = []
    for i in ET.fromstring(xml).findall(".//item"):
        t, l, q = (i.findtext("title") or "").strip(), (i.findtext("link") or "").strip(), (i.findtext("source") or "").strip()
        try: d = parsedate_to_datetime(i.findtext("pubDate"))
        except (TypeError, ValueError): continue
        if d.tzinfo is None: d = d.replace(tzinfo=timezone.utc)
        if q and t.endswith(" - " + q): t = t[:-len(q) - 3]
        if t and l.startswith("http") and d >= grenze and passt(t, q):
            out.append({"titel": re.sub(r"\s+", " ", t)[:200], "quelle": q[:80], "datum": d.isoformat(), "o": ort_von(t, q), "link": l})
    return sorted(out, key=lambda x: x["datum"], reverse=True)
def main():
    c = json.load(open(f"{B}/quellen.json", encoding="utf-8")); grenze = datetime.now(timezone.utc) - timedelta(days=c["max_alter_tage"])
    alle, da = [], set()
    for f in c["suchen"]:
        u = "https://news.google.com/rss/search?" + urllib.parse.urlencode({"q": f["suche"] + f" when:{c['max_alter_tage']}d", "hl": "de", "gl": "DE", "ceid": "DE:de"})
        try:
            with urllib.request.urlopen(u, timeout=25) as r: m = parse(r.read(), grenze)
        except Exception as ex: print("  !", f["suche"], ex, file=sys.stderr); continue
        n = 0
        for x in m:
            k = re.sub(r"\W", "", x["titel"].lower())[:60]
            if k in da or n >= c["max_pro_suche"]: continue
            da.add(k); x["k"] = f.get("k", ""); alle.append(x); n += 1
        print(f"  {n:2d}  {f['suche']}")
    if len(alle) < 3: print("Zu wenig Meldungen, news.json bleibt unverändert."); return
    alle.sort(key=lambda x: x["datum"], reverse=True)
    json.dump({"aktualisiert": datetime.now(timezone.utc).isoformat(), "meldungen": alle}, open(f"{B}/news.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
if __name__ == "__main__": main()
