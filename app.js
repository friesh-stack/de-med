/* de-med – lädt die JSON-Dateien und zeichnet Listen, Karte, Arztsuche, Grippewelle und Formular */
{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const url = v => /^https?:\/\//.test(v || "") ? esc(v) : "";
const lies = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const merk = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const norm = s => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss");
const zahl = n => Math.round(n).toLocaleString("de-DE");
const holen = async n => { try { const r = await fetch(n + ".json", { cache: "no-cache" }); if (!r.ok) throw 0; return await r.json(); } catch (e) { return null; } };
const datum = (s, o) => new Date(s.slice(0, 10) + "T12:00").toLocaleDateString("de-DE", o);
async function kopiere(text, knopf) { const alt = knopf.textContent; try { await navigator.clipboard.writeText(text); knopf.textContent = "Kopiert"; } catch (e) { knopf.textContent = "Kopieren nicht möglich"; } setTimeout(() => knopf.textContent = alt, 1800); }

const STAEDTE = ["Berlin", "Hamburg", "München", "Köln", "Frankfurt", "Essen", "Hannover", "Stuttgart", "Düsseldorf", "Leipzig", "Nürnberg", "Dresden", "Bremen", "Heidelberg", "Oldenburg"];
const slug = s => s.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, "-");
const STUFE = { 3: ["Umfassende Notfallversorgung", "#07505c"], 2: ["Erweiterte Notfallversorgung", "#1f8a96"], 1: ["Basisnotfallversorgung", "#5fa8a0"] };
const GR = [["Sehr große Häuser", 800, 1e9, "800 Betten und mehr"], ["Große Häuser", 500, 800, "500 bis 799 Betten"], ["Mittlere Häuser", 200, 500, "200 bis 499 Betten"], ["Kleine Häuser", 0, 200, "unter 200 Betten"]];
let K = [], U = [], N = [], F = [], G = null, UMR = null;
const S = { stadt: document.body.dataset.stadt || new URLSearchParams(location.search).get("ort") || "", land: "", abt: "", art: "", q: "", sort: "g", auf: {} };
let merkliste = lies("dm_merk", []); const id = k => k.n + "|" + k.o;

/* Krankenhäuser */
const ART = { "": () => true, u: k => k.u, 3: k => k.s === 3, 2: k => k.s === 2, 1: k => k.s === 1, m: k => merkliste.includes(id(k)) };
const treffer = ohneArt => { const q = norm(S.q.trim()); return K.filter(k => (!S.stadt || k.o === S.stadt) && (!S.land || k.l === S.land) && (!S.abt || (k.a || []).some(x => x[0] === S.abt)) && (ohneArt || ART[S.art](k)) && (!q || norm(k.n + " " + k.o + " " + k.l).includes(q))); };
const zeile = k => `<li><button class="r${k.u ? " uni" : ""}" type="button" data-r="${k.i}"><span class="nr">${zahl(k.b)}<small>Betten</small></span><span><b>${esc(k.n)}</b><span>${esc(k.o)} · ${S.abt ? zahl(k.a.find(x => x[0] === S.abt)[1]) + " Betten in dieser Abteilung" : STUFE[k.s][0]}</span>${k.u ? `<span class="hw">Universitätsklinik</span>` : ""}</span><span class="go">Details ›</span></button></li>`;
function zeigeStadtBar() { $("#stadtBar").innerHTML = `<button class="chip" data-s="" aria-pressed="${!S.stadt}">Deutschland <small>${K.length}</small></button>` + STAEDTE.map(s => `<button class="chip" data-s="${s}" aria-pressed="${S.stadt === s}">${s} <small>${K.filter(k => k.o === s).length}</small></button>`).join(""); }
function zeigeK() {
  $("#rH").textContent = (S.abt ? S.abt + ": " : "") + "Krankenhäuser in " + (S.stadt || S.land || "Deutschland");
  const basis = treffer(true), n = a => basis.filter(ART[a]).length;
  $("#aBar").innerHTML = [["", "Alle"], ["u", "Universitätskliniken"], ["3", "Umfassende Notfallversorgung"], ["2", "Erweiterte"], ["1", "Basis"], ["m", "♥ Merkliste"]].map(([a, t]) => `<button class="chip" data-a="${a}" aria-pressed="${S.art === a}">${t} <small>${n(a)}</small></button>`).join("");
  const l = treffer(), eng = S.stadt || S.land || S.q || S.art || S.abt; let g = [];
  if (S.sort === "g") g = GR.map(([t, a, b, u]) => [t, u, l.filter(k => k.b >= a && k.b < b)]);
  else { const f = S.sort === "o" ? "o" : "l", m = new Map(); [...l].sort((a, b) => a[f].localeCompare(b[f], "de") || b.b - a.b).forEach(k => m.set(k[f], [...(m.get(k[f]) || []), k])); g = [...m].map(([t, x]) => [t, zahl(x.reduce((s, k) => s + k.b, 0)) + " Betten zusammen", x]); }
  g = g.filter(x => x[2].length); const alleG = S.auf.gruppen ? g : g.slice(0, S.sort === "o" ? 12 : 16), max = S.sort === "o" ? 99 : eng ? 24 : 6;
  $("#rOut").innerHTML = alleG.map(([t, u, x]) => `<div class="grp"><div class="bhead"><h3>${esc(t)}</h3><span class="muted small">${x.length === 1 ? "1 Haus" : x.length + " Häuser"}, ${u}</span></div><ul class="rl">${x.slice(0, S.auf[t] ? 9999 : max).map(zeile).join("")}</ul>${x.length > max && !S.auf[t] ? `<p class="more"><button class="btn" type="button" data-auf="${esc(t)}">Alle ${x.length} zeigen</button></p>` : ""}</div>`).join("") + (g.length > alleG.length ? `<p class="more"><button class="btn" type="button" data-auf="gruppen">Alle ${g.length} Orte zeigen</button></p>` : "")
    || `<p class="empty">${S.art === "m" ? "Noch nichts gemerkt. Öffnen Sie ein Krankenhaus und tippen Sie auf „Merken“." : "Nichts gefunden. Ändern Sie die Suche oder wählen Sie „Deutschland“."}</p>`;
}
function auswahlen() {
  const ls = [...new Set(K.map(k => k.l))].sort((a, b) => a.localeCompare(b, "de")); $("#rl").innerHTML = `<option value="">Alle Bundesländer</option>` + ls.map(l => `<option>${l}</option>`).join(""); orteListe();
  const as = [...new Set(K.flatMap(k => (k.a || []).map(x => x[0])))].sort((a, b) => a.localeCompare(b, "de")); $("#ra").hidden = !as.length; $("#ra").innerHTML = `<option value="">Alle Abteilungen</option>` + as.map(a => `<option>${esc(a)}</option>`).join("");
  $("#orte").innerHTML = [...new Set(K.map(k => k.o))].sort((a, b) => a.localeCompare(b, "de")).map(o => `<option value="${esc(o)}">`).join("");
}
function orteListe() { const os = [...new Set(K.filter(k => !S.land || k.l === S.land).map(k => k.o))].sort((a, b) => a.localeCompare(b, "de")); $("#ro").innerHTML = `<option value="">Alle Orte</option>` + os.map(o => `<option>${esc(o)}</option>`).join(""); $("#ro").value = S.stadt; }
function waehleStadt(s, karte = true) {
  S.stadt = s; S.auf = {}; const k = K.find(x => x.o === s); if (k && S.land && k.l !== S.land) { S.land = ""; $("#rl").value = ""; } orteListe();
  zeigeStadtBar(); zeigeK(); zeigeU(); zeigeNews(); if (s) $("#aOrt").value = s; if (karte && MAP) zurStadt();
  const bar = $("#stadtBar"), c = bar.querySelector("[aria-pressed=true]"); if (c) bar.scrollLeft = c.offsetLeft - (bar.clientWidth - c.offsetWidth) / 2;
}

