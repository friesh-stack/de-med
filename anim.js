/* Animationen: DNA im Kopf, Proteinfaltung, Abwehrzellen, Gewebescan. Läuft nur, wenn sichtbar. */
window.Bewegung = (() => {
  let aus = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const T = [];
  const glatt = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const zufall = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  function kugel(c, x, y, r, f, h) { const g = c.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); g.addColorStop(0, h); g.addColorStop(1, f); c.fillStyle = g; c.beginPath(); c.arc(x, y, Math.max(.1, r), 0, 7); c.fill(); }
  function blob(c, x, y, r, t, n, a) { c.beginPath(); for (let i = 0; i <= 60; i++) { const w = i / 60 * Math.PI * 2, q = r * (1 + a * Math.sin(w * n + t) + a * .6 * Math.sin(w * (n + 2) - t * 1.3)); c[i ? "lineTo" : "moveTo"](x + Math.cos(w) * q, y + Math.sin(w) * q); } c.closePath(); }

  function dna(c, W, H, t) {
    const schmal = W < 700, A = schmal ? { x: W * .02, y: H * .10 } : { x: W * .60, y: -H * .08 }, B = schmal ? { x: W * .98, y: H * .27 } : { x: W * .90, y: H * 1.08 };
    const dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, R = schmal ? 46 : Math.min(130, W * .1), n = schmal ? 22 : 34, L = [];
    const F = [["#ff5a4f", "#ffc1bb"], ["#ffd166", "#fff0c4"], ["#3fc1c9", "#c9f5f7"], ["#ffffff", "#ffffff"]];
    for (let i = 0; i <= n; i++) {
      const s = i / n, w = s * (schmal ? 9 : 11) + t * .7, px = A.x + dx * s, py = A.y + dy * s, k = Math.cos(w) * R, z = Math.sin(w), f = F[i * 7 % 4];
      const a = [px - uy * k, py + ux * k], b = [px + uy * k, py - ux * k];
      L.push([Math.min(z, -z) - .1, () => { c.globalAlpha = .55; c.lineWidth = schmal ? 3 : 5; c.lineCap = "round"; c.strokeStyle = f[0]; c.beginPath(); c.moveTo(...a); c.lineTo(px, py); c.stroke(); c.strokeStyle = F[(i * 7 + 2) % 4][0]; c.beginPath(); c.moveTo(px, py); c.lineTo(...b); c.stroke(); c.globalAlpha = 1; }]);
      for (const [p, zz] of [[a, z], [b, -z]]) L.push([zz, () => { c.globalAlpha = .45 + .55 * (zz + 1) / 2; kugel(c, p[0], p[1], (schmal ? 6 : 12) * (1 + zz * .32), "#0f8f9c", "#d9fbfb"); c.globalAlpha = 1; }]);
    }
    L.sort((a, b) => a[0] - b[0]).forEach(l => l[1]());
    const r = zufall(9); for (let i = 0; i < 26; i++) { const x = r() * W, y = r() * H, v = r(); c.globalAlpha = .10 + v * .16; c.fillStyle = "#bff2f2"; c.beginPath(); c.arc((x + Math.sin(t * .2 + i) * 20), (y - t * (4 + v * 8)) % H + ((y - t * (4 + v * 8)) % H < 0 ? H : 0), 2 + v * 5, 0, 7); c.fill(); } c.globalAlpha = 1;
  }

  const N = 34, ziel = [], start = [];
  { let i = 0; for (; i < 14; i++) ziel.push([-62 + i * 7, -34 + Math.sin(i * 1.75) * 17, Math.cos(i * 1.75)]); for (; i < 20; i++) { const w = (i - 14) / 5 * 3.1 - 1.55; ziel.push([36 + Math.cos(w) * 28, -4 + Math.sin(w) * 30, .2]); } for (; i < 34; i++) ziel.push([28 - (i - 20) * 7, 34 + Math.sin(i * 1.75) * 17, Math.cos(i * 1.75)]); for (let j = 0; j < N; j++) start.push([-140 + j * 280 / (N - 1), 0, 0]); }
  function falt(c, W, H, t) {
    const p = t % 9, g = p < 1 ? 0 : p < 5 ? glatt((p - 1) / 4) : p < 7.6 ? 1 : 1 - glatt((p - 7.6) / 1.4), m = W / 330, f = ["#ff6a5f", "#ffd166", "#3fc1c9", "#8fe3b5"], w = g * t * .5;
    const P = start.map((s, i) => { const q = ziel[i], u = glatt(g * 1.7 - Math.abs(i - N / 2) / N * 1.4), x = s[0] + (q[0] - s[0]) * u, y = s[1] + (q[1] - s[1]) * u + Math.sin(i * .6 + t * 2) * 20 * (1 - u), z = q[2] * 16 * u; return [W / 2 + (x * Math.cos(w) + z * Math.sin(w)) * m, H / 2 + y * m, (-x * Math.sin(w) + z * Math.cos(w)) / 90]; });
    c.lineWidth = 6 * m; c.lineJoin = c.lineCap = "round"; c.strokeStyle = "#7fb2b866"; c.beginPath(); P.forEach((q, i) => c[i ? "lineTo" : "moveTo"](q[0], q[1])); c.stroke();
    P.map((q, i) => [q, i]).sort((a, b) => a[0][2] - b[0][2]).forEach(([q, i]) => kugel(c, q[0], q[1], 8.5 * m * (1 + q[2] * .22), f[i * 5 % 4], "#ffffff"));
  }
  function krebs(c, W, H, t) {
    const p = t % 11, m = W / 330, x = W / 2, y = H / 2, da = glatt((p - 2.2) / 2.6), tod = glatt((p - 6) / 3), neu = p > 10 ? glatt(p - 10) : 0;
    const r = 52 * m * (1 - tod * .72); c.globalAlpha = 1 - tod * .8 * (1 - neu);
    const g = c.createRadialGradient(x, y, r * .1, x, y, r * 1.2); g.addColorStop(0, "#d86bb0"); g.addColorStop(1, "#7a2a6b"); c.fillStyle = g; blob(c, x, y, r, t * 1.4, 7, .07 + tod * .16); c.fill(); c.fillStyle = "#3d1038"; blob(c, x + 4 * m, y - 3 * m, r * .42, -t, 5, .08); c.fill(); c.globalAlpha = 1;
    if (tod > .1) { const z = zufall(5); for (let i = 0; i < 18; i++) { const w = z() * 6.3, d = (40 + z() * 60) * m * tod; c.globalAlpha = (1 - tod) * .9; c.fillStyle = "#d86bb0"; c.beginPath(); c.arc(x + Math.cos(w) * d, y + Math.sin(w) * d, (2 + z() * 5) * m, 0, 7); c.fill(); } c.globalAlpha = 1; }
    for (let i = 0; i < 7; i++) { const w = i / 7 * 6.28 + .4, an = glatt((p - .3 - i * .12) / 1.6), d = (150 - an * 84 - tod * 30) * m; c.save(); c.globalAlpha = 1 - tod; c.translate(x + Math.cos(w) * d, y + Math.sin(w) * d); c.rotate(w + Math.PI / 2); c.strokeStyle = "#ffd166"; c.lineWidth = 3.4 * m; c.lineCap = "round"; c.beginPath(); c.moveTo(0, -10 * m); c.lineTo(0, 0); c.moveTo(0, 0); c.lineTo(-7 * m, 9 * m); c.moveTo(0, 0); c.lineTo(7 * m, 9 * m); c.stroke(); c.restore(); }
    for (let i = 0; i < 4; i++) { const w = i / 4 * 6.28 + .9 + Math.sin(t * .5 + i) * .1, d = (178 - da * 92 + tod * 22) * m; const a = x + Math.cos(w) * d, b = y + Math.sin(w) * d * .86; c.fillStyle = "#1c9aa6"; blob(c, a, b, 23 * m, t * 2 + i, 6, .05); c.fill(); kugel(c, a, b, 13 * m, "#0c5f69", "#8fe9ee"); }
  }
  const Z = (() => { const z = zufall(21), l = []; for (let r = 0; r < 9; r++) for (let s = 0; s < 12; s++) { const bad = Math.hypot(s - 8, r - 3) < 2.1 || (s === 2 && r === 6); l.push([(s + .5 + (r % 2) * .4 + (z() - .5) * .3) / 12.6, (r + .5 + (z() - .5) * .3) / 9, bad, z()]); } return l; })();
  function scan(c, W, H, t) {
    const p = t % 8, s = Math.min(1.1, p / 5), m = W / 330; c.fillStyle = "#f7dfe9"; c.fillRect(0, 0, W, H);
    for (const [x, y, bad, v] of Z) { const X = x * W, Y = y * H, r = (bad ? 14 : 10.5) * m * (.9 + v * .25); c.fillStyle = bad ? "#d992bd" : "#efc0d6"; blob(c, X, Y, r, v * 9, bad ? 5 : 3, bad ? .12 : .04); c.fill(); c.fillStyle = bad ? "#4a1557" : "#8a4a94"; blob(c, X, Y, r * (bad ? .62 : .4), v * 5, 4, bad ? .14 : .04); c.fill(); }
    for (const [x, y, bad, v] of Z) if (bad && x < s - .02) { const a = glatt((s - x) * 7), q = 12.5 * m * (2 - a); c.globalAlpha = a; c.strokeStyle = "#d8281c"; c.lineWidth = 2.6 * m; c.strokeRect(x * W - q, y * H - q, q * 2, q * 2); c.globalAlpha = 1; }
    if (s < 1.08) { const g = c.createLinearGradient((s - .14) * W, 0, s * W, 0); g.addColorStop(0, "#07909c00"); g.addColorStop(1, "#07909c77"); c.fillStyle = g; c.fillRect((s - .14) * W, 0, .14 * W, H); c.fillStyle = "#07707c"; c.fillRect(s * W, 0, 3 * m, H); }
  }
  function neu(id, male, stand) { const e = document.getElementById(id); if (!e) return; const o = { e, male, stand, an: false, t: stand, w: 0 }; T.push(o); new IntersectionObserver(x => { o.an = x[0].isIntersecting; zeichne(o); }).observe(e); new ResizeObserver(() => zeichne(o)).observe(e); }
  function zeichne(o) { const e = o.e, d = Math.min(2, devicePixelRatio || 1), W = e.clientWidth, H = e.clientHeight; if (!W) return; if (e.width !== Math.round(W * d) || e.height !== Math.round(H * d)) { e.width = Math.round(W * d); e.height = Math.round(H * d); } const c = e.getContext("2d"); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); o.male(c, W, H, o.t); }
  let vor = 0; const lauf = z => { const dt = Math.min(.05, (z - vor) / 1000); vor = z; if (!aus) for (const o of T) if (o.an) { o.t += dt; zeichne(o); } requestAnimationFrame(lauf); };
  neu("dna", dna, 3); neu("cFalt", falt, 5.6); neu("cKrebs", krebs, 4.9); neu("cScan", scan, 4.2); requestAnimationFrame(lauf);
  return { get aus() { return aus; }, stopp(v) { aus = v; document.body.classList.toggle("ruhe", v); } };
})();
