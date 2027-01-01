/* The trains you really ride: coaches of the Kerala Express with open barred windows, bays of seats
   and people in them, and the three-car trains of the Kochi Metro with sliding doors. World scale:
   32 units = 1 m. Every car faces +x and is its own group, so a train bends with the line. */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { carPaint } from "./surface3d.js";
import { buildTrainCars } from "./vehicles3d.js";
import { crowd, crowdMat } from "./crowd3d.js";
import { attachHuman } from "./human3d.js";

const isTouch = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
const share = (m) => { m.userData.shared = true; return m; };
const lam = new Map(), L = (c, o = {}) => { const k = c + JSON.stringify(o); if (!lam.has(k)) lam.set(k, share(new THREE.MeshLambertMaterial({ color: c, ...o }))); return lam.get(k); };
const glass = share(new THREE.MeshStandardMaterial({ color: "#1a2a30", metalness: 0.5, roughness: 0.05, envMapIntensity: 1.8, transparent: true, opacity: 0.38, depthWrite: false }));
const _c = new THREE.Color();
// boxes and shapes that end up as one mesh with colours per vertex
export function kit() {
  const parts = [];
  const push = (g, c) => { g = g.index ? g.toNonIndexed() : g; if (g.attributes.uv) g.deleteAttribute("uv"); const n = g.attributes.position.count, a = new Float32Array(n * 3); _c.set(c); for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; } g.setAttribute("color", new THREE.BufferAttribute(a, 3)); parts.push(g); return g; };
  return { push, box: (w, h, d, x, y, z, c, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); g.translate(x, y, z); return push(g, c); },
    cyl: (r, h, x, y, z, c, ax = "y", n = 8) => { const g = new THREE.CylinderGeometry(r, r, h, n); if (ax === "x") g.rotateZ(Math.PI / 2); if (ax === "z") g.rotateX(Math.PI / 2); g.translate(x, y, z); return push(g, c); },
    mesh: (keep = true) => { const m = new THREE.Mesh(mergeGeometries(parts, false), crowdMat); m.userData.keep = keep; parts.forEach((g) => g.dispose()); return m; } };
}
// the shell of a car: a side profile [[z, y] …] from the bottom up to the middle of the roof, swept along x
function hull(xs, prof, part, shape, endPart) {
  const ring = [...prof.map(([z, y]) => [z, y]), ...prof.slice(0, -1).reverse().map(([z, y]) => [-z, y])], W = ring.length, pos = [];
  for (const x of xs) for (const [z, y] of ring) { const p = shape ? shape(x, y, z) : [x, y, z]; pos.push(...p); }
  const groups = {}, all = [], add = (k, ...t) => (groups[k] = groups[k] || []).push(...t);
  for (let i = 0; i < xs.length - 1; i++) for (let k = 0; k < W - 1; k++) { const a = i * W + k, b = a + 1, c = a + W, d = c + 1; all.push(a, c, b, b, c, d); const g = part((xs[i] + xs[i + 1]) / 2, (ring[k][1] + ring[k + 1][1]) / 2, ring[k][0] + ring[k + 1][0] > 0 ? 1 : -1); if (g) add(g, a, c, b, b, c, d); }
  // the two ends, in strips across from side to side
  for (const [i, s] of [[0, 1], [xs.length - 1, -1]]) { const o = i * W, base = pos.length / 3; for (let k = 0; k < W; k++) pos.push(pos[(o + k) * 3], pos[(o + k) * 3 + 1], pos[(o + k) * 3 + 2]);
    for (let k = 0; k < prof.length - 1; k++) { const a = base + k, b = a + 1, c = base + W - 1 - k, d = c - 1, y = (prof[k][1] + prof[k + 1][1]) / 2, key = s < 0 && endPart ? endPart(y) : "end"; const t = s > 0 ? [a, b, c, b, d, c] : [a, c, b, b, c, d]; add(key, ...t); all.push(...t); } }
  const P = new THREE.Float32BufferAttribute(pos, 3), g = new THREE.BufferGeometry(); g.setAttribute("position", P); g.setIndex(all); g.computeVertexNormals();
  const out = {}; for (const k in groups) { const q = new THREE.BufferGeometry(); q.setAttribute("position", P); q.setAttribute("normal", g.attributes.normal); q.setIndex(groups[k]); out[k] = q.toNonIndexed(); }
  return out;
}
const skins = (H, M) => Object.keys(H).filter((k) => M[k]).map((k) => { const m = new THREE.Mesh(H[k], M[k]); m.castShadow = !isTouch && M[k] !== glass; m.userData.keep = true; return m; });
const seeded = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);