/* Fenster */
const dlg = $("#dlg"); let offen = null;
const auf = h => { $("#dIn").innerHTML = h; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; };
const uniVon = k => k.u ? U.find(u => u.h.some(h => k.n.startsWith(h))) : null;
const staerken = u => `${u.w.length ? `<div style="display:grid;gap:10px">${u.w.map(([f, r]) => `<div class="bar"><span>${f}</span><b>Weltrang ${r}</b><i style="--w:${Math.max(6, 104 - r * .66)}%"></i></div>`).join("")}</div>` : ""}<div class="tags">${u.t ? `<span class="tag">Stern-Ranking: Rang ${u.t}, ${u.f} Fachbereiche ausgezeichnet</span>` : ""}${u.c ? `<span class="tag">Onkologisches Spitzenzentrum</span>` : ""}</div>${u.z ? `<p class="muted small">${esc(u.z)}</p>` : ""}`;
const PFLICHT = { 1: "Innere Medizin und Chirurgie oder Unfallchirurgie.", 2: "Innere Medizin und Chirurgie, dazu mindestens vier weitere Fachabteilungen.", 3: "Innere Medizin und Chirurgie, dazu mindestens sieben weitere Fachabteilungen. Mindestens fünf davon kommen aus dieser Gruppe: Neurochirurgie, Orthopädie und Unfallchirurgie, Neurologie, Kardiologie, Gastroenterologie, Frauenheilkunde und Geburtshilfe." };
function abteilungen(k) {
  if (k.a?.length) return `<h4>Abteilungen</h4><div class="tags">${[...k.a].sort((a, b) => b[1] - a[1]).map(([n, b]) => `<span class="tag">${esc(n)}: ${zahl(b)} Betten</span>`).join("")}</div>`;
  return `<h4>Abteilungen</h4><p>Für diese Notfallstufe ist vorgeschrieben: ${PFLICHT[k.s]}</p><p class="muted small">Die genaue Liste dieses Hauses fehlt hier noch. Sie steht im <a href="https://bundes-klinik-atlas.de/" target="_blank" rel="noopener">Bundes-Klinik-Atlas</a>.</p>`;
}
function zeigeKlinik(k) {
  offen = k; const da = merkliste.includes(id(k)), u = uniVon(k), g = GR.find(x => k.b >= x[1] && k.b < x[2]), such = encodeURIComponent(k.n + " " + k.o);
  auf(`<div class="din"><h3 id="dT">${esc(k.n)}</h3><div class="tags">${k.u ? `<span class="tag" style="background:var(--accent);color:#2a0502">Universitätsklinik</span>` : ""}<span class="tag">${g[0].replace(/e Häuser$/, "es Haus")}</span></div>
  <dl><dt>Ort</dt><dd>${esc(k.o)}${k.o === k.l ? "" : ", " + esc(k.l)}</dd><dt>Größe</dt><dd>${zahl(k.b)} Betten</dd><dt>Notfall</dt><dd>Stufe ${k.s} von 3: ${STUFE[k.s][0]}</dd></dl>
  ${abteilungen(k)}${u && (u.w.length || u.t || u.c || u.z) ? `<h4>Ausgezeichnet für</h4>${staerken(u)}` : ""}
  <div class="acts"><a class="btn rot" href="https://www.google.com/maps/dir/?api=1&destination=${such}" target="_blank" rel="noopener">Route</a><button class="btn" type="button" data-karte="1">Auf der Karte</button><a class="btn" href="https://www.google.com/search?q=${such}" target="_blank" rel="noopener">Webseite suchen</a><button class="btn" type="button" data-merk="1">${da ? "♥ Gemerkt" : "♡ Merken"}</button></div></div>`);
}

