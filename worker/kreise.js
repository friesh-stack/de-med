/* Gesprächskreise für de-med.de (Cloudflare Worker mit Durable Object und SQLite).
   Der Server kennt weder Namen noch Inhalte: Spitznamen, Anfragen und Nachrichten kommen verschlüsselt an, die Schlüssel liegen nur bei den Mitgliedern.
   Neue Kreise sind gesperrt, bis der Betreiber sie freigibt. Nachrichten verschwinden nach 90 Tagen, stille Kreise nach 180 Tagen. */
import { DurableObject } from "cloudflare:workers";
const ERLAUBT = /^https:\/\/(www\.)?de-med\.de$|^http:\/\/localhost(:\d+)?$/;
const THEMEN = ["Alkohol", "Glücksspiel", "Rauchen", "Medikamente und Drogen", "Krebs", "Diabetes", "Herz und Kreislauf", "Rheuma", "Multiple Sklerose", "Parkinson", "Long Covid und ME/CFS", "Chronische Schmerzen", "Seltene Erkrankungen", "Depression", "Angst und Panik", "Burnout", "Trauer", "Pflegende Angehörige", "Angehörige von Suchtkranken", "Eltern kranker Kinder", "Anderes Thema", "Essstörungen", "Trauma", "Seelische Krisen"];
const NUR_BEGLEITET = ["Essstörungen", "Trauma", "Seelische Krisen"];
const S = (x, n) => String(x ?? "").replace(/[\u0000-\u0008\u000b-\u001f]/g, "").trim().slice(0, n), ID = /^[a-f0-9]{16}$/, B64 = /^[A-Za-z0-9_-]+$/;
const neuId = () => [...crypto.getRandomValues(new Uint8Array(8))].map(x => x.toString(16).padStart(2, "0")).join("");
const sha = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map(x => x.toString(16).padStart(2, "0")).join("");
const blob = (x, n) => typeof x === "string" && x.length > 10 && x.length <= n && B64.test(x) ? x : null;
const kopf = o => ({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...(ERLAUBT.test(o || "") ? { "Access-Control-Allow-Origin": o, "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE", "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Admin-Key", "Access-Control-Max-Age": "86400", Vary: "Origin" } : {}) });
class Fehler extends Error { constructor(s, t) { super(t); this.s = s; } }
const nein = (s, t) => { throw new Fehler(s, t); };
const TAG = 864e5;

