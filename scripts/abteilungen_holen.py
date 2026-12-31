#!/usr/bin/env python3
"""Ergänzt kliniken.json um die echten Fachabteilungen (Betten je Abteilung) aus dem amtlichen Krankenhausverzeichnis. Braucht openpyxl."""
import difflib, io, json, os, re, sys, urllib.request
B = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
QUELLE = "https://www.statistikportal.de/sites/default/files/2026-12/Krankenhausverzeichnis_31122025.xlsx"
LAND = ["Schleswig-Holstein", "Hamburg", "Niedersachsen", "Bremen", "Nordrhein-Westfalen", "Hessen", "Rheinland-Pfalz", "Baden-Württemberg", "Bayern", "Saarland", "Berlin", "Brandenburg", "Mecklenburg-Vorpommern", "Sachsen", "Sachsen-Anhalt", "Thüringen"]
FA = {"01": "Innere Medizin", "02": "Geriatrie", "03": "Kardiologie", "04": "Nephrologie", "05": "Hämatologie und Onkologie", "06": "Endokrinologie", "07": "Gastroenterologie", "08": "Pneumologie", "09": "Rheumatologie", "10": "Kinderheilkunde", "11": "Kinderkardiologie", "12": "Neonatologie", "13": "Kinderchirurgie", "14": "Lungenheilkunde", "15": "Allgemeine Chirurgie", "16": "Unfallchirurgie", "17": "Neurochirurgie", "18": "Gefäßchirurgie", "19": "Plastische Chirurgie", "20": "Thoraxchirurgie", "21": "Herzchirurgie", "22": "Urologie", "23": "Orthopädie", "24": "Frauenheilkunde und Geburtshilfe", "25": "Geburtshilfe", "26": "Hals-Nasen-Ohrenheilkunde", "27": "Augenheilkunde", "28": "Neurologie", "29": "Psychiatrie", "30": "Kinder- und Jugendpsychiatrie", "31": "Psychosomatik", "32": "Nuklearmedizin", "33": "Strahlenheilkunde", "34": "Dermatologie", "35": "Mund- und Kieferheilkunde", "36": "Intensivmedizin"}
ORT = {"Freiburg": "Freiburg im Breisgau", "Koblenz am Rhein": "Koblenz", "Mainz am Rhein": "Mainz"}  # zwei Schreibweisen desselben Ortes
def zahl(v):
    try: return int(float(v))
    except (TypeError, ValueError): return 0
def abteilungen(z):
    d = {}
    for s, v in z.items():
        m = re.match(r"FA_(\d\d)(\d\d)?", str(s)); n = zahl(v)
        if m and n > 0:
            name = "Viszeralchirurgie" if m[0] == "FA_3757" else FA.get(m[1])
            if name: d[name] = d.get(name, 0) + n
    return d
def main():
    import openpyxl
    pfad = os.environ.get("KHV_LOKAL")
    buch = openpyxl.load_workbook(pfad or io.BytesIO(urllib.request.urlopen(QUELLE, timeout=120).read()), read_only=True)
    blatt = next(buch[n] for n in buch.sheetnames if n.startswith("KHV"))
    zeilen = blatt.iter_rows(min_row=3, values_only=True); kopf = next(zeilen); orte = {}
    for w in zeilen:
        z = dict(zip(kopf, w))
        if not z.get("KH_Name") or not zahl(z.get("Stufe_Notfall")): continue
        o = re.sub(r"\s*(\((?!Oder)|[,/]).*", "", z["Ort"]); o = ORT.get(o, o); orte.setdefault((LAND[int(z["Land"]) - 1], o), []).append((zahl(z["Betten"]), f'{z["KH_Name"]} {z.get("Standortname") or ""}'.lower(), abteilungen(z)))
    p = f"{B}/kliniken.json"; d = json.load(open(p, encoding="utf-8")); n = 0
    for k in d["kliniken"]:
        c = orte.get((k["l"], k["o"]), []); gut = lambda x: difflib.SequenceMatcher(None, k["n"].lower(), x[1]).ratio()
        # Gleiche Bettenzahl im selben Ort ist eindeutig. Sonst muss der Name klar passen.
        t = [x for x in c if x[0] == k["b"]] or [x for x in c if gut(x) > .72]
        if t:
            a = max(t, key=gut)[2]
            if a: k["a"] = [[x, y] for x, y in a.items()]; n += 1
    if n < len(d["kliniken"]) * .6: print(f"Nur {n} Häuser zugeordnet, kliniken.json bleibt unverändert.", file=sys.stderr); return
    with open(p, "w", encoding="utf-8") as f:
        f.write('{"stand":%s,"quelle":%s,"kliniken":[\n' % (json.dumps(d["stand"]), json.dumps(d["quelle"], ensure_ascii=False)) + ",\n".join(json.dumps(k, ensure_ascii=False, separators=(",", ":")) for k in d["kliniken"]) + "\n]}\n")
    print(f"{n} von {len(d['kliniken'])} Häusern mit Abteilungen")
if __name__ == "__main__": main()