/* Unikliniken */
function zeigeUni(u) {
  const st = K.filter(k => k.u && u.h.some(h => k.n.startsWith(h)));
  if (st.length === 1) return zeigeKlinik(st[0]);
  auf(`<div class="din"><h3 id="dT">${esc(u.n)}</h3><div class="tags"><span class="tag" style="background:var(--accent);color:#2a0502">Universitätsklinik</span><span class="tag">${esc(u.o)}</span><span class="tag">${zahl(u.b)} Betten zusammen</span></div><h4>Ausgezeichnet für</h4>${staerken(u)}<h4>Standorte</h4><ul class="rl">${st.map(zeile).join("")}</ul></div>`);
}
let uF = "", uAlle = false;
function zeigeU() {
  const fs = [...new Set(U.flatMap(u => u.w.map(w => w[0])))].sort((a, b) => a.localeCompare(b, "de")), c = "Onkologisches Spitzenzentrum";
  $("#uBar").innerHTML = ["", c, ...fs].map(f => `<button class="chip" data-uf="${esc(f)}" aria-pressed="${uF === f}">${f || "Alle Fächer"} <small>${f === c ? U.filter(u => u.c).length : f ? U.filter(u => u.w.some(w => w[0] === f)).length : U.length}</small></button>`).join("");
  const r = u => uF && uF !== c ? u.w.find(w => w[0] === uF)?.[1] ?? 999 : (u.o.includes(S.stadt) && S.stadt ? -99 : 0) + (u.t || 90) - u.w.length / 10;
  const l = U.filter(u => !uF || (uF === c ? u.c : u.w.some(w => w[0] === uF))).sort((a, b) => r(a) - r(b)), max = uAlle ? 99 : 9;
  $("#uGrid").innerHTML = l.slice(0, max).map(u => { const w = uF && uF !== c ? u.w.filter(x => x[0] === uF) : u.w.slice(0, 4); return `<button class="card u" type="button" data-u="${U.indexOf(u)}"><span class="meta"><span class="tag">${esc(u.o)}</span>${zahl(u.b)} Betten</span><h3>${esc(u.n)}</h3>${w.map(([f, x]) => `<span class="bar"><span>${f}</span><b>Weltrang ${x}</b><i style="--w:${Math.max(6, 104 - x * .66)}%"></i></span>`).join("")}<span class="tags">${u.t ? `<span class="tag">${u.f} Fachbereiche ausgezeichnet</span>` : ""}${u.c ? `<span class="tag">Krebs-Spitzenzentrum</span>` : ""}</span><span class="src">Alle Angaben ›</span></button>`; }).join("");
  $("#uMehr").innerHTML = l.length > max ? `<button class="btn" type="button" data-ualle="1">Alle ${l.length} zeigen</button>` : "";
}

/* Karte */
let MAP = null, EB = null, NAH = null, KB = null, basisOk = false;
const an = { u: true, 3: true, 2: true, 1: true };
const EBENEN = [["u", "Universitätskliniken", "#e8382c"], ["3", "Umfassende Notfallversorgung", STUFE[3][1]], ["2", "Erweiterte", STUFE[2][1]], ["1", "Basis", STUFE[1][1]]];
const mst = t => $("#mSt").textContent = t;
const ebene = k => k.u ? "u" : String(k.s);
function mBar() { $("#mBar").innerHTML = EBENEN.map(([k, t, f]) => `<button class="chip" style="background:var(--bg);color:var(--ink);border-color:var(--line)" data-e="${k}" aria-pressed="${an[k]}"><i class="dot" style="background:${f}"></i>${t} <small>${K.filter(x => ebene(x) === k).length}</small></button>`).join(""); }
const popup = k => `<b>${esc(k.n)}</b><br>${esc(k.o)} · ${zahl(k.b)} Betten<br><button type="button" data-r="${k.i}">Details</button>`;
function mZeichne() {
  if (!MAP) return; EB.clearLayers();
  for (const e of ["1", "2", "3"]) if (an[e]) for (const k of K) if (ebene(k) === e) L.circleMarker([k.lat, k.lon], { renderer: KB, radius: 3.5 + Math.sqrt(k.b) / 5, color: "#fff", weight: 1.5, fillColor: STUFE[k.s][1], fillOpacity: .92 }).bindPopup(popup(k)).addTo(EB);
  if (an.u) for (const k of K) if (k.u) L.marker([k.lat, k.lon], { icon: L.divIcon({ className: "um", html: "<i></i>", iconSize: [26, 26] }), title: k.n, zIndexOffset: 500 }).bindPopup(popup(k)).addTo(EB);
}
const mitte = o => { const l = K.filter(k => k.o === o); return l.length ? [l.reduce((s, k) => s + k.lat, 0) / l.length, l.reduce((s, k) => s + k.lon, 0) / l.length] : null; };
function zurStadt() { NAH.clearLayers(); mst(""); const l = K.filter(k => S.stadt ? k.o === S.stadt : S.land ? k.l === S.land : false); if (l.length) MAP.fitBounds(L.latLngBounds(l.map(k => [k.lat, k.lon])).pad(.25), { maxZoom: 13 }); else MAP.fitBounds([[47.3, 5.9], [55.05, 15]]); }
async function karteStart() {
  if (MAP || typeof L === "undefined") return;
  MAP = L.map("map", { scrollWheelZoom: false }); KB = L.canvas({ padding: .4, tolerance: 6 });
  MAP.createPane("umriss").style.zIndex = 150; MAP.createPane("orte").style.zIndex = 160;
  if (UMR) L.geoJSON(UMR, { pane: "umriss", interactive: false, style: { color: "#8fb3b5", weight: 1.2, fillColor: "#f3f8f6", fillOpacity: 1 } }).addTo(MAP);
  ["Berlin", "Hamburg", "München", "Köln", "Frankfurt", "Stuttgart", "Leipzig", "Hannover", "Dresden", "Rostock"].forEach(s => { const c = mitte(s); if (c) L.tooltip({ permanent: true, direction: "right", offset: [12, 0], pane: "orte", className: "ort" }).setLatLng(c).setContent(s).addTo(MAP); });
  const k = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(MAP);
  k.on("tileload", () => { basisOk = true; }); k.once("tileerror", () => setTimeout(() => { if (!basisOk) mst("Vorschau mit vereinfachter Karte. Straßen und Praxen erscheinen auf der veröffentlichten Seite."); }, 600));
  EB = L.layerGroup().addTo(MAP); NAH = L.layerGroup().addTo(MAP); zurStadt(); mZeichne();
}
async function aufKarte(p, z) { $("#karte").scrollIntoView(); await karteStart(); if (!MAP) return; MAP.setView([p.lat, p.lon], z); EB.eachLayer(l => { const c = l.getLatLng(); if (c.lat === p.lat && c.lng === p.lon) l.openPopup(); }); }
async function overpass(filter, bb) {
  const frage = "?data=" + encodeURIComponent(`[out:json][timeout:25];(${filter.map(f => `nwr${f}(${bb});`).join("")});out center tags 600;`);
  for (const s of ["overpass-api.de", "overpass.private.coffee"]) { try { const r = await fetch(`https://${s}/api/interpreter${frage}`); if (r.ok) return ((await r.json()).elements || []).map(e => ({ lat: e.lat ?? e.center?.lat, lon: e.lon ?? e.center?.lon, t: e.tags || {} })).filter(p => p.lat != null); } catch (e) {} }
  throw 0;
}
const adr = t => [[t["addr:street"], t["addr:housenumber"]].filter(Boolean).join(" "), [t["addr:postcode"], t["addr:city"]].filter(Boolean).join(" ")].filter(Boolean).join(", ");
const nadel = (p, n) => { const w = url(p.t.website || p.t["contact:website"]); L.circleMarker([p.lat, p.lon], { radius: 8, color: "#fff", weight: 2, fillColor: "#7a3fa0", fillOpacity: .95 }).bindPopup(`<b>${esc(p.t.name || n)}</b><br>${esc(adr(p.t))}${p.t.opening_hours ? "<br>" + esc(p.t.opening_hours) : ""}${w ? `<br><a href="${w}" target="_blank" rel="noopener">Webseite</a>` : ""}`).addTo(NAH); };
const NAHE = [["Hausärzte", "general"], ["Kinderärzte", "paediatrics"], ["Zahnärzte", "dentist"], ["Tierärzte", "veterinary"], ["Apotheken", ['["amenity"="pharmacy"]']], ["Defibrillatoren", ['["emergency"="defibrillator"]']]];
const rahmen = () => { const g = MAP.getBounds(); return [g.getSouth(), g.getWest(), g.getNorth(), g.getEast()].map(x => x.toFixed(4)).join(","); };
async function suchNah(i, b) {
  if (!MAP) return; if (MAP.getZoom() < 10) return mst("Bitte erst näher an einen Ort heranzoomen.");
  $$("#nBar .chip").forEach(x => x.setAttribute("aria-pressed", x === b)); NAH.clearLayers(); const [n, f] = NAHE[i]; mst(n + " werden gesucht …");
  try { const da = typeof f === "string" ? await kacheln(rahmen()) : null, l = da ? da.filter(p => hatFach(p, f)) : await overpass(typeof f === "string" ? fachFilter(f) : f, rahmen()); l.forEach(p => nadel(p, n)); mst(l.length ? `${l.length} Treffer: ${n}` : `Keine ${n} in diesem Ausschnitt eingetragen.`); } catch (e) { mst("OpenStreetMap antwortet gerade nicht. Bitte in einer Minute noch einmal versuchen."); }
}

