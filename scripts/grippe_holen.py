#!/usr/bin/env python3
"""Holt die Grippe- und Atemwegsdaten des Robert Koch-Instituts von GitHub (CC BY 4.0) und schreibt grippe.json."""
import csv, io, json, os, sys, urllib.request
B = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASIS = "https://raw.githubusercontent.com/robert-koch-institut/"
def tsv(pfad):
    lokal = os.environ.get("RKI_LOKAL")
    t = open(f"{lokal}/{pfad.replace('/main', '')}", encoding="utf-8-sig").read() if lokal else urllib.request.urlopen(BASIS + pfad, timeout=60).read().decode("utf-8-sig")
    return list(csv.DictReader(io.StringIO(t), delimiter="\t"))
def main():
    g = tsv("GrippeWeb_Daten_des_Wochenberichts/main/GrippeWeb_Daten_des_Wochenberichts.tsv")
    f = tsv("Influenzafaelle_in_Deutschland/main/IfSG_Influenzafaelle.tsv")
    saisons = sorted({x["Saison"] for x in g})[-3:]
    are = {}
    for s in saisons:
        l = sorted((x["Kalenderwoche"], int(x["Inzidenz"])) for x in g if x["Saison"] == s and x["Erkrankung"] == "ARE" and x["Altersgruppe"] == "00+" and x["Region"] == "Bundesweit" and x["Inzidenz"].isdigit())
        are[s] = [[w[-2:], v] for w, v in l if int(w[-2:]) >= 40 or int(w[-2:]) <= 20]
    letzte = max(x["Kalenderwoche"] for x in g if x["Saison"] == saisons[-1])
    alter = {x["Altersgruppe"]: int(x["Inzidenz"]) for x in g if x["Kalenderwoche"] == letzte and x["Erkrankung"] == "ARE" and x["Region"] == "Bundesweit" and x["Altersgruppe"] in ("0-4", "5-14", "15-34", "35-59", "60+")}
    start = saisons[-1][:4] + "-W40"
    ges = [x for x in f if x["Altersgruppe"] == "00+" and start <= x["Meldewoche"] <= letzte]  # unvollständige laufende Woche weglassen
    wochen = sorted({x["Meldewoche"] for x in ges}); lk = {}
    for x in ges:
        if x["Region"] != "Deutschland": lk.setdefault(x["Region"], {})[x["Meldewoche"]] = float(x["Inzidenz"]) if x["Inzidenz"] not in ("NA", "") else 0
    faelle = {x["Meldewoche"]: int(x["Fallzahl"]) for x in ges if x["Region"] == "Deutschland"}
    aus = {"saisons": saisons, "are": are, "woche": letzte, "alter": alter, "wochen": wochen, "faelle": [faelle.get(w, 0) for w in wochen], "laender": {k: [v.get(w, 0) for w in wochen] for k, v in sorted(lk.items())}}
    if len(aus["laender"]) != 16 or not are[saisons[-1]]: print("Daten unvollständig, grippe.json bleibt unverändert.", file=sys.stderr); return
    json.dump(aus, open(f"{B}/grippe.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")); print(letzte, aus["faelle"])
if __name__ == "__main__": main()