// ---------------------------------------------------------------- the Kerala Express
const RL = 310, WIN = []; for (let k = 0; k < 10; k++) WIN.push(-112.5 + k * 25);
const inWin = (x) => WIN.some((w) => Math.abs(x - w) < 9), DOOR = 134;
export const RAIL_SEAT = { x: -12.5 - 5, y: 50, z: 28 };       // yours: a window seat facing forward
const railSeats = () => { const out = []; WIN.forEach((x, r) => { for (const z of [-28, -13, 13, 28]) out.push({ x: x + (r % 2 ? 4 : -5), y: 50.5, z, a: r % 2 ? Math.PI : 0, r }); }); return out; };
function railInside() {
  const k = kit(), wall = "#d8dccb", blue = "#2f5f93", steel = "#a9b0b5", dk = "#33383c";
  k.box(300, 2, 78, 0, 35, 0, "#6e6a5f"); k.box(300, 2, 74, 0, 121, 0, "#e6e8de");
  for (const s of [-1, 1]) {
    const z = s * 38.4; k.box(252, 25, 1.4, 0, 48.5, z, wall); k.box(300, 24, 1.4, 0, 109, z, wall); for (let q = 0; q <= 10; q++) k.box(q % 10 ? 7 : 5, 38, 1.4, -125 + q * 25, 79, z, wall);
    for (const x of [-1, 1]) k.box(6, 90, 1.4, x * 145.5, 80, z, "#3a4a5c");
    for (const w of WIN) { for (const y of [67, 72, 77, 82, 87, 92]) k.cyl(0.45, 18, w, y, s * 39.6, dk, "x", 5); k.box(18, 5, 1, w, 95, s * 39.2, "#5b6a55"); k.box(18.6, 1.4, 5, w, 62.4, s * 38, steel); }
    k.box(250, 1.2, 15, 0, 101, s * 31, steel); for (let q = -4; q <= 4; q++) k.box(1, 9, 14, q * 28, 105, s * 31, steel);
    for (let q = 0; q < 7; q++) k.box(15 + q % 3 * 3, 9 + q % 2 * 3, 11, -110 + q * 35, 107, s * 30, ["#7a2f2a", "#2b3440", "#566b3d", "#a06a2c", "#30567a"][(q + (s > 0 ? 2 : 0)) % 5]);
  }
  WIN.forEach((x, r) => { const f = r % 2 ? -1 : 1; for (const s of [-1, 1]) { k.box(14, 3.6, 30, x - f * 1, 48.4, s * 20.8, blue); k.box(3, 24, 30, x - f * 10, 60, s * 20.8, blue, 0, f * 0.1); k.box(3.4, 4, 30, x - f * 11.4, 73, s * 20.8, "#24496f", 0, f * 0.1); for (const q of [-9, 9]) k.box(10, 12, 2, x - f * 3, 41, s * 20.8 + q, steel); } });
  for (const x of [-126, 126]) for (const s of [-1, 1]) k.box(2, 86, 26, x, 78, s * 25.5, "#c9cdbd");
  for (let q = -4; q <= 4; q++) { k.box(16, 1.6, 5, q * 27, 119, 0, "#ffffff"); if (q % 2) { k.cyl(1, 6, q * 27, 116, 13, dk); k.cyl(8, 2.4, q * 27, 112, 13, "#4b5257", "y", 12); k.cyl(1, 6, q * 27, 116, -13, dk); k.cyl(8, 2.4, q * 27, 112, -13, "#4b5257", "y", 12); } }
  return k.mesh();
}
let railSet = null;
function railParts() {
  if (railSet) return railSet;
  const xs = [-155, -152]; for (const x of [-DOOR - 9, -DOOR + 9]) xs.push(x); for (const w of WIN) xs.push(w - 9, w + 9); xs.push(DOOR - 9, DOOR + 9, 152, 155);
  const P = [[37, 25], [40.4, 29], [40.6, 44], [40.6, 58], [40.6, 62], [40.6, 97], [40.6, 101], [40, 110], [37.5, 119], [31, 126], [19, 130.5], [0, 132]];
  const H = hull(xs, P, (x, y) => (Math.abs(Math.abs(x) - DOOR) < 9 && y > 29 && y < 110 ? null : y > 62 && y < 97 && inWin(x) ? null : y > 112 ? "roof" : y > 58 && y < 101 ? "band" : y < 29 ? "dark" : "paint"));
  const body = (paint, band) => skins(H, { paint, band, roof: L("#8b949a"), dark: L("#1c1e20"), end: L("#23272b") });
  const k = kit(), dk = "#1b1d1f"; for (const x of [-98, 98]) { k.box(66, 11, 50, x, 17, 0, dk); for (const q of [-21, 21]) for (const z of [-1, 1]) k.push((() => { const g = new THREE.CylinderGeometry(12, 12, 6, 16); g.rotateX(Math.PI / 2); g.translate(x + q, 12, z * 23); return g; })(), "#565c61"); }
  k.box(70, 13, 58, 0, 18, 0, "#2a2d2f"); k.box(26, 12, 60, -44, 18, 0, "#33383b"); for (const s of [-1, 1]) { k.box(12, 76, 36, s * 157, 74, 0, dk); for (const z of [-1, 1]) { k.box(18, 2, 6, s * DOOR, 27, z * 40, "#8f8f86"); k.box(18, 2, 5, s * DOOR, 19, z * 42, "#8f8f86"); for (const e of [-9.6, 9.6]) k.cyl(0.8, 40, s * DOOR + e, 64, z * 42, "#d9c04a", "y", 6); } } for (let q = -3; q <= 3; q++) k.cyl(6, 5, q * 42, 133, 0, "#7d868c", "y", 10);
  return (railSet = { body, under: k.mesh(), inside: railInside() });
}
const cl = (m) => { const q = new THREE.Mesh(m.geometry, m.material); q.userData.keep = true; q.castShadow = m.castShadow; return q; };
let railPax = null;
function paxFor(kind, v, near) {      // four different loads of passengers, shared by all trains
  const key = kind + v + (near || ""), cache = paxFor.c || (paxFor.c = new Map()); if (cache.has(key)) return cache.get(key);
  const R = seeded(77 + v * 131 + kind.length * 7), all = kind === "rail" ? railSeats() : kind === "metro" ? metroSeats() : cabinSeats(), full = isTouch ? 0.34 : 0.62, list = [];
  all.forEach((s, i) => { const pick = R(), sd = Math.floor(R() * 999); if (pick > (Math.abs(s.z) > 20 ? full + 0.18 : full)) return; if (near && near(s, i)) return; list.push({ pose: "sit", ...s, seed: sd }); });
  const m = crowd(list, near ? { cell: isTouch ? 1.1 : 0.45 } : {}); cache.set(key, m); return m;
}
const paxClone = (m) => { const q = new THREE.Mesh(m.geometry, m.material); q.userData.keep = true; q.userData.pax = true; q.visible = m.visible; if (!m.visible) m.userData.ready.then(() => { q.visible = true; q.userData.full = true; }); else q.userData.full = true; return q; };
export function buildRailTrain(i = 0, still = false) {
  const g = new THREE.Group(), P = railParts(), cars = []; g.userData.keep = true;
  if (!railPax) { railPax = []; const eng = buildTrainCars(0)[0]; const e = new THREE.Group(); e.add(eng); eng.scale.setScalar(1.25); e.updateMatrixWorld(true); railPax.eng = e; }
  const e = railPax.eng.clone(); e.traverse((o) => { o.userData = { ...o.userData, keep: true }; }); if (!still) { e.userData.len = 300; cars.push(e); }
  const blue = carPaint(i % 2 ? "#a3212a" : "#1d3f7d"), band = carPaint(i % 2 ? "#d9d6cb" : "#e6e1cf");
  for (let c = 0; c < 4; c++) { const q = new THREE.Group(); q.add(...P.body(blue, band), cl(P.under), cl(P.inside)); q.userData.inside = q.children[q.children.length - 1]; if (!still) { const px = paxClone(paxFor("rail", (c + i) % 3)); q.add(px); q.userData.px = px; } q.userData.keep = true; q.userData.len = 310; cars.push(q); }
  let at = 0; const total = cars.reduce((a, c) => a + c.userData.len, 0); for (const c of cars) { c.userData.off = total / 2 - at - c.userData.len / 2; at += c.userData.len; g.add(c); }
  g.userData.cars = cars; return g;
}