/* Ärzte */
const HAUS = [["general", "Hausarzt", "Allgemeinmedizin: erste Hilfe bei fast allem, Überweisung, Vorsorge"], ["paediatrics", "Kinderarzt", "Säuglinge, Kinder und Jugendliche, U-Untersuchungen"], ["dentist", "Zahnarzt", "Zähne, Zahnfleisch, Prophylaxe"]];
const TIER = [["veterinary", "Tierarzt", "Hunde, Katzen, Kleintiere, Pferde und Nutztiere"], ["tierklinik", "Tierklinik", "Größere Operationen und schwere Fälle"]];
const FACH = [["internal", "Internist", "Innere Organe, Blutdruck, Stoffwechsel"], ["cardiology", "Kardiologe", "Herz und Kreislauf"], ["gynaecology", "Frauenarzt", "Vorsorge, Schwangerschaft, Verhütung"], ["orthopaedics", "Orthopäde", "Knochen, Gelenke, Rücken"], ["dermatology", "Hautarzt", "Haut, Allergien, Hautkrebsvorsorge"], ["ophthalmology", "Augenarzt", "Sehkraft, Grauer und Grüner Star"], ["otolaryngology", "HNO-Arzt", "Hals, Nase, Ohren, Schwindel"], ["neurology", "Neurologe", "Gehirn, Nerven, Kopfschmerzen, Schlaganfall"], ["urology", "Urologe", "Niere, Blase, Prostata"], ["gastroenterology", "Gastroenterologe", "Magen, Darm, Leber"], ["pulmonology", "Lungenarzt", "Atemwege, Asthma, COPD"], ["oncology", "Onkologe", "Krebserkrankungen, Nachsorge"], ["endocrinology", "Endokrinologe", "Hormone, Schilddrüse, Diabetes"], ["psychiatry", "Psychiater", "Seelische Erkrankungen, Medikamente"], ["radiology", "Radiologe", "Röntgen, CT und MRT"], ["surgery", "Chirurg", "Operationen, Wunden, Brüche"]];
let fach = "general"; const fName = () => [...HAUS, ...FACH, ...TIER].find(f => f[0] === fach)[1];
const KLINIK = /tier(ärztliche )?-?(klinik|gesundheitszentrum)|kleintierklinik|pferdeklinik|tierspital/i;
const fachFilter = f => f === "dentist" ? ['["amenity"="dentist"]'] : TIER.some(x => x[0] === f) ? ['["amenity"="veterinary"]'] : [`["amenity"~"^(doctors|clinic)$"]["healthcare:speciality"~"(^|;) *${f} *(;|$)"]`];
function zeigeFach() { const h = ([k, n, t]) => `<button class="f1" type="button" data-f="${k}" aria-pressed="${fach === k}"><b>${n}</b><span>${t}</span></button>`; $("#fH").innerHTML = HAUS.map(h).join(""); $("#fF").innerHTML = FACH.map(h).join(""); $("#fT").innerHTML = TIER.map(h).join(""); }
const hatFach = (p, f = fach) => f === "dentist" || f === "veterinary" ? p.t.amenity === f : f === "tierklinik" ? p.t.amenity === "veterinary" && KLINIK.test(p.t.name || "") : p.t.amenity !== "veterinary" && (p.t["healthcare:speciality"] || "").split(";").map(x => x.trim()).includes(f);
let KACH = null; const kSpeicher = {};
/* Gespeicherte Praxen im Rechteck "Süd,West,Nord,Ost"; null, wenn nichts gespeichert ist */
async function kacheln(bb) {
  KACH ??= await holen("aerzte/kacheln") || []; if (!KACH.length) return null;
  const [s, w, n, o] = bb.split(",").map(Number), l = [];
  for (let y = Math.floor(s * 2); y <= Math.floor(n * 2); y++) for (let x = Math.floor(w * 2); x <= Math.floor(o * 2); x++) { const k = y + "_" + x; if (KACH.includes(k)) { const d = await (kSpeicher[k] ??= holen("aerzte/k_" + k)); if (!d) { delete kSpeicher[k]; return null; } l.push(...d.praxen); } }
  return l.filter(p => p.lat >= s && p.lat <= n && p.lon >= w && p.lon <= o);
}
async function sucheArzt(kartenausschnitt) {
  const o = $("#aOrt").value.trim(), m = t => $("#aMsg").textContent = t; let bb, wo; $("#aOut").innerHTML = "";
  if (kartenausschnitt) { await karteStart(); if (!MAP || MAP.getZoom() < 10) return m("Bitte zoomen Sie erst auf der Karte näher an Ihren Ort."); bb = rahmen(); wo = "im Kartenausschnitt"; }
  else { const n = K.find(k => norm(k.o) === norm(o))?.o; if (!n) return m(o ? `„${o}“ kennt die Ortsliste nicht. Wählen Sie einen Ort aus den Vorschlägen oder suchen Sie im Kartenausschnitt.` : "Bitte geben Sie einen Ort ein."); const c = mitte(n), w = STAEDTE.slice(0, 5).includes(n) ? 2.2 : 1; bb = [c[0] - .055 * w, c[1] - .09 * w, c[0] + .055 * w, c[1] + .09 * w].map(x => x.toFixed(4)).join(","); wo = "in " + n; }
  m(`${fName()} ${wo} wird gesucht …`);
  try {
    let l = null; if (!kartenausschnitt && STAEDTE.includes(wo.slice(3))) { const d = await holen("aerzte/" + slug(wo.slice(3))); if (d) l = d.praxen.filter(p => hatFach(p)); }
    if (!l) l = (await kacheln(bb))?.filter(p => hatFach(p));
    if (!l) l = (await overpass(fachFilter(fach), bb)).filter(p => fach !== "tierklinik" || hatFach(p));
    if (!l.length && !kartenausschnitt) for (const r of [.15, .3]) { const c = mitte(wo.replace(/^in /, "")); l = (await kacheln([c[0] - r, c[1] - r * 1.65, c[0] + r, c[1] + r * 1.65].map(x => x.toFixed(4)).join(",")))?.filter(p => hatFach(p)) || []; if (l.length) { wo = "in der Umgebung von " + wo.slice(3); break; } }
    l = l.filter(p => p.t.name).sort((a, b) => (a.t["addr:postcode"] || "99999").localeCompare(b.t["addr:postcode"] || "99999") || a.t.name.localeCompare(b.t.name, "de"));
    m(l.length ? `${l.length} Praxen ${wo}, Fachrichtung ${fName()}.` : `Für ${fName()} ist ${wo} nichts eingetragen. ${TIER.some(x => x[0] === fach) ? "Versuchen Sie es im Kartenausschnitt einer größeren Stadt in der Nähe." : "Versuchen Sie es bei 116117.de."}`);
    const g = new Map(); l.forEach(p => { const z = p.t["addr:postcode"] || ""; g.set(z, [...(g.get(z) || []), p]); });
    $("#aOut").innerHTML = [...g].map(([z, x]) => `<div class="grp"><div class="bhead"><h3>${z ? "Postleitzahl " + esc(z) : "Ohne Adresse"}</h3></div><ul class="rl">${x.map(p => { const w = url(p.t.website || p.t["contact:website"]), t = p.t.phone || p.t["contact:phone"]; return `<li class="az"><b>${esc(p.t.name)}</b><span>${esc(adr(p.t)) || "Adresse nicht eingetragen"}</span>${p.t.opening_hours ? `<span class="muted small">${esc(p.t.opening_hours)}</span>` : ""}<span class="acts">${t ? `<a href="tel:${esc(t.replace(/[^+\d]/g, ""))}">${esc(t)}</a>` : ""}${w ? `<a href="${w}" target="_blank" rel="noopener">Webseite</a>` : ""}<a href="https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}" target="_blank" rel="noopener">Route</a></span></li>`; }).join("")}</ul></div>`).join("");
    await karteStart(); if (MAP) { NAH.clearLayers(); l.forEach(p => nadel(p, fName())); if (l.length && !kartenausschnitt) MAP.fitBounds(L.latLngBounds(l.map(p => [p.lat, p.lon])).pad(.1)); }
  } catch (e) { $("#aMsg").innerHTML = `Die Praxen lassen sich gerade nicht laden. Bitte suchen Sie in einer Minute noch einmal oder nutzen Sie <a href="https://www.116117.de/" target="_blank" rel="noopener">116117.de</a>.`; }
}

