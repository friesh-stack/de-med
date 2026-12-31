#!/usr/bin/env python3
"""Speichert die Arztpraxen der großen Städte aus OpenStreetMap (ODbL) in aerzte/<stadt>.json, damit die Suche dort sofort antwortet."""
import json, os, sys, time, urllib.parse, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from statisch import B, STAEDTE, slug
SERVER = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter"]
FELDER = ["name", "amenity", "healthcare:speciality", "addr:street", "addr:housenumber", "addr:postcode", "addr:city", "phone", "contact:phone", "website", "contact:website", "opening_hours"]
NAME = {"Frankfurt": "Frankfurt am Main", "Oldenburg": "Oldenburg( [(]Old.*)?"}
def frage(q):
    for s in SERVER * 2:
        try:
            r = urllib.request.Request(s, urllib.parse.urlencode({"data": q}).encode(), {"User-Agent": "friesh-stack de-med"})
            with urllib.request.urlopen(r, timeout=200) as a: return json.load(a)["elements"]
        except Exception as ex: print("  !", s, ex, file=sys.stderr); time.sleep(20)
def main():
    os.makedirs(f"{B}/aerzte", exist_ok=True)
    for st in STAEDTE:
        n = NAME.get(st, st)
        l = frage(f'[out:json][timeout:180];area["boundary"="administrative"]["admin_level"~"^(4|6|8)$"]["name"~"^{n}$"]->.a;(nwr["amenity"~"^(doctors|clinic)$"]["healthcare:speciality"](area.a);nwr["amenity"="dentist"](area.a););out center tags;')
        p = [{"lat": round(e.get("lat") or e["center"]["lat"], 5), "lon": round(e.get("lon") or e["center"]["lon"], 5), "t": {f: e["tags"][f] for f in FELDER if e["tags"].get(f)}} for e in l or [] if e.get("tags", {}).get("name") and (e.get("lat") or e.get("center"))]
        if len(p) < 10: print(st, "zu wenig Treffer, alte Datei bleibt"); continue
        with open(f"{B}/aerzte/{slug(st)}.json", "w", encoding="utf-8") as f: f.write('{"praxen":[\n' + ",\n".join(json.dumps(x, ensure_ascii=False, separators=(",", ":")) for x in p) + "\n]}\n")
        print(st, len(p)); time.sleep(15)
if __name__ == "__main__": main()