// where the train goes, written on both sides of every coach, above the windows and below them
const boards = new Map(); let bHigh = null, bLow = null;
export function destBoards(g, dir, st) {
  if (!boards.has(dir)) { const c = document.createElement("canvas"); c.width = 1536; c.height = 96; const x = c.getContext("2d"); x.fillStyle = dir > 0 ? "#f6c81f" : "#f7f4ea"; x.fillRect(0, 0, 1536, 96); x.strokeStyle = "#151515"; x.lineWidth = 8; x.strokeRect(4, 4, 1528, 88); x.fillStyle = "#151515"; x.textBaseline = "middle"; x.font = "800 62px 'Baloo Chettan 2','Noto Sans Malayalam',sans-serif"; x.fillText(st.ml.replace(/ സെൻട്രൽ$/, ""), 40, 54, 640); x.textAlign = "right"; x.font = "800 56px Inter,sans-serif"; x.fillText(st.name.replace(/ (Station|Central)$/, "").replace("TVM", "Thiruvananthapuram").toUpperCase(), 1496, 52, 780); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; boards.set(dir, share(new THREE.MeshLambertMaterial({ map: t, emissive: "#ffffff", emissiveMap: t, emissiveIntensity: 0.25 }))); }
  if (!bHigh) { bHigh = new THREE.PlaneGeometry(200, 12.5); bLow = new THREE.PlaneGeometry(208, 13); } const m = boards.get(dir);
  for (const c of g.userData.cars) { if (!c.userData.inside) continue; if (!c.userData.dest) { c.userData.dest = []; for (const s of [-1, 1]) for (const [geo, y] of [[bHigh, 107.5], [bLow, 50]]) { const q = new THREE.Mesh(geo, m); q.position.set(0, y, s * (y > 60 ? 41.5 : 41.3)); q.rotation.y = s > 0 ? 0 : Math.PI; q.userData.keep = true; c.add(q); c.userData.dest.push(q); } } for (const q of c.userData.dest) q.material = m; }
}