/* Grippewelle */
const FARBEN = ["#e8f3f1", "#ffd9c9", "#ffb09c", "#ff7f6c", "#e8483a", "#b01f1a", "#6e0f16"], GRENZEN = [1, 3, 6, 10, 16, 24];
const farbe = v => FARBEN[GRENZEN.filter(g => v >= g).length]; let gUhr = null;
function woche(i) {
  const w = G.wochen[i], ls = Object.entries(G.laender), [m, v] = ls.map(([n, a]) => [n, a[i]]).sort((a, b) => b[1] - a[1])[0];
  $("#gW").value = i; for (const [n, a] of ls) { const p = $(`#gKarte [data-l="${n}"]`); if (p) { p.style.fill = farbe(a[i]); p.firstChild.textContent = `${n}: ${a[i].toLocaleString("de-DE")}`; } }
  $("#gWt").innerHTML = `<b>Woche ${+w.slice(-2)}, ${w.slice(0, 4)}:</b> ${zahl(G.faelle[i])} Fälle in Deutschland, die meisten je Einwohner in ${esc(m)} (${v.toLocaleString("de-DE")}).${w > G.woche ? " Diese Woche ist noch unvollständig gemeldet." : ""}`;
}
function gStop() { clearInterval(gUhr); gUhr = null; $("#gPlay").textContent = "Abspielen"; }
function gStart() { let i = +$("#gW").value; if (i >= G.wochen.length - 1) i = -1; $("#gPlay").textContent = "Anhalten"; const s = () => { i++; woche(i); if (i >= G.wochen.length - 1) gStop(); }; gUhr = setInterval(s, 900); s(); }
function zeichneKurve() {
  const e = $("#kurve"), W = e.clientWidth, H = 320; if (!W || !G) return; e.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const ws = G.are[G.saisons[0]].map(x => x[0]), max = Math.ceil(Math.max(...Object.values(G.are).flat().map(x => x[1])) / 2000) * 2000, x = w => 46 + (W - 60) * ws.indexOf(w) / (ws.length - 1), y = v => H - 34 - (H - 62) * v / max; let h = "";
  for (let v = 0; v <= max; v += max / 4) h += `<path d="M46 ${y(v)}H${W - 14}" stroke="#ffffff22"/><text x="40" y="${y(v) + 4}" text-anchor="end">${v ? v / 1000 + " Tsd." : "0"}</text>`.replace(" Tsd.", W < 420 ? "k" : "&#8239;Tsd.");
  [["40", "Oktober"], ["49", "Dezember"], ["06", "Februar"], ["14", "April"]].forEach(([w, t]) => h += `<text x="${x(w)}" y="${H - 10}">${t}</text>`);
  const L3 = G.saisons.map((s, i) => [s, G.are[s].filter(p => ws.includes(p[0])), i === 2]);
  for (const [s, l, neu] of L3) h += `<path class="l${neu ? " neu zieh" : ""}" ${neu ? 'pathLength="1"' : `stroke-dasharray="${s === G.saisons[0] ? "3 5" : "none"}"`} d="M${l.map(p => x(p[0]).toFixed(1) + " " + y(p[1]).toFixed(1)).join("L")}"/>`;
  const z = L3[2][1].at(-1), r = x(z[0]) > W * .6; h += `<circle cx="${x(z[0])}" cy="${y(z[1])}" r="6" fill="#fff"/><text x="${x(z[0]) + (r ? -12 : 12)}" y="${y(z[1]) + 1}" text-anchor="${r ? "end" : "start"}" style="fill:#fff;font-weight:600">${G.saisons[2]}: ${zahl(z[1])}</text>`;
  h += `<text x="50" y="${H - 66}">Durchgezogen: ${G.saisons[1]}</text><text x="50" y="${H - 48}">Gepunktet: ${G.saisons[0]}</text>`; e.innerHTML = h;
}
function zeigeGrippe() {
  if (!G) { $("#grippe .gr").innerHTML = `<p class="empty">Die Grippedaten konnten nicht geladen werden. Bitte laden Sie die Seite neu.</p>`; return; }
  const i = G.wochen.indexOf(G.woche), are = G.are[G.saisons[2]].at(-1)[1], w = +G.woche.slice(-2), v = G.faelle[i - 1], n = are / 1000;
  $("#stG").textContent = zahl(G.faelle[i]); $("#stGt").textContent = `Grippefälle in Woche ${w}`;
  const plus = Math.round((G.faelle[i] / v - 1) * 100);
  $("#gKpi").innerHTML = `<div><b>${zahl(G.faelle[i])}</b><span>bestätigte Grippefälle in Woche ${w}</span></div><div><b>${plus >= 0 ? "+" : "−"}${Math.abs(plus)} %</b><span>gegenüber der Woche davor</span></div><div><b>${(are * .835 / 1000).toLocaleString("de-DE", { maximumFractionDigits: 1 })} Mio.</b><span>Menschen mit neuem Atemwegsinfekt, geschätzt</span></div>`;
  $("#lP").textContent = `Etwa ${Math.round(n)} von 100 Menschen bekamen in Woche ${w} einen Atemwegsinfekt, von Erkältung bis Grippe.`;
  const k = new Set([17, 4, 58, 73, 31, 96, 45, 82, 23, 69, 12, 90, 37, 54, 66]); let da = 0; $("#leute").innerHTML = Array.from({ length: 100 }, (_, j) => { const x = k.has(j) && [...k].indexOf(j) < Math.round(n); return `<i${x ? ` class="k" style="--d:${(da++ * .23).toFixed(2)}s"` : ""}></i>`; }).join("");
  const A = Object.entries(G.alter), am = Math.max(...A.map(a => a[1])), an5 = { "0-4": "0 bis 4 Jahre", "5-14": "5 bis 14", "15-34": "15 bis 34", "35-59": "35 bis 59", "60+": "ab 60" };
  $("#alter").innerHTML = A.sort((a, b) => parseInt(a[0]) - parseInt(b[0])).map(([a, x]) => `<div><span>${an5[a]}</span><i style="--w:${x / am * 100}%"></i><span>${(x / 1000).toLocaleString("de-DE", { maximumFractionDigits: 0 })} %</span></div>`).join("");
  if (UMR) { const cos = .63, P = ([a, b]) => [((a - 5.8) * cos * 100).toFixed(1), ((55.1 - b) * 100).toFixed(1)]; const sv = $("#gKarte"); sv.setAttribute("viewBox", "0 0 592 790");
    const fl = f => (f.geometry.type === "MultiPolygon" ? f.geometry.coordinates : [f.geometry.coordinates]).map(p => p.map(r => "M" + r.map(c => P(c).join(" ")).join("L") + "Z").join("")).join("");
    sv.innerHTML = [...UMR.features].sort((a, b) => ["Berlin", "Bremen", "Hamburg"].includes(a.properties.n) - ["Berlin", "Bremen", "Hamburg"].includes(b.properties.n)).map(f => `<path data-l="${f.properties.n}" d="${fl(f)}"><title></title></path>`).join(""); }
  $("#gLeg").innerHTML = FARBEN.map(f => `<i style="background:${f}"></i>`).join(""); $("#gLegT").innerHTML = "<span>unter 1</span><span>6 bis 10</span><span>über 24</span>";
  $("#gW").max = G.wochen.length - 1; woche(i); zeichneKurve(); const roK = new ResizeObserver(zeichneKurve); roK.observe($("#kurve"));
  let war = false; new IntersectionObserver(x => { if (x[0].isIntersecting && !war && !Bewegung.aus) { war = true; $("#gW").value = 0; woche(0); gStart(); } }, { threshold: .6 }).observe($("#gKarte"));
}

