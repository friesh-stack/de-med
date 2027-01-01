/* Arzt online und Apotheke online: Suche, Anfragen und Bestellzettel. Alle Eingaben bleiben im Browser, bis der Mensch sie selbst verschickt. */
(() => {
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const hol = u => fetch(u).then(r => r.ok ? r.json() : null).catch(() => null), F = $("#dForm"), APO = F?.dataset.art === "apotheke", ORD = APO ? "apotheken" : "aerzte", v = s => ($(s)?.value || "").trim();
const tel = t => t["contact:whatsapp"] && !t.phone && !t["contact:phone"] ? t["contact:whatsapp"] : (t.phone || t["contact:phone"] || "").split(";")[0].trim(), web = t => { const w = (t.website || t["contact:website"] || "").split(";")[0].trim(); return !w ? "" : /^https?:\/\//i.test(w) ? w : /^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(w) ? "https://" + w : ""; };
const nr = s => { let n = s.replace(/\(0\)/g, "").replace(/[^\d+]/g, ""); if (n.startsWith("00")) n = n.slice(2); else if (n.startsWith("+")) n = n.slice(1); else if (n.startsWith("0")) n = "49" + n.slice(1); return n; }, mobil = n => /^491[567]\d{7,}$/.test(n);
const km = (a, b) => 111.2 * Math.hypot(a[0] - b[0], (a[1] - b[1]) * Math.cos(a[0] * Math.PI / 180)), dist = d => d < 1 ? Math.max(50, Math.round(d * 20) * 50) + "\u00a0m" : d.toFixed(1).replace(".", ",") + "\u00a0km";
let ORTE, KACH, wahl = null, liste = []; const sp = {};
async function mitte(s) {
  ORTE ??= await hol("orte_index.json"); if (!ORTE) return null; const q = s.toLowerCase().trim(), p = q.match(/\b\d{5}\b/)?.[0];
  if (p) { if (ORTE[p]) return ORTE[p]; const n = Object.keys(ORTE).filter(k => k.startsWith(p.slice(0, 3))); return n.length ? ORTE[n.sort((a, b) => Math.abs(a - p) - Math.abs(b - p))[0]] : null; }
  const a = Object.values(ORTE), t = a.filter(o => o[2].toLowerCase() === q), z = t.length ? t : a.filter(o => o[2].toLowerCase().startsWith(q)); if (!z.length || q.length < 2) return null;
  const n = {}; z.forEach(o => (n[o[2]] ??= []).push(o)); const b = Object.values(n).sort((x, y) => y.length - x.length)[0], m = i => b.map(o => o[i]).sort((x, y) => x - y)[b.length >> 1]; return [m(0), m(1), b[0][2]];
}
async function nah(m) {
  KACH ??= await hol(ORD + "/kacheln.json"); if (!KACH) throw 0; const f = $("#dFach")?.value; let l = [];
  for (const r of [.13, .3, .6]) {
    l = []; for (let y = Math.floor((m[0] - r) * 2); y <= Math.floor((m[0] + r) * 2); y++) for (let x = Math.floor((m[1] - r * 1.6) * 2); x <= Math.floor((m[1] + r * 1.6) * 2); x++) { const k = y + "_" + x; if (KACH.includes(k)) l.push(...((await (sp[k] ??= hol(`${ORD}/k_${k}.json`)))?.praxen || [])); }
    l = l.filter(p => APO || (f === "dentist" || f === "veterinary" ? p.t.amenity === f : p.t.amenity !== "veterinary" && (p.t["healthcare:speciality"] || "").split(/\s*;\s*/).includes(f))).map(p => ({ ...p, d: km(m, [p.lat, p.lon]) })).sort((a, b) => a.d - b.d); if (l.length >= 5) break;
  }
  return l;
}
let zahl = 6;
function zeige() {
  $("#dListe").innerHTML = liste.slice(0, zahl).map((p, i) => { const t = p.t, a = [[t["addr:street"], t["addr:housenumber"]].filter(Boolean).join(" "), [t["addr:postcode"], t["addr:city"]].filter(Boolean).join(" ")].filter(Boolean).join(", "); return `<button type="button" data-i="${i}" aria-pressed="${wahl === p}"><b>${esc(t.name)}</b><span>${esc(a)}${a ? " · " : ""}${dist(p.d)}</span>${tel(t) ? `<span>${esc(tel(t))}</span>` : ""}<span class="tg">${[t["contact:whatsapp"] && "WhatsApp", web(t) && "Website", (t.email || t["contact:email"]) && "E-Mail", t.delivery === "yes" && "Botendienst"].filter(Boolean).join(" · ")}</span></button>`; }).join("") + (liste.length > zahl ? `<button type="button" class="mehr" data-m="1">Mehr zeigen</button>` : "");
}
async function suche(m) {
  const g = $("#dMsg"); g.textContent = "Suche läuft …"; $("#dListe").innerHTML = ""; zahl = 6;
  try { m ??= await mitte(v("#dOrt")); if (!m) { g.textContent = "Diesen Ort kennen wir nicht. Bitte die Postleitzahl eingeben."; return; } liste = await nah(m); g.textContent = liste.length ? `${APO ? "Apotheken" : "Praxen"} in der Nähe${m[2] ? " von " + m[2] : ""}. Bitte eine antippen.` : "Hier ist nichts eingetragen. Sie können den Namen unten selbst eintragen."; zeige(); }
  catch { g.textContent = "Die Liste lässt sich gerade nicht laden. Sie können den Namen unten selbst eintragen."; }
}
function setz(p) { wahl = p; $("#dZiel").value = p.t.name; zeige(); neu(); }
/* Zeilen für Mittel */
const zeile = () => { const d = document.createElement("div"); d.className = "zeile"; d.innerHTML = `<label>Name des Mittels<input data-z="n" placeholder="zum Beispiel Nasenspray"></label><label>PZN (falls bekannt)<input data-z="p" inputmode="numeric" maxlength="8"></label><label>Packungen<input data-z="m" type="number" min="1" max="20" value="1"></label><label>Rezept<select data-z="r"><option value="">ohne Rezept</option><option>E-Rezept auf der Karte</option><option>Rezept auf Papier</option></select></label><button type="button" class="btn weg" aria-label="Mittel entfernen">Entfernen</button>`; return d; };
const planzeile = () => { const d = document.createElement("div"); d.className = "zeile plan"; d.innerHTML = `<label>Mittel und Stärke<input data-p="n"></label>${["morgens", "mittags", "abends", "nachts"].map(x => `<label>${x}<input data-p="${x}" placeholder="0"></label>`).join("")}<label>Wofür oder Hinweis<input data-p="h"></label><button type="button" class="btn weg" aria-label="Mittel entfernen">Entfernen</button>`; return d; };
const mittel = () => $$("#dZeilen .zeile").map(z => { const g = k => z.querySelector(`[data-z=${k}]`).value.trim(); return g("n") || g("p") ? `- ${g("m") || 1} x ${g("n") || "Mittel"}${g("p") ? `, PZN ${g("p")}` : ""}${g("r") ? `, ${g("r")}` : ""}` : ""; }).filter(Boolean);
function text(wa) {
  const n = v("#dName"), t = v("#dTel"), w = v("#dWann"), x = v("#dText");
  if (APO) return ["Guten Tag,", "", "ich möchte bestellen:", ...(mittel().length ? mittel() : ["- (noch nichts eingetragen)"]), "", $("#dLief").value === "bo" ? `Bitte liefern an: ${v("#dAdr") || "(Adresse fehlt)"}` : "Ich hole die Bestellung ab.", w && `Wunschzeit: ${w}`, x && `Hinweis: ${x}`, "", "Bitte bestätigen Sie mir die Bestellung und den Preis.", "", n, t && `Telefon: ${t}`].filter((z, i, a) => z || (z === "" && a[i + 1] !== "")).join("\n").trim();
  return ["Guten Tag,", "", `ich bitte um: ${$("#dWas").selectedOptions[0].text}.`, w &&  `Passende Zeit: ${w}`, `${$("#dNeu").value}, ${$("#dVers").value}.`, !wa && x ? `Es geht um: ${x}` : null, "", "Bitte melden Sie sich bei mir.", "", n, v("#dGeb") && !wa ? `Geburtsdatum: ${v("#dGeb")}` : null, t && `Telefon: ${t}`].filter(z => z || z === "").join("\n").trim();
}
function neu() {
  if (!F) return; const p = wahl && v("#dZiel") === wahl.t.name ? wahl.t : null, n = p && tel(p), w = p && web(p); $("#dVor").textContent = text();
  const c = $("#dCall"); c.hidden = !n; if (n) { c.href = "tel:+" + nr(n); c.textContent = n + " anrufen"; } const u = $("#dWeb"); u.hidden = !w; if (w) u.href = w; if (APO) $("#dAdrL").hidden = $("#dLief").value !== "bo";
}
function fehlt() { const a = $("#dAus"); if (APO && !mittel().length) { a.textContent = "Bitte tragen Sie mindestens ein Mittel ein."; $("#dZeilen input").focus(); return true; } if (APO && $("#dLief").value === "bo" && !v("#dAdr")) { a.textContent = "Für die Lieferung fehlt die Adresse."; $("#dAdr").focus(); return true; } if (!v("#dName") || !v("#dTel")) { a.textContent = "Bitte Name und Telefonnummer eintragen, damit man Sie erreicht."; $(v("#dName") ? "#dTel" : "#dName").focus(); return true; } return false; }
const erlaubt = () => { if (!APO || $("#dOk").checked) return true; $("#dAus").textContent = "Bitte setzen Sie zuerst den Haken, oder rufen Sie an."; $("#dOk").focus(); return false; };
function druck(titel, inhalt) { let b = $("#blatt"); if (!b) { b = document.createElement("div"); b.id = "blatt"; document.body.append(b); } b.innerHTML = `<h1>${esc(titel)}</h1>${inhalt}<p class="fuss">Erstellt mit de-med.de</p>`; document.documentElement.classList.add("drucke"); window.print(); }
addEventListener("afterprint", () => document.documentElement.classList.remove("drucke"));
if (F) {
  if (APO) { $("#dZeilen").append(zeile()); $("#dMehr").onclick = () => { const z = zeile(); $("#dZeilen").append(z); z.querySelector("input").focus(); }; }
  const was = new URLSearchParams(location.search).get("was"); if (was && $("#dWas")) { const o = [...$("#dWas").options].find(o => o.value === was); if (o) $("#dWas").value = o.value; }
  F.addEventListener("submit", e => e.preventDefault()); F.addEventListener("input", neu); F.addEventListener("change", neu);
  $("#dSuch").onclick = () => suche(); $("#dOrt").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); suche(); } }); $("#dFach")?.addEventListener("change", () => { if (liste.length || v("#dOrt")) suche(); });
  $("#dHier").onclick = () => { const g = $("#dMsg"); if (!navigator.geolocation) { g.textContent = "Ihr Browser gibt keinen Standort frei."; return; } g.textContent = "Standort wird gesucht …"; navigator.geolocation.getCurrentPosition(p => suche([p.coords.latitude, p.coords.longitude, ""]), () => g.textContent = "Der Standort ist nicht freigegeben. Bitte die Postleitzahl eingeben.", { timeout: 12000 }); };
  $("#dListe").onclick = e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.m) { zahl += 12; zeige(); } else setz(liste[+b.dataset.i]); };
  $("#dWa").onclick = () => { if (fehlt() || !erlaubt()) return; const t = wahl && v("#dZiel") === wahl.t.name ? wahl.t : {}, w = t["contact:whatsapp"] ? nr(t["contact:whatsapp"]) : mobil(nr(tel(t))) ? nr(tel(t)) : ""; $("#dAus").textContent = w ? "WhatsApp öffnet sich. Dort tippen Sie auf Senden." : `WhatsApp öffnet sich. Wählen Sie dort den Kontakt Ihrer ${APO ? "Apotheke" : "Praxis"}. Hat sie kein WhatsApp, rufen Sie bitte an.`; open(`https://wa.me/${/^\d{8,15}$/.test(w) ? w : ""}?text=${encodeURIComponent(text(true))}`, "_blank", "noopener"); };
  if ($("#dMail")) $("#dMail").onclick = () => { if (fehlt() || !erlaubt()) return; const t = wahl && v("#dZiel") === wahl.t.name ? wahl.t : {}, m = (t.email || t["contact:email"] || "").split(";")[0].trim(); $("#dAus").textContent = m ? "Ihr E-Mail-Programm öffnet sich. Dort tippen Sie auf Senden." : "Für diese Apotheke kennen wir keine E-Mail-Adresse. Bitte tragen Sie sie im E-Mail-Programm ein."; location.href = `mailto:${encodeURIComponent(m).replace("%40", "@")}?subject=${encodeURIComponent("Bestellung")}&body=${encodeURIComponent(text())}`; };
  $("#dKop").onclick = async () => { try { await navigator.clipboard.writeText(text()); $("#dAus").textContent = "Text kopiert."; } catch { getSelection().selectAllChildren($("#dVor")); $("#dAus").textContent = "Bitte den markierten Text kopieren."; } };
  $("#dDru").onclick = () => { if (!fehlt()) druck(APO ? "Bestellung an die Apotheke" : "Anfrage an die Praxis", `<p><b>${esc(v("#dZiel"))}</b></p><pre>${esc(text())}</pre>`); };
  neu();
}
document.addEventListener("click", e => { const w = e.target.closest(".weg"); if (w) { const z = w.closest(".zeile"); if (z.parentNode.children.length > 1) z.remove(); else z.querySelectorAll("input").forEach(i => i.value = i.type === "number" ? 1 : ""); neu(); } });
/* Formulare zum Drucken */
if ($("#pZeilen")) { $("#pZeilen").append(planzeile()); $("#pMehr").onclick = () => { const z = planzeile(); $("#pZeilen").append(z); z.querySelector("input").focus(); }; }
$$("form.druck").forEach(f => f.addEventListener("submit", e => { e.preventDefault(); const g = n => esc(f.elements[n]?.value.trim()) || "______________________", u = `<p class="unter">Ort, Datum: ______________________ &nbsp; Unterschrift: ______________________</p>`;
  if (f.elements.wer) druck(f.dataset.titel, `<p>Ich, ${g("ich")}, geboren am ${g("geb")}, wohnhaft ${g("adr")},</p><p>bevollmächtige ${g("wer")},</p><p>in der Apotheke ${g("apo")} Medikamente und Rezepte für mich abzuholen und die nötigen Auskünfte zu erhalten.</p><p>Die Vollmacht gilt bis ${g("bis")}. Die bevollmächtigte Person weist sich aus.</p>${u}`);
  else druck(f.dataset.titel, `<p>Name: ${g("ich")} &nbsp; Geburtsdatum: ${g("geb")} &nbsp; Stand: ${new Date().toLocaleDateString("de-DE")}</p><table><tr><th>Mittel und Stärke</th><th>morgens</th><th>mittags</th><th>abends</th><th>nachts</th><th>Hinweis</th></tr>${$$("#pZeilen .zeile").map(z => "<tr>" + [...z.querySelectorAll("input")].map(i => `<td>${esc(i.value)}</td>`).join("") + "</tr>").join("")}</table><p>Bitte zeigen Sie diesen Plan bei jedem Arztbesuch und in der Apotheke.</p>`); }));
