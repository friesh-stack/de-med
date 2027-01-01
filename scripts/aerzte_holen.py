#!/usr/bin/env python3
"""Speichert die Arztpraxen der großen Städte aus OpenStreetMap (ODbL) in aerzte/<stadt>.json, damit die Suche dort sofort antwortet.
Ganz Deutschland liegt zusätzlich in Kacheln von 0,5 Grad: aerzte/k_<Breite*2>_<Länge*2>.json, Verzeichnis in aerzte/kacheln.json."""
import json, os, sys, time, urllib.parse, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from statisch import B, STAEDTE, slug
SERVER = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter"]
FELDER = ["name", "amenity", "healthcare:speciality", "addr:street", "addr:housenumber", "addr:postcode", "addr:city", "phone", "contact:phone", "website", "contact:website", "opening_hours", "emergency", "contact:whatsapp"]
NAME = {"Frankfurt": "Frankfurt am Main", "Oldenburg": "Oldenburg( [(]Old.*)?"}
def frage(q):
    for s in SERVER * 2:
        try:
            r = urllib.request.Request(s, urllib.parse.urlencode({"data": q}).encode(), {"User-Agent": "friesh-stack de-med"})
            with urllib.request.urlopen(r, timeout=200) as a: return json.load(a)["elements"]
        except Exception as ex: print("  !", s, ex, file=sys.stderr); time.sleep(20)
LAND = ["BW", "BY", "BE", "BB", "HB", "HH", "HE", "MV", "NI", "NW", "RP", "SL", "SN", "ST", "SH", "TH"]
WAS = '(nwr["amenity"~"^(doctors|clinic)$"]["healthcare:speciality"](area.a);nwr["amenity"~"^(dentist|veterinary)$"](area.a););out center tags;'
APO = '(nwr["amenity"="pharmacy"](area.a););out center tags;'
DE = lambda e: 47.2 <= (e.get("lat") or e["center"]["lat"]) <= 55.1 and 5.8 <= (e.get("lon") or e["center"]["lon"]) <= 15.1  # Städte gleichen Namens im Ausland weglassen
def praxen(l, FELDER=FELDER):
    p = [{"lat": round(e.get("lat") or e["center"]["lat"], 5), "lon": round(e.get("lon") or e["center"]["lon"], 5), "t": {f: e["tags"][f] for f in FELDER if e["tags"].get(f)}} for e in l or [] if e.get("tags", {}).get("name") and (e.get("lat") or e.get("center")) and DE(e)]
    return sorted(p, key=lambda x: (x["lat"], x["lon"]))
def schreib(datei, p, ordner="aerzte"):
    with open(f"{B}/{ordner}/{datei}.json", "w", encoding="utf-8") as f: f.write('{"praxen":[\n' + ",\n".join(json.dumps(x, ensure_ascii=False, separators=(",", ":")) for x in p) + "\n]}\n")
def apotheken():
    """Alle Apotheken in Deutschland in denselben Kacheln: apotheken/k_<Breite*2>_<Länge*2>.json"""
    os.makedirs(f"{B}/apotheken", exist_ok=True); alle, k = [], {}
    for l in LAND:
        p = praxen(frage(f'[out:json][timeout:180];area["ISO3166-2"="DE-{l}"]->.a;{APO}'), FELDER + ["email", "contact:email", "delivery"])
        if len(p) < 50: print(l, "Apotheken fehlen, alte Kacheln bleiben"); return
        alle += p; time.sleep(8)
    for x in alle: x["t"].pop("amenity", None); k.setdefault(f'{int(x["lat"] * 2)}_{int(x["lon"] * 2)}', []).append(x)
    for n, p in k.items(): schreib("k_" + n, p, "apotheken")
    json.dump(sorted(k), open(f"{B}/apotheken/kacheln.json", "w")); print("Apotheken", len(alle))
def main():
    os.makedirs(f"{B}/aerzte", exist_ok=True)
    for st in STAEDTE:
        n = NAME.get(st, st)
        p = praxen(frage(f'[out:json][timeout:180];area["boundary"="administrative"]["admin_level"~"^(4|6|8)$"]["name"~"^{n}$"]->.a;{WAS}'))
        if len(p) < 10: print(st, "zu wenig Treffer, alte Datei bleibt"); continue
        schreib(slug(st), p); print(st, len(p)); time.sleep(8)
    alle = []
    for l in LAND:
        p = praxen(frage(f'[out:json][timeout:180];area["ISO3166-2"="DE-{l}"]->.a;{WAS}'))
        if len(p) < 50: print(l, "fehlt, alte Kacheln bleiben"); return
        print(l, len(p)); alle += p; time.sleep(8)
    k = {}
    for x in alle: k.setdefault(f'{int(x["lat"] * 2)}_{int(x["lon"] * 2)}', []).append(x)
    for n, p in k.items(): schreib("k_" + n, p)
    json.dump(sorted(k), open(f"{B}/aerzte/kacheln.json", "w")); print("Deutschland", len(alle), "Praxen in", len(k), "Kacheln")
if __name__ == "__main__":
    if "apotheken" not in sys.argv: main()
    apotheken()