export class Kreise extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.q = (s, ...a) => ctx.storage.sql.exec(s, ...a).toArray();
    this.q(`CREATE TABLE IF NOT EXISTS kreis(id TEXT PRIMARY KEY,name TEXT,thema TEXT,art TEXT,text TEXT,wann TEXT,max INT,offen INT,status TEXT,leiter TEXT,begleiter TEXT,erstellt INT,aktiv INT)`);
    this.q(`CREATE TABLE IF NOT EXISTS mit(kid TEXT,mid TEXT,hash TEXT,pub TEXT,status TEXT,blob TEXT,schluessel TEXT,profil TEXT,seit INT,PRIMARY KEY(kid,mid))`);
    this.q(`CREATE TABLE IF NOT EXISTS nach(id INTEGER PRIMARY KEY AUTOINCREMENT,kid TEXT,mid TEXT,zeit INT,blob TEXT)`); this.q(`CREATE INDEX IF NOT EXISTS nk ON nach(kid,id)`);
    this.q(`CREATE TABLE IF NOT EXISTS meld(id INTEGER PRIMARY KEY AUTOINCREMENT,kid TEXT,nid INT,text TEXT,zeit INT)`);
    this.q(`CREATE TABLE IF NOT EXISTS begl(hash TEXT PRIMARY KEY,daten TEXT,zeit INT)`); this.q(`CREATE TABLE IF NOT EXISTS lim(k TEXT PRIMARY KEY,n INT,tag TEXT)`); this.q(`CREATE TABLE IF NOT EXISTS salz(tag TEXT,wert TEXT)`);
    ctx.blockConcurrencyWhile(async () => { if (!await ctx.storage.getAlarm()) await ctx.storage.setAlarm(Date.now() + TAG); });
  }
  async alarm() {
    const j = Date.now(); this.q("DELETE FROM nach WHERE zeit<?", j - 90 * TAG); this.q("DELETE FROM mit WHERE status='anfrage' AND seit<?", j - 30 * TAG); this.q("DELETE FROM meld WHERE zeit<?", j - 180 * TAG);
    for (const k of this.q("SELECT id FROM kreis WHERE aktiv<?", j - 180 * TAG)) this.weg(k.id); this.q("DELETE FROM lim WHERE tag<>?", this.tag()); await this.ctx.storage.setAlarm(j + TAG);
  }
  tag() { return new Date().toISOString().slice(0, 10); }
  weg(id) { for (const t of ["nach", "mit"]) this.q(`DELETE FROM ${t} WHERE kid=?`, id); this.q("DELETE FROM kreis WHERE id=?", id); }
  /* Zähler je Tag. Adressen gehen nur mit einem täglich neuen Zufallswert gehasht ein und verschwinden am nächsten Tag. */
  async grenze(was, wer, n) {
    const t = this.tag(); let s = this.q("SELECT wert FROM salz WHERE tag=?", t)[0]?.wert; if (!s) { s = neuId() + neuId(); this.q("DELETE FROM salz"); this.q("INSERT INTO salz VALUES(?,?)", t, s); }
    const k = was + (await sha(s + wer)).slice(0, 20), r = this.q("INSERT INTO lim VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n=CASE WHEN tag=excluded.tag THEN n+1 ELSE 1 END,tag=excluded.tag RETURNING n", k, t)[0].n; if (r > n) nein(429, "Das war heute zu oft. Bitte morgen wieder versuchen.");
  }
  async fetch(req) {
    const o = req.headers.get("Origin"), h = kopf(o), aus = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: h });
    try { return aus(await this.los(req)); } catch (e) { if (e instanceof Fehler) return aus({ error: e.message }, e.s); console.error(e); return aus({ error: "Da ist etwas schiefgegangen. Bitte später noch einmal versuchen." }, 500); }
  }
  async los(req) {
    const u = new URL(req.url), p = u.pathname, M = req.method, ip = req.headers.get("CF-Connecting-IP") || "x"; let b = {}, m;
    if (M !== "GET" && M !== "DELETE") { const t = await req.text(); if (t.length > 20000) nein(413, "Der Text ist zu lang."); try { b = t ? JSON.parse(t) : {}; } catch { nein(400, "Die Angaben sind nicht lesbar."); } if (!b || typeof b !== "object") b = {}; }
    if (p === "/" && M === "GET") return { dienst: "Gesprächskreise de-med.de", themen: THEMEN, nurBegleitet: NUR_BEGLEITET };
    if (p === "/stand" && M === "GET") return { wartend: this.q("SELECT COUNT(*) n FROM kreis WHERE status='wartet'")[0].n, meldungen: this.q("SELECT COUNT(*) n FROM meld")[0].n };
    const n = id => this.q("SELECT COUNT(*) n FROM mit WHERE kid=? AND status='drin'", id)[0].n;
    const pub = k => ({ id: k.id, name: k.name, thema: k.thema, art: k.art, text: k.text, wann: k.wann, max: k.max, n: n(k.id), begleiter: k.begleiter ? JSON.parse(k.begleiter) : null, leiterPub: this.q("SELECT pub FROM mit WHERE kid=? AND mid=?", k.id, k.leiter)[0]?.pub });
    if (p === "/kreise" && M === "GET") return { kreise: this.q("SELECT * FROM kreis WHERE status='frei' AND offen=1 ORDER BY aktiv DESC LIMIT 200").map(pub) };
    if (p.startsWith("/admin/")) return this.admin(p, M, b, req, ip, pub);
    const neu = async () => { const token = S(b.token, 60), pk = blob(b.pub, 200); if (!/^[A-Za-z0-9_-]{40,60}$/.test(token) || !pk) nein(400, "Ihr Browser hat keinen Schlüssel erzeugt. Bitte die Seite neu laden."); if (b.regeln !== true || b.alter !== true) nein(400, "Bitte bestätigen Sie die Regeln und Ihr Alter."); return [neuId(), await sha(token), pk]; };
    if (p === "/kreise" && M === "POST") {
      const [mid, hash, pk] = await neu(), name = S(b.name, 70), thema = S(b.thema, 60), text = S(b.text, 600); let bg = null;
      if (name.length < 3 || text.length < 20) nein(400, "Bitte Name und eine kurze Beschreibung eintragen (mindestens 20 Zeichen)."); if (!THEMEN.includes(thema)) nein(400, "Bitte ein Thema wählen.");
      if (/anonyme[rn]?\s+(alkoholiker|spieler)|narcotics anonymous|al-?anon\b/i.test(name)) nein(400, "Dieser Name gehört einer bestehenden Gemeinschaft. Bitte wählen Sie einen eigenen.");
      await this.grenze("neu", ip, 4);
      if (b.code) { bg = this.q("SELECT daten FROM begl WHERE hash=?", await sha(S(b.code, 40)))[0]; if (!bg) nein(403, "Dieser Begleiter-Code ist nicht gültig."); }
      if (!bg && NUR_BEGLEITET.includes(thema)) nein(400, "Zu diesem Thema gibt es hier nur Kreise mit fachlicher Begleitung.");
      if (this.q("SELECT COUNT(*) n FROM kreis WHERE status='wartet'")[0].n >= 60) nein(503, "Zurzeit warten sehr viele Kreise auf die Prüfung. Bitte später noch einmal versuchen.");
      const id = neuId(), j = Date.now(); this.q("INSERT INTO kreis VALUES(?,?,?,?,?,?,?,1,'wartet',?,?,?,?)", id, name, thema, bg ? "begleitet" : "anonym", text, S(b.wann, 100), [6, 8, 10, 12, 15].includes(+b.max) ? +b.max : 10, mid, bg ? bg.daten : null, j, j);
      this.q("INSERT INTO mit VALUES(?,?,?,?,'drin',NULL,NULL,?,?)", id, mid, hash, pk, blob(b.profil, 1000), j); return { id, mid };
    }
    if (!(m = p.match(/^\/kreis\/([a-f0-9]{16})(?:\/([a-z]+)(?:\/([a-f0-9]{1,16}))?)?$/))) nein(404, "Nicht gefunden.");
    const k = this.q("SELECT * FROM kreis WHERE id=?", m[1])[0], w = m[2] || "", z = m[3] || ""; if (!k) nein(404, "Diesen Kreis gibt es nicht mehr.");
    if (w === "anfrage" && M === "POST") {
      if (k.status !== "frei" || !k.offen) nein(403, "Dieser Kreis nimmt zurzeit niemanden auf."); if (n(k.id) >= k.max) nein(409, "Dieser Kreis ist voll."); const [mid, hash, pk] = await neu(), bl = blob(b.blob, 3000); if (!bl) nein(400, "Die Anfrage ist leer."); await this.grenze("anf", ip, 10);
      if (this.q("SELECT COUNT(*) n FROM mit WHERE kid=? AND status='anfrage'", k.id)[0].n >= 40) nein(409, "Hier warten schon viele Anfragen. Bitte später noch einmal versuchen.");
      this.q("INSERT INTO mit VALUES(?,?,?,?,'anfrage',?,NULL,NULL,?)", k.id, mid, hash, pk, bl, Date.now()); return { id: k.id, mid };
    }
    /* ab hier nur mit Zugang: Authorization: Bearer <mid>.<token> */
    const a = (req.headers.get("Authorization") || "").match(/^Bearer ([a-f0-9]{16})\.([A-Za-z0-9_-]{40,60})$/); if (!a) nein(401, "Sie haben keinen Zugang zu diesem Kreis.");
    const ich = this.q("SELECT * FROM mit WHERE kid=? AND mid=?", k.id, a[1])[0]; if (!ich || ich.hash !== await sha(a[2])) nein(401, "Sie haben keinen Zugang mehr zu diesem Kreis.");
    const leitet = k.leiter === ich.mid, L = () => leitet || nein(403, "Das kann nur die Leitung."), F = () => k.status === "frei" || nein(403, k.status === "wartet" ? "Der Kreis wird noch geprüft." : "Dieser Kreis ist gesperrt.");
    if (!w && M === "GET") {
      const g = { kreis: pub(k), status: k.status, offen: !!k.offen, leitet, mein: ich.status, mid: ich.mid }; if (ich.status !== "drin") return g;
      const seit = parseInt(u.searchParams.get("seit") || "0", 10) || 0; g.schluessel = ich.schluessel; g.leiter = k.leiter; g.mitglieder = this.q("SELECT mid,profil,pub,seit FROM mit WHERE kid=? AND status='drin' ORDER BY seit", k.id);
      g.nachrichten = this.q("SELECT * FROM (SELECT id,mid,zeit,blob FROM nach WHERE kid=? AND id>? ORDER BY id DESC LIMIT 200) ORDER BY id", k.id, seit); g.ids = this.q("SELECT id FROM nach WHERE kid=? ORDER BY id DESC LIMIT 200", k.id).map(x => x.id);
      if (leitet) g.anfragen = this.q("SELECT mid,pub,blob,seit FROM mit WHERE kid=? AND status='anfrage' ORDER BY seit", k.id); return g;
    }
    if (w === "gehen" && M === "POST") { if (leitet && n(k.id) > 1) nein(409, "Bitte übergeben Sie zuerst die Leitung oder lösen Sie den Kreis auf."); if (leitet) { this.weg(k.id); return { ok: true }; } this.q("DELETE FROM nach WHERE kid=? AND mid=?", k.id, ich.mid); this.q("DELETE FROM mit WHERE kid=? AND mid=?", k.id, ich.mid); return { ok: true }; }
    if (!w && M === "DELETE") { L(); this.weg(k.id); return { ok: true }; }
    if (ich.status !== "drin") nein(403, "Die Leitung hat Ihre Anfrage noch nicht beantwortet."); F();
    if (!w && M === "PUT") { L(); this.q("UPDATE kreis SET offen=?,wann=? WHERE id=?", b.offen ? 1 : 0, S(b.wann, 100), k.id); return { ok: true }; }
    if (w === "profil" && M === "POST") { this.q("UPDATE mit SET profil=? WHERE kid=? AND mid=?", blob(b.blob, 1000) || nein(400, "Der Spitzname fehlt."), k.id, ich.mid); return { ok: true }; }
    if (w === "nachricht" && M === "POST") { const x = blob(b.blob, 12000); if (!x) nein(400, "Der Text ist leer oder zu lang."); await this.grenze("msg", k.id + ich.mid, 200); const j = Date.now(), r = this.q("INSERT INTO nach(kid,mid,zeit,blob) VALUES(?,?,?,?) RETURNING id", k.id, ich.mid, j, x)[0]; this.q("UPDATE kreis SET aktiv=? WHERE id=?", j, k.id); return { id: r.id, zeit: j }; }
    if (w === "nachricht" && M === "DELETE") { const x = this.q("SELECT mid FROM nach WHERE kid=? AND id=?", k.id, parseInt(z, 10))[0]; if (x) { if (x.mid !== ich.mid) L(); this.q("DELETE FROM nach WHERE kid=? AND id=?", k.id, parseInt(z, 10)); } return { ok: true }; }
    if (w === "melden" && M === "POST") { const t = S(b.text, 6000); if (t.length < 3) nein(400, "Bitte kurz beschreiben, was passiert ist."); await this.grenze("mel", k.id + ich.mid, 20); this.q("INSERT INTO meld(kid,nid,text,zeit) VALUES(?,?,?,?)", k.id, parseInt(b.nid, 10) || 0, t, Date.now()); return { ok: true }; }
    if (M === "POST" && ["aufnehmen", "entfernen", "leitung"].includes(w)) {
      L(); const x = ID.test(z) && this.q("SELECT * FROM mit WHERE kid=? AND mid=?", k.id, z)[0]; if (!x || x.mid === ich.mid) nein(404, "Diese Person ist nicht mehr dabei.");
      if (w === "aufnehmen") { if (n(k.id) >= k.max) nein(409, "Der Kreis ist voll."); if (x.status !== "anfrage") return { ok: true }; this.q("UPDATE mit SET status='drin',blob=NULL,schluessel=?,seit=? WHERE kid=? AND mid=?", blob(b.schluessel, 1000) || nein(400, "Der Schlüssel fehlt."), Date.now(), k.id, z); }
      if (w === "entfernen") this.q("DELETE FROM nach WHERE kid=? AND mid=?", k.id, z); if (w === "entfernen") this.q("DELETE FROM mit WHERE kid=? AND mid=?", k.id, z);
      if (w === "leitung") { if (x.status !== "drin") nein(400, "Das geht nur bei Mitgliedern."); if (k.art === "begleitet") nein(400, "In begleiteten Kreisen bleibt die Leitung bei der Fachperson."); this.q("UPDATE kreis SET leiter=? WHERE id=?", z, k.id); this.q("DELETE FROM mit WHERE kid=? AND status='anfrage'", k.id); }
      return { ok: true };
    }
    nein(404, "Nicht gefunden.");
  }
  async admin(p, M, b, req, ip, pub) {
    const key = req.headers.get("X-Admin-Key") || ""; await this.grenze("adv", ip, 300);
    /* Derselbe Verwaltungsschlüssel wie beim Literaturportal: dort prüfen lassen, hier nichts speichern */
    if (key.length < 8) nein(401, "Der Schlüssel stimmt nicht."); const r = await this.env.AUTOREN.fetch("https://autoren-api/admin/kreise", { headers: { "X-Admin-Key": key } }); if (r.status !== 200) { await this.grenze("adf", ip, 20); nein(401, "Der Schlüssel stimmt nicht."); } await r.body?.cancel(); let m;
    if (p === "/admin/alles" && M === "GET") return { kreise: this.q("SELECT * FROM kreis ORDER BY status='wartet' DESC,erstellt DESC").map(k => ({ ...pub(k), status: k.status, offen: !!k.offen, erstellt: k.erstellt, aktiv: k.aktiv })), meldungen: this.q("SELECT meld.*,kreis.name FROM meld LEFT JOIN kreis ON kreis.id=meld.kid ORDER BY meld.id DESC"), begleiter: this.q("SELECT substr(hash,1,12) id,daten,zeit FROM begl ORDER BY zeit DESC").map(x => ({ id: x.id, zeit: x.zeit, ...JSON.parse(x.daten) })) };
    if ((m = p.match(/^\/admin\/kreis\/([a-f0-9]{16})\/(frei|sperren|loeschen)$/)) && M === "POST") { if (m[2] === "loeschen") this.weg(m[1]); else this.q("UPDATE kreis SET status=?,aktiv=? WHERE id=?", m[2] === "frei" ? "frei" : "gesperrt", Date.now(), m[1]); return { ok: true }; }
    if ((m = p.match(/^\/admin\/meldung\/(\d+)\/(erledigt|nachricht)$/)) && M === "POST") { if (m[2] === "nachricht") { const x = this.q("SELECT * FROM meld WHERE id=?", +m[1])[0]; if (x?.nid) this.q("DELETE FROM nach WHERE kid=? AND id=?", x.kid, x.nid); } else this.q("DELETE FROM meld WHERE id=?", +m[1]); return { ok: true }; }
    if (p === "/admin/begleiter" && M === "POST") { const d = { name: S(b.name, 80), beruf: S(b.beruf, 120), kosten: S(b.kosten, 120), web: /^https:\/\/\S+$/.test(b.web || "") ? S(b.web, 200) : "" }; if (!d.name || !d.beruf) nein(400, "Name und Beruf fehlen."); const c = (neuId() + neuId()).slice(0, 20); this.q("INSERT INTO begl VALUES(?,?,?)", await sha(c), JSON.stringify(d), Date.now()); return { code: c }; }
    if ((m = p.match(/^\/admin\/begleiter\/([a-f0-9]{12})$/)) && M === "DELETE") { this.q("DELETE FROM begl WHERE substr(hash,1,12)=?", m[1]); return { ok: true }; }
    nein(404, "Nicht gefunden.");
  }
}
export default { async fetch(req, env) { const o = req.headers.get("Origin"); if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: kopf(o) }); if (o && !ERLAUBT.test(o)) return new Response('{"error":"Nicht erlaubt."}', { status: 403, headers: kopf(o) }); return env.KREISE.get(env.KREISE.idFromName("alle")).fetch(req); } };
