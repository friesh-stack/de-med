# de-med.de
Medizin-Portal nach dem Vorbild von d-end.de.

| Datei | Inhalt |
|---|---|
| `kliniken.json` | 984 Krankenhäuser, `u` = Universitätsklinik, `a` = Abteilungen (kommen beim ersten Lauf der Action dazu) |
| `unikliniken.json`, `forschung.json` | von Hand gepflegt, Quellen stehen auf der Seite |
| `grippe.json`, `news.json`, `aerzte/` | werden automatisch geschrieben |
| `krankenhaeuser-*.html` | entstehen aus `index.html` mit `python scripts/statisch.py`, nicht von Hand ändern |

GitHub Pages: Settings → Pages → Branch `main`, Ordner `/`. Danach unter Actions „Medizin-Daten aktualisieren“ einmal starten.