/* Forschung */
let kA = "";
function zeigeF() {
  const ks = [...new Set(F.map(f => f.k))];
  $("#kBar").innerHTML = ["", ...ks].map(k => `<button class="chip" data-k="${k}" aria-pressed="${kA === k}">${k || "Alle"} <small>${k ? F.filter(f => f.k === k).length : F.length}</small></button>`).join("");
  $("#kGrid").innerHTML = F.filter(f => !kA || f.k === kA).map(f => `<a class="card" id="b${F.indexOf(f)}" href="${url(f.l)}" target="_blank" rel="noopener"><div class="meta"><span class="tag">${esc(f.k)}</span>${datum(f.d, { month: "long", year: "numeric" })}</div><h3>${esc(f.t)}</h3><p>${esc(f.x)}</p><div class="meta">${esc(f.i)}, ${esc(f.o)}</div><div><span class="tag" style="background:none;border:1px solid var(--line)">Stand: ${esc(f.s)}</span></div><span class="src">Zur Quelle ›</span></a>`).join("");
}
async function zeigeWelt() {
  const w = await holen("welt"); if (!w) return $("#welt").remove(); const m = new Map(); F.forEach((f, i) => { const k = f.lon < -120 && f.lat < 40 ? "sf" : Math.round(f.lat) + "," + Math.round(f.lon); if (!m.has(k)) m.set(k, { ...f, i, n: 0 }); m.get(k).n++; });
  const LAGE = { "Palo Alto": ["San Francisco", 0, 5], Ithaca: ["Ithaca", 1, 5], Heidelberg: ["Heidelberg", 1, 12], "München": ["München", 0, 12], London: ["London", 1, 2], China: ["China", 0, 5] };
  $("#welt").innerHTML = `<svg viewBox="60 20 900 340" role="group" aria-label="Weltkarte der Forschungseinrichtungen"><path d="${esc(w.d)}"/>${[...m.values()].map((f, j) => { const x = (f.lon + 180) / 360 * 1000, y = (84 - f.lat) / 140 * 389, n = f.o.split(/,| und /)[0], [t, l, dy] = LAGE[n] || [n, 0, 5]; return `<g class="p" data-w="${f.i}" tabindex="0" role="button" aria-label="${esc(f.i + ", " + f.o + ": " + f.t)}"><circle cx="${x}" cy="${y}" r="16" style="fill:transparent"/><circle class="w" cx="${x}" cy="${y}" r="7" style="animation-delay:${j * .3}s"/><circle cx="${x}" cy="${y}" r="5.5"/><text x="${x + (l ? -11 : 11)}" y="${y + dy}" text-anchor="${l ? "end" : "start"}">${esc(t)}</text></g>`; }).join("")}</svg>`;
}