// ---------------------------------------------------------------- the Kochi Metro
const ML = 250, MD = [-82, 0, 82], DW = 21;
export const METRO_SEAT = { x: 41, y: 50, z: 31, a: -Math.PI / 2 };
const metroSeats = () => { const out = []; for (const s of [-1, 1]) for (const x0 of [-41, 41]) for (let q = -1; q <= 1; q++) out.push({ x: x0 + q * 14.5, y: 50.5, z: s * 31.5, a: s > 0 ? -Math.PI / 2 : Math.PI / 2 }); for (const [x, z, a, pose] of [[-84, 6, 1.2, "phone"], [-20, -7, 0.4, "idle"], [4, 8, 2.6, "talk"], [16, 4, -0.6, "idle"], [78, -8, 3.4, "phone"], [96, 9, 0.2, "idle"], [-100, -6, 2, "idle"]]) out.push({ x, y: 36, z: z * 1.6, a, pose, up: 1 }); return out; };
function metroInside() {
  const k = kit(), st = "#c4cacd", wh = "#eceff0", teal = "#17a398";
  k.box(ML - 24, 2, 80, 0, 35, 0, "#7d8589"); k.box(ML - 24, 2, 66, 0, 128, 0, wh); for (const s of [-1, 1]) {
    k.box(ML - 24, 14, 2, 0, 121, s * 37, wh, 0); for (const x of [-41, 41]) { k.box(40, 28, 1.4, x, 48, s * 39.6, wh); k.box(40, 9, 1.4, x, 111, s * 39.6, wh); for (const e of [-1, 1]) k.box(1.6, 78, 12, x + e * 20, 75, s * 33.5, "#dfe4e5"); k.box(39, 3, 13, x, 49, s * 32, teal); k.box(39, 24, 2.4, x, 64, s * 38, teal); k.box(39, 12, 10, x, 42, s * 34, st); k.cyl(0.9, 39, x, 104, s * 27, st, "x"); for (let q = -2; q <= 2; q++) { k.box(1, 9, 1, x + q * 8, 99, s * 27, "#33383b"); k.push((() => { const g = new THREE.TorusGeometry(3, 0.7, 5, 10); g.translate(x + q * 8, 92, s * 27); return g; })(), "#2b8f86"); } }
    for (const x of [-110, 110]) k.box(12, 78, 1.4, x, 73, s * 38, wh); k.box(ML - 10, 1.4, 6, 0, 126.4, s * 16, "#ffffff"); }
  for (const e of [-1, 1]) { for (const z of [-1, 1]) k.box(1.6, 92, 25, e * 117, 82, z * 27, wh); k.box(1.6, 20, 30, e * 117, 118, 0, wh); k.box(1.2, 72, 29, e * 118, 72, 0, "#54666b"); k.box(1.4, 40, 18, e * 117.3, 84, 0, "#22343a"); }
  for (const x of MD) for (const z of [0]) k.cyl(1, 92, x, 81, z, st); return k.mesh();
}
let metroSet = null;
function metroParts() {
  if (metroSet) return metroSet;
  const P = [[36, 24], [41, 29], [42, 36], [42, 62], [42, 104], [42, 112], [41, 121], [36, 130], [24, 135], [0, 136.5]], M = { paint: carPaint("#12a096"), white: carPaint("#eef2f1"), band: carPaint("#12171a"), roof: L("#c3cbce"), dark: L("#1c1e20"), glass, end: L("#20262a"), lime: carPaint("#b8cf2f") };
  const xsOf = (cab) => { const xs = [-125, -124]; for (const d of MD) xs.push(d - DW, d + DW); xs.push(-58, -24, 24, 58, 124, 125); if (cab) xs.push(108, 116, 121); return [...new Set(xs)].sort((a, b) => a - b); };
  const part = (cab) => (x, y) => { if (cab && x > 104) return y > 64 && y < 112 ? "cabglass" : y > 121 ? "roof" : y < 29 ? "dark" : y < 62 ? "paint" : "white"; if (MD.some((d) => Math.abs(x - d) < DW) && y > 36 && y < 112) return null; return y > 121 ? "roof" : y < 29 ? "dark" : y > 62 && y < 104 ? (Math.abs(Math.abs(x) - 41) < 18 ? "glass" : "band") : y > 104 ? "white" : y > 50 ? "white" : "paint"; };
  const nose = (x, y, z) => { const t = Math.max(0, (x - 104) / 21), e = t * t; return [x + (t > 0 ? (y < 62 ? 14 : 14 - (y - 62) * 0.24) * e : 0), y, z * (1 - 0.2 * e)]; };
  const cg = share(new THREE.MeshStandardMaterial({ color: "#0b1114", metalness: 0.7, roughness: 0.05, envMapIntensity: 2.4 }));
  const mk = (cab) => { const xs = xsOf(cab), H = hull(xs, P, part(cab), cab ? nose  : null, cab ? (y) => (y < 29 ? "dark" : y < 62 ? "paint" : y < 112 ? "cabglass" : "white") : null); return () => skins(H, { ...M, cabglass: cg, end: cab ? L("#0f1518") : M.end }); };
  const k = kit(); for (const x of [-84, 84]) { k.box(56, 10, 48, x, 17, 0, "#1b1d1f"); for (const q of [-18, 18]) for (const z of [-1, 1]) k.cyl(11, 6, x + q, 11, z * 23, "#565c61", "z", 14); } k.box(90, 12, 60, 0, 18, 0, "#33393c"); for (const x of [-40, 40]) k.box(56, 7, 48, x, 138, 0, "#aeb7bb");
  // door leaves with a window, slid by the clock
  const dl = (s) => { const q = kit(); for (const d of MD) { q.box(DW - 0.5, 26, 1.6, d + s * DW / 2, 49, 0, "#12a096"); q.box(DW - 0.5, 9, 1.6, d + s * DW / 2, 107.5, 0, "#eef2f1"); q.box(4, 42, 1.6, d + s * (DW - 2.4), 83, 0, "#eef2f1"); q.box(4, 42, 1.6, d + s * 2.4, 83, 0, "#eef2f1"); q.box(1.2, 76, 2, d + s * 0.7, 74, 0, "#20262a"); } return q.mesh(); };
  return (metroSet = { mid: mk(false), cab: mk(true), under: k.mesh(), inside: metroInside(), dl: [dl(-1), dl(1)] });
}
export function buildMetroTrain(i = 0) {
  const P = metroParts(), g = new THREE.Group(), cars = []; g.userData.keep = true;
  for (let c = 0; c < 3; c++) {
    const q = new THREE.Group(), sh = new THREE.Group(); sh.add(...(c === 1 ? P.mid() : P.cab())); if (c === 2) sh.rotation.y = Math.PI; q.add(sh, cl(P.under), cl(P.inside)); q.userData.inside = q.children[2];
    q.userData.doors = [1, -1].map((s) => P.dl.map((d) => { const m = cl(d); m.position.z = s * 42.6; q.add(m); return m; })); const px = paxClone(paxFor("metro", (c + i) % 3)); q.add(px); q.userData.px = px; q.userData.keep = sh.userData.keep = true; q.userData.len = ML; q.userData.off = (1 - c) * ML; if (c === 0 || c === 2) { const lamp = new THREE.Mesh(new THREE.BoxGeometry(2, 4, 44), L("#ffffff", { emissive: c ? "#d01f1f" : "#ffffff", emissiveIntensity: 0.9 })); lamp.position.set(c ? -139 : 139, 50, 0); lamp.userData.keep = true; q.add(lamp); }
    cars.push(q); g.add(q);
  }
  g.userData.cars = cars; g.userData.metro = true; return g;
}
export function metroDoors(g, open, side) { for (const q of g.userData.cars) q.userData.doors.forEach((d, i) => { const o = i === (side > 0 ? 0 : 1) ? open * (DW - 2) : 0; d[0].position.x = -o; d[1].position.x = o; }); }