/* Zuzahlung ab 1. Januar 2027: 10 Prozent, mindestens 7,50, höchstens 15 Euro, nie mehr als der Preis */
$("#zPreis")?.addEventListener("input", e => { const p = parseFloat(e.target.value.replace(",", ".")), z = Math.min(p, Math.max(7.5, Math.min(15, p / 10))); $("#zAus").innerHTML = p > 0 ? `<b>Zuzahlung: ${z.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Euro</b>` : "<b>Ihre Zuzahlung erscheint hier.</b>"; });
/* Partner, die sich eingetragen haben: partner.json */
(async () => {
  const b = $("#partner"); if (!b) return; const l = (await hol("partner.json"))?.[b.dataset.art] || []; if (!l.length) return; b.hidden = false;
  b.innerHTML = `<p class="pf">Anzeige</p><h2>${APO ? "Apotheken, die online Bestellungen annehmen" : "Diese Praxen sind online erreichbar"}</h2><div class="wahl">` + l.map(p => `<div>${/^(photos|partner)\/[\w.-]+\.(jpg|png|webp)$/.test(p.bild || "") ? `<img src="${p.bild}" alt="" loading="lazy" style="width:100%;height:auto;aspect-ratio:3/2;object-fit:cover;border-radius:14px;margin-bottom:10px">` : ""}<h3>${esc(p.name)}</h3><p>${esc([p.fach, p.ort, p.zeiten].filter(Boolean).join(" · "))}</p>${p.text ? `<p>${esc(p.text)}</p>` : ""}<div class="wege">${p.telefon ? `<a class="btn rot" href="tel:+${nr(p.telefon)}">Anrufen</a>` : ""}${p.whatsapp ? `<a class="btn" href="https://wa.me/${nr(p.whatsapp)}" target="_blank" rel="noopener">WhatsApp</a>` : ""}${/^https:/.test(p.video || "") ? `<a class="btn" href="${esc(p.video)}" target="_blank" rel="noopener">Video starten</a>` : ""}${/^https:/.test(p.shop || "") ? `<a class="btn" href="${esc(p.shop)}" target="_blank" rel="noopener">Shop</a>` : ""}</div></div>`).join("") + "</div>";
})();
/* Anmeldung für Ärzte und Apotheken, geht per E-Mail an den Betreiber */
$$("form.mit").forEach(f => f.addEventListener("submit", async e => { e.preventDefault(); const k = (await hol("kontakt.json"))?.email, t = [...f.elements].filter(x => x.name && x.value.trim()).map(x => `${x.name}: ${x.value.trim()}`).join("\n"), m = f.querySelector("[role=status]"); if (!k) { m.textContent = "Bitte schreiben Sie an die Adresse im Impressum."; return; } m.textContent = "Ihr E-Mail-Programm öffnet sich. Dort tippen Sie auf Senden."; location.href = `mailto:${k}?subject=${encodeURIComponent(f.dataset.betreff)}&body=${encodeURIComponent(t)}`; }));
})();