/* Nachrichten */
let nK = "";
function zeigeNews() {
  const ks = [...new Set(N.map(n => n.k).filter(Boolean))]; $("#nKat").innerHTML = ["", ...ks].map(k => `<button class="chip" data-nk="${esc(k)}" aria-pressed="${nK === k}">${esc(k || "Alle")} <small>${k ? N.filter(n => n.k === k).length : N.length}</small></button>`).join("");
  const l0 = N.filter(n => !nK || n.k === nK), l = S.stadt ? l0.filter(n => n.o === S.stadt) : l0, z = l.length ? l : l0;
  $("#nH").textContent = S.stadt && l.length ? "Medizin-Nachrichten aus " + S.stadt : "Neues aus der Medizin";
  $("#nGrid").innerHTML = z.slice(0, 12).map(n => `<a class="card" href="${url(n.link)}" target="_blank" rel="noopener"><div class="meta">${datum(n.datum, { day: "numeric", month: "long" })}${n.k ? `<span class="tag">${esc(n.k)}</span>` : ""}${n.o ? `<span class="tag">${esc(n.o)}</span>` : ""}</div><h3>${esc(n.titel)}</h3><span class="src">${esc(n.quelle)} ›</span></a>`).join("") || `<p class="empty">Gerade keine Meldungen.</p>`;
  $("#nNote").textContent = S.stadt && !l.length ? `Für ${S.stadt} gibt es gerade keine eigene Meldung, deshalb sehen Sie alle.` : "";
}