// ---------------------------------------------------------------- inside the aeroplane
export const CABIN_SEAT = { x: 4, y: 47, z: 42 };
const cabinSeats = () => { const o = []; for (let r = -7; r <= 7; r++) for (const z of [-42, -28, -14, 14, 28, 42]) o.push({ x: r * 27 - 2, y: 47.5, z, a: 0, r }); return o; };
export function buildCabin() {
  const g = new THREE.Group(), k = kit(), wall = "#e9ebec", wx = []; for (let r = -7; r <= 7; r++) wx.push(r * 27 + 8);
  k.box(430, 2, 112, 0, 33, 0, "#3d4a5c"); k.box(430, 2, 60, 0, 106, 0, "#f6f7f7"); k.box(2, 76, 110, 214, 70, 0, "#dfe3e5"); k.box(2, 76, 110, -214, 70, 0, "#dfe3e5"); k.box(3, 62, 26, 212, 64, 0, "#c4cbd0");
  for (const s of [-1, 1]) { k.box(430, 22, 2, 0, 44, s * 56, wall); k.box(430, 24, 2, 0, 88, s * 55, wall); wx.forEach((x) => k.box(16, 22, 2, x + 13.5, 65.5, s * 56, wall)); k.box(16, 22, 2, wx[0] - 13.5, 65.5, s * 56, wall); wx.forEach((x) => { const f = new THREE.TorusGeometry(6.6, 1.1, 5, 16); f.scale(0.86, 1.6, 1); f.translate(x, 65.5, s * 55.4); k.push(f, "#ffffff"); });
    k.box(430, 14, 26, 0, 97, s * 43, "#f3f4f5"); k.box(430, 2, 30, 0, 89.6, s * 41, "#d9dde0"); for (let q = -7; q <= 7; q++) k.box(0.8, 13, 27, q * 27 + 13, 97, s * 43, "#c7cdd1"); k.box(430, 1, 4, 0, 105, s * 26, "#ffffff"); }
  for (let r = -7; r <= 7; r++) for (const z of [-42, -28, -14, 14, 28, 42]) { const x = r * 27 - 2; k.box(14, 4, 12.6, x, 45, z, "#1d3c6b"); k.box(3.4, 21, 12.6, x - 9, 57, z, "#1d3c6b", 0, 0.12); k.box(3.8, 5, 9, x - 10.6, 69.5, z, "#24508f", 0, 0.12); k.box(3.6, 3, 9.5, x - 10.9, 70.6, z, "#e9e3cf", 0, 0.12); k.box(12, 9, 1.2, x - 1, 51, z + 6.8, "#59636b"); }
  g.add(k.mesh()); g.add(paxFor("cabin", 1, (s) => s.z === 42 && (s.r === 0))); g.traverse((o) => { o.userData.keep = true; }); return g;
}
// the coach you sit in: its shell stays, your seat is free, and the people round you are real ones
const loads = {};
export function rideLoad(kind) {
  if (loads[kind]) return loads[kind];
  const rail = kind === "rail", me = rail ? RAIL_SEAT : METRO_SEAT, all = rail ? railSeats() : metroSeats(), g = new THREE.Group(), near = (s) => rail ? Math.abs(s.x) < 19 : Math.abs(s.x - me.x) < 22 || (s.up && Math.abs(s.x) < 30);
  g.add(paxFor(kind, 2, near)); let n = 0; const WHO = [["f_saree", "#8f1f3a"], ["m_mundu", "#e8e2d2", "#efeade"], ["m_shirt", "#2f5d8a", "#2c3340"], ["f_churidar", "#1f7f86"], ["m_polo", "#b03a3a", "#3b3f46"], ["f_kurti", "#d59a35"]];
  for (const s of all) { if (!near(s) || Math.hypot(s.x - me.x, s.z - me.z) < 9 || n >= (isTouch ? 4 : 7) || (rail && s.x < 0 && s.z > 0 && s.z < 20)) continue; const w = WHO[n++ % (isTouch ? 3 : WHO.length)], p = new THREE.Group(); p.scale.setScalar(0.62); p.position.set(s.x, s.up ? 36 : s.y - 21.4, s.z); p.rotation.y = -s.a; if (!s.up) p.userData.pose = { seat: true, wheel: null }; attachHuman(p, { model: w[0], top: w[1], bottom: w[2], seed: n * 5 }, { seat: true }); g.add(p); (g.userData.people = g.userData.people || []).push(p); }
  g.traverse((o) => { o.userData.keep = true; }); return (loads[kind] = g);
}
