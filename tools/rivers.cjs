/* Finds the way of Kerala's rivers and the places of the Western Ghats on the finished map and
   writes them into shared/map.js (between the BAKED markers). Run it again after moving roads,
   stations, forts or plots:   node tools/rivers.cjs */
process.env.KL_RAW = "1";
const fs = require("fs"), path = require("path"), F = path.join(__dirname, "../shared/map.js"), SK = require(F), m = SK.getMap("keralam");
const W = m.world.w, H = m.world.h, G = 160, nx = Math.ceil(W / G), ny = Math.ceil(H / G);
const hard = new Float32Array(nx * ny).fill(1e9), road = new Uint8Array(nx * ny), soft = new Uint8Array(nx * ny);     // hard: distance to things a river can't touch
const each = (x0, y0, x1, y1, f) => { for (let j = Math.max(0, Math.floor(y0 / G)); j <= Math.min(ny - 1, Math.floor(y1 / G)); j++) for (let i = Math.max(0, Math.floor(x0 / G)); i <= Math.min(nx - 1, Math.floor(x1 / G)); i++) f(j * nx + i, (i + 0.5) * G, (j + 0.5) * G); };
const PAD = 900, box = (x0, y0, x1, y1) => each(x0 - PAD, y0 - PAD, x1 + PAD, y1 + PAD, (k, x, y) => { const d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1)); if (d < hard[k]) hard[k] = d; });
for (const r of m.rects) if (r.kind === "home" || r.kind === "bldg") { if (r.plot == null) each(r.x - 60, r.y - 60, r.x + r.w + 60, r.y + r.h + 60, (k) => (soft[k] = 1)); } else if (!(r.kind === "rock" || r.kind === "hedge")) box(r.x, r.y, r.x + r.w, r.y + r.h);
for (const p of m.plots) box(p.x - 190, p.y - 170, p.x + 190, p.y + 170);
for (const l of m.landmarks) if (!["athirappilly"].includes(l.id) && l.r < 600) box(l.x - l.r * 0.8, l.y - l.r * 0.8, l.x + l.r * 0.8, l.y + l.r * 0.8);
for (const a of m.airports) box(a.box.x0, a.box.y0, a.box.x1, a.box.y1);
for (const s of m.stations) box(s.x - 640, s.y - 880, s.x + 900, s.y + 880);
for (const s of m.metro.stations) box(s.x - 640, s.y - 640, s.x + 640, s.y + 640);
for (const t of m.towns) box(t.x - 620, t.y - 560, t.x + 620, t.y + 560);
for (const L of [m.jobs, m.stores, m.portals, m.shrines, m.gunshops, m.pumps, m.sites, m.chairs, m.chayakkadas]) for (const q of L || []) box(q.x - 90, q.y - 90, q.x + 90, q.y + 90);
for (const g of m.grounds) box(g.x - g.w / 2, g.y - g.h / 2, g.x + g.w / 2, g.y + g.h / 2); if (m.jail) box(m.jail.x - 200, m.jail.y - 200, m.jail.x + m.jail.w + 300, m.jail.y + m.jail.h + 300); if (m.zoo) box(m.zoo.x - 430, m.zoo.y - 380, m.zoo.x + 430, m.zoo.y + 380); if (m.welcome) box(m.welcome.x - 500, m.welcome.y - 500, m.welcome.x + 500, m.welcome.y + 500);
box(60950 - 1750, 99682 - 1750, 60950 + 1750, 99682 + 1750);      // Thrissur
for (const z of m.zones) if ((z.type === "water" || z.type === "tea") && z.shape === "rect") box(z.x, z.y, z.x + z.w, z.y + z.h);
const line = (pts, pad) => { for (let i = 0; i < pts.length - 1; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 60)); for (let k = 0; k <= n; k++) each(x1 + (x2 - x1) * k / n - pad, y1 + (y2 - y1) * k / n - pad, x1 + (x2 - x1) * k / n + pad, y1 + (y2 - y1) * k / n + pad, (q) => (road[q] = 1)); } };
for (const p of m.paths) line(p.pts, p.w / 2 + 40); line(m.railway, 130);
// junctions, sharp bends: no crossing there
{ const J = new Map(); m.paths.forEach((p, i) => p.pts.forEach(([x, y]) => { const k = Math.floor(x / 500) * 1000 + Math.floor(y / 500); if (!J.has(k)) J.set(k, new Set()); J.get(k).add(i); })); for (const [k, s] of J) if (s.size > 1) { const x = Math.floor(k / 1000) * 500, y = (k % 1000) * 500; box(x + 150, y + 150, x + 350, y + 350); } }
const geo = m.geo, A = m.landmarks.find((l) => l.id === "athirappilly"), FX = 76273, FY = 110243, V = 135861;
// name, half width at the source and mouth, way points: [lat, lon] or { x, y } on the map
const R = [
  ["Chandragiri", "ചന്ദ്രഗിരിപ്പുഴ", 60, 130, [[12.46, 75.33], [12.47, 75.12], [12.455, 74.99]]],
  ["Valapattanam", "വളപട്ടണം പുഴ", 60, 170, [[12.0, 75.78], [12.04, 75.56], [11.94, 75.40], [11.93, 75.29]]],
  ["Chaliyar", "ചാലിയാർ", 60, 180, [[11.45, 76.33], [11.30, 76.20], [11.31, 76.02], [11.17, 75.86], [11.16, 75.79]]],
  ["Bharathappuzha", "ഭാരതപ്പുഴ", 110, 260, [[10.70, 76.72], [10.74, 76.52], [10.715, 76.38], [10.72, 76.20], [10.80, 76.03], [10.79, 75.90]]],
  ["Chalakudy", "ചാലക്കുടിപ്പുഴ", 150, 170, [{ x: FX, y: FY + 40 }, { x: FX, y: FY + 420 }, { x: FX - 900, y: FY + 900 }, [10.30, 76.36], [10.24, 76.24], [10.21, 76.13]]],
  ["Periyar", "പെരിയാർ", 90, 230, [[9.86, 77.02], [10.02, 76.86], [10.17, 76.62], [10.19, 76.45], [10.145, 76.33], [10.16, 76.22], [10.15, 76.14]]],
  ["Muvattupuzha", "മൂവാറ്റുപുഴയാർ", 70, 140, [[9.93, 76.80], [9.90, 76.64], [9.82, 76.52], { x: 68900, y: V - 5200 }]],
  ["Meenachil", "മീനച്ചിലാർ", 60, 130, [[9.72, 76.84], [9.68, 76.68], [9.63, 76.50], { x: 69300, y: V + 2600 }]],
  ["Pamba", "പമ്പ", 80, 190, [[9.40, 76.98], [9.36, 76.80], [9.33, 76.66], [9.36, 76.48], { x: 69000, y: V + 7000 }]],
  ["Kallada", "കല്ലടയാർ", 60, 150, [[8.98, 77.02], [9.02, 76.82], [8.99, 76.66], [8.97, 76.50]]],
  ["Neyyar", "നെയ്യാർ", 60, 130, [[8.56, 77.12], [8.44, 77.08], [8.36, 77.05]]],
];
const heap = () => { const a = []; return { n: () => a.length, push(p, v) { a.push([p, v]); let i = a.length - 1; while (i) { const q = (i - 1) >> 1; if (a[q][0] <= a[i][0]) break; [a[q], a[i]] = [a[i], a[q]]; i = q; } }, pop() { const t = a[0], e = a.pop(); if (a.length) { a[0] = e; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++; if (a[i][0] <= a[c][0]) break; [a[c], a[i]] = [a[i], a[c]]; i = c; } } return t[1]; } }; };
const nz = (x, y) => { const s = Math.sin(x * 0.00061 + 1.3) * Math.cos(y * 0.00073) + 0.6 * Math.sin(x * 0.0017 - y * 0.0013); return s; };
const taken = new Uint8Array(nx * ny);
function way(p, q, hw) {
  const id = ([x, y]) => Math.min(ny - 1, Math.max(0, Math.floor(y / G))) * nx + Math.min(nx - 1, Math.max(0, Math.floor(x / G))), s = id(p), t = id(q), tx = t % nx, ty = (t / nx) | 0, g = new Map([[s, 0]]), from = new Map(), h = heap(); h.push(0, s); const done = new Set();
  while (h.n()) { const c = h.pop(); if (c === t) break; if (done.has(c)) continue; done.add(c); const cx = c % nx, cy = (c / nx) | 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const x = cx + a, y = cy + b; if (x < 0 || y < 0 || x >= nx || y >= ny) continue; const k = y * nx + x, need = hw + 130; let w = 1; if (hard[k] < need) w += 60 + (need - hard[k]) * 0.5; else if (hard[k] < need + 260) w += 1.5; if (road[k]) w += 24; if (soft[k]) w += 7; if (taken[k]) w += 80; w += 1.6 * (1 + nz(x * G, y * G)); const d = g.get(c) + w * (a && b ? 1.414 : 1); if (d < (g.get(k) ?? 1e18)) { g.set(k, d); from.set(k, c); h.push(d + Math.hypot(x - tx, y - ty), k); } } }
  const out = []; let c = t; while (c !== undefined) { out.push([(c % nx + 0.5) * G, (((c / nx) | 0) + 0.5) * G]); if (c === s) break; c = from.get(c); } return out.reverse();
}
const clampSea = ([x, y]) => [Math.min(x, m.eastX(y) - 200), y], rivers = [];
for (const [name, ml, w0, w1, pts] of R) {
  let P = pts.map((p) => (Array.isArray(p) ? clampSea(geo(p[0], p[1])) : [p.x, p.y]));
  const end = P[P.length - 1]; if (Array.isArray(pts[pts.length - 1])) end[0] = m.coastX(end[1]) - 120;
  let all = []; for (let i = 0; i < P.length - 1; i++) { const w = way(P[i], P[i + 1], w0 + (w1 - w0) * i / (P.length - 1)); all.push(...(i ? w.slice(1) : w)); }
  all[0] = P[0]; if (name === "Chalakudy") all = [[FX, FY + 40], [FX, FY + 200], [FX - 10, FY + 330], ...all.filter(([x, y]) => Math.hypot(x - FX, y - FY) > 560)];
  const keep = name === "Chalakudy" ? 3 : 1; for (let k = 0; k < 20; k++) all = all.map((q, i) => (i < keep || i === all.length - 1 ? q : [(all[i - 1][0] + 2 * q[0] + all[i + 1][0]) / 4, (all[i - 1][1] + 2 * q[1] + all[i + 1][1]) / 4]));
  // even steps, integers; stop at the sea or the lake
  const out = [all[0]]; let acc = 0; for (let i = 1; i < all.length; i++) { const d = Math.hypot(all[i][0] - all[i - 1][0], all[i][1] - all[i - 1][1]); acc += d; if (acc >= 230) { out.push(all[i]); acc = 0; } if (i > 20 && SK.inWater(m, all[i][0], all[i][1]) && SK.zoneAt(m, all[i][0], all[i][1]).shape !== "rect") { out.push(all[Math.min(all.length - 1, i + 1)]); break; } }
  const L = out.map(([x, y]) => [Math.round(x), Math.round(y)]); rivers.push({ name, ml, w: [w0, w1], pts: L }); for (const [x, y] of L) each(x - 400, y - 400, x + 400, y + 400, (k) => (taken[k] = 1));
  let bad = 0, ex = ""; for (const [i, [x, y]] of L.entries()) { const k = Math.floor(y / G) * nx + Math.floor(x / G), hw = w0 + (w1 - w0) * i / L.length; if (hard[k] < hw + 20) { bad++; ex = ex || [x, y, Math.round(hard[k])].join(); } } console.log(name.padEnd(16), "points", L.length, "too near", bad, ex, "ends", L[L.length - 1].join(), SK.inWater(m, ...L[L.length - 1]) ? "water" : "DRY");
}
// ---- the Ghats: big hills wherever there is room, tallest in the east; and gentle ones inland
const free = new Float32Array(nx * ny).fill(1e9), obs = []; for (let k = 0; k < nx * ny; k++) if (hard[k] < G * 0.8 || road[k] || soft[k]) obs.push(k); for (const r of rivers) r.pts.forEach(([x, y], i) => obs.push(-1 - i));
// distance to the nearest obstacle, by two sweeps
for (const k of obs) if (k >= 0) free[k] = 0; for (const r of rivers) r.pts.forEach(([x, y], i) => { const hw = r.w[0] + (r.w[1] - r.w[0]) * i / r.pts.length + 60; each(x - hw, y - hw, x + hw, y + hw, (k) => (free[k] = 0)); });
{ const z = m.zones.filter((q) => q.type !== "water"); for (const q of z) if (q.shape === "rect") each(q.x, q.y, q.x + q.w, q.y + q.h, (k) => (free[k] = 0)); for (let j = 0; j < ny; j++) { const cx = m.coastX((j + 0.5) * G) + 900; for (let i = 0; i < nx && (i + 0.5) * G < cx; i++) free[j * nx + i] = 0; } each(FX - 1900, FY - 3600, FX + 1900, FY + 1500, (k) => (free[k] = 0)); }
const rl = (k, d, q) => { if (free[k] + d < free[q]) free[q] = free[k] + d; };
for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const q = j * nx + i; if (i) rl(q - 1, G, q); if (j) { rl(q - nx, G, q); if (i) rl(q - nx - 1, G * 1.414, q); if (i < nx - 1) rl(q - nx + 1, G * 1.414, q); } }
for (let j = ny - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) { const q = j * nx + i; if (i < nx - 1) rl(q + 1, G, q); if (j < ny - 1) { rl(q + nx, G, q); if (i) rl(q + nx - 1, G * 1.414, q); if (i < nx - 1) rl(q + nx + 1, G * 1.414, q); } }
let sd = 7; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647), ghats = [];
for (let i = 0; i < 60000 && ghats.length < 620; i++) { const y = rnd() * H, ex = m.eastX(y), cx = m.coastX(y), x = i < 26000 ? ex - rnd() * Math.min(12000, (ex - cx) * 0.6) : cx + 1500 + rnd() * (ex - cx - 1500), k = Math.floor(y / G) * nx + Math.floor(x / G), D = free[k] - 100; if (!(D > 700) || x > ex + 300) continue; const east = Math.max(0, 1 - (ex - x) / 14000), r = Math.min(D, 1500 + 2900 * east), h = r * (0.26 + 0.24 * east * (0.7 + rnd() * 0.6)); if (ghats.some((q) => Math.hypot(q[0] - x, q[1] - y) < (q[2] + r) * 0.44)) continue; ghats.push([Math.round(x), Math.round(y), Math.round(r), Math.round(h)]); }
// the wall of mountains along the border, outside the world
for (let y = -2000; y < H + 2000; y += 2600) { const yy = Math.min(H, Math.max(0, y)); const gx = m.eastX(yy) + 4300 + rnd() * 1500, gy = y + rnd() * 900; let d = 4100; for (const p of m.paths) for (const q of p.pts) d = Math.min(d, Math.hypot(q[0] - gx, q[1] - gy) - 150); for (const l of m.landmarks) d = Math.min(d, Math.hypot(l.x - gx, l.y - gy) - l.r - 100); if (d > 900) ghats.push([Math.round(gx), Math.round(gy), Math.round(d), Math.round(d * (0.45 + rnd() * 0.3))]); }
console.log("mountains", ghats.length, "highest", Math.max(...ghats.map((g) => g[3])));
const src = fs.readFileSync(F, "utf8"), a = "/*BAKED*/", b = "/*END*/", i = src.indexOf(a), j = src.indexOf(b); if (i < 0) throw new Error("markers missing");
fs.writeFileSync(F, src.slice(0, i) + a + "\n  const RIVERS = " + JSON.stringify(rivers) + ";\n  const GHATS = " + JSON.stringify(ghats) + ";\n  " + src.slice(j));