/* Klicks */
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-s],[data-a],[data-auf],[data-r],[data-e],[data-n],[data-uf],[data-u],[data-ualle],[data-f],[data-k],[data-w],[data-nk],[data-art],[data-karte],[data-merk]"); if (!b) return; const d = b.dataset;
  if ("s" in d) waehleStadt(d.s);
  else if ("a" in d) { S.art = d.a; zeigeK(); }
  else if (d.auf) { S.auf[d.auf] = 1; zeigeK(); }
  else if (d.r) zeigeKlinik(K[+d.r]);
  else if (d.e) { an[d.e] = !an[d.e]; mBar(); mZeichne(); }
  else if (d.n) suchNah(+d.n, b);
  else if ("uf" in d) { uF = d.uf; zeigeU(); }
  else if (d.ualle) { uAlle = true; zeigeU(); }
  else if (d.u) zeigeUni(U[+d.u]);
  else if (d.f) { fach = d.f; zeigeFach(); $("#aMsg").textContent = `Gewählt: ${fName()}. Jetzt den Ort eingeben.`; }
  else if ("k" in d) { kA = d.k; zeigeF(); }
  else if (d.w) { kA = ""; zeigeF(); $("#b" + d.w).scrollIntoView({ block: "center" }); $("#b" + d.w).focus({ preventScroll: true }); }
  else if ("nk" in d) { nK = d.nk; zeigeNews(); }
  else if (d.art) { $("#fArt").value = d.art; entwurf(); }
  else if (d.karte) { dlg.close(); aufKarte(offen, 15); }
  else if (d.merk) { const m = id(offen); merkliste = merkliste.includes(m) ? merkliste.filter(x => x !== m) : [...merkliste, m]; merk("dm_merk", merkliste); b.textContent = merkliste.includes(m) ? "♥ Gemerkt" : "♡ Merken"; zeigeK(); }
});
document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.dataset?.w) e.target.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
$("#dX").onclick = () => dlg.close(); dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
$("#rq").oninput = e => { S.q = e.target.value; zeigeK(); }; $("#ra").onchange = e => { S.abt = e.target.value; S.auf = {}; zeigeK(); }; $("#rs").onchange = e => { S.sort = e.target.value; S.auf = {}; zeigeK(); }; $("#ro").onchange = e => waehleStadt(e.target.value);
$("#rl").onchange = e => { S.land = e.target.value; const k = K.find(x => x.o === S.stadt); if (S.stadt && S.land && k?.l !== S.land) S.stadt = ""; waehleStadt(S.stadt); };
$("#aForm").onsubmit = e => { e.preventDefault(); sucheArzt(false); }; $("#aKarte").onclick = () => sucheArzt(true);
$("#gPlay").onclick = () => gUhr ? gStop() : G && gStart(); $("#gW").oninput = e => { gStop(); woche(+e.target.value); };
$("#meBtn").onclick = async () => { await karteStart(); if (!navigator.geolocation) return mst("Ihr Gerät gibt keinen Standort frei."); navigator.geolocation.getCurrentPosition(p => MAP.setView([p.coords.latitude, p.coords.longitude], 13), () => mst("Der Standort ist hier nicht freigegeben. Wählen Sie oben eine Stadt.")); };
$("#ruhe").onclick = e => { const v = !Bewegung.aus; Bewegung.stopp(v); if (v) gStop(); e.target.setAttribute("aria-pressed", v); e.target.textContent = v ? "Bewegung starten" : "Bewegung anhalten"; };
if (Bewegung.aus) { $("#ruhe").textContent = "Bewegung starten"; $("#ruhe").setAttribute("aria-pressed", true); }

/* Formular */
const FE = ["fArt", "fTitel", "fOrt", "fLink", "fText", "fName"];
const entwurf = () => merk("dm_form", Object.fromEntries(FE.map(i => [i, $("#" + i).value])));
Object.entries(lies("dm_form", {})).forEach(([i, v]) => { if (FE.includes(i)) $("#" + i).value = v; });
$("#form").addEventListener("input", entwurf);
const fText = () => `Art: ${$("#fArt").value}\nTitel: ${$("#fTitel").value}\nOrt: ${$("#fOrt").value}\nLink: ${$("#fLink").value}\nName: ${$("#fName").value}\n\n${$("#fText").value}`;
const fGut = () => { const m = !$("#fTitel").value.trim() ? "Bitte einen Titel oder Namen eintragen." : !$("#fText").value.trim() ? "Bitte eine kurze Beschreibung schreiben." : !$("#fOk").checked ? "Bitte das Häkchen setzen." : ""; $("#fMsg").textContent = m; return !m; };
let KONTAKT = "";
$("#form").addEventListener("submit", e => { e.preventDefault(); if (!fGut()) return; if (!KONTAKT) { $("#fMsg").textContent = "Bitte den Text kopieren und an die Adresse im Impressum schicken."; return; } location.href = `mailto:${KONTAKT}?subject=${encodeURIComponent("de-med: " + $("#fArt").value + " – " + $("#fTitel").value)}&body=${encodeURIComponent(fText())}`; $("#fMsg").textContent = "Ihr E-Mail-Programm sollte sich öffnen. Falls nicht: Text kopieren und an die Adresse im Impressum schicken."; });
$("#fC").onclick = e => { if (fGut()) kopiere(fText(), e.target); };

/* Start */
(async () => {
  $("#nBar").innerHTML = NAHE.map(([t], i) => `<button class="chip" type="button" data-n="${i}" aria-pressed="false">${t}</button>`).join("");
  const [k, u, f, n, g, um, ko] = await Promise.all(["kliniken", "unikliniken", "forschung", "news", "grippe", "umriss", "kontakt"].map(holen));
  K = (k?.kliniken || []).map((x, i) => ({ ...x, i })); U = u?.haeuser || []; F = f?.berichte || []; N = n?.meldungen || []; G = g; UMR = um; KONTAKT = ko?.email || ""; $("#fS").hidden = !KONTAKT;
  zeigeFach(); zeigeGrippe(); zeigeF(); zeigeWelt();
  if (!K.length) { $("#rOut").innerHTML = `<p class="empty">Die Klinikliste konnte nicht geladen werden. Bitte laden Sie die Seite neu.</p>`; return; }
  $("#stK").textContent = K.length; $("#stU").textContent = K.filter(x => x.u).length; auswahlen(); waehleStadt(S.stadt, false); mBar();
  $("#stadtLinks").innerHTML = "Eigene Seiten: " + STAEDTE.map(s => `<a href="krankenhaeuser-${slug(s)}.html">${s}</a>`).join(" · ");
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { karteStart(); io.disconnect(); } }, { rootMargin: "400px" }); io.observe($("#karte"));
  if (/^#[a-z]+$/.test(location.hash)) $(location.hash)?.scrollIntoView({ behavior: "instant" });
})();
}
