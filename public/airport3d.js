/* Kerala's airports at full size: runway with its painted numbers and lights, taxiways, apron with
   jet bridges, a glass terminal you walk through (check-in, flight boards, seats), control tower,
   hangar, car park and ground vehicles. Airliners land, taxi, dock, push back and take off by the
   shared timetable (SK.flightPose), so everybody sees the same plane at the same moment. */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { loft, trim } from "./carbody3d.js";
import { surface, carPaint } from "./surface3d.js";
import { compactModel } from "./person3d.js";
const SK = window.SK, isTouch = matchMedia("(pointer: coarse)").matches;
const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
const M = (g, m) => new THREE.Mesh(g, m), box = (w, h, d, m) => M(new THREE.BoxGeometry(w, h, d), m);
const sh = (m) => { m.userData.shared = true; return m; };
const lam = (c, o) => sh(new THREE.MeshLambertMaterial({ color: c, ...(o || {}) }));
const std = (c, metalness, roughness, o) => sh(new THREE.MeshStandardMaterial({ color: c, metalness, roughness, ...(o || {}) }));
let K = null;
function kit() {
  if (K) return K;
  K = {
    white: lam("#eceeee"), steel: std("#aeb6bd", 0.85, 0.35), dark: lam("#1b1d20"), rubber: lam("#17181a"), grey: lam("#8d949a"), yellow: lam("#e3ac12"), red: lam("#b3201f"),
    glass: std("#16303f", 0.75, 0.05, { envMapIntensity: 2.2, transparent: true, opacity: 0.55, side: THREE.DoubleSide }), tint: std("#0b1a24", 0.8, 0.05, { envMapIntensity: 2.4 }),
    conc: surface(lam("#b9b7b0"), "concrete", { size: 260 }), tar: surface(lam("#4b4d50"), "asphalt", { size: 200 }), tar2: surface(lam("#66686a"), "asphalt", { size: 200 }),
    wall: surface(lam("#e6e2d8"), "plaster", { size: 200 }), tile: std("#cfcabd", 0.05, 0.16, { envMapIntensity: 0.9 }), roof: std("#dfe4e8", 0.55, 0.38, { side: THREE.DoubleSide }), wood: surface(lam("#8a5a34"), "wood", { size: 120 }),
    paint: sh(new THREE.MeshLambertMaterial({ color: "#f1f1ec", polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })), ypaint: sh(new THREE.MeshLambertMaterial({ color: "#e6b013", polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })),
    green: sh(new THREE.MeshBasicMaterial({ color: "#3cff8a" })), blue: sh(new THREE.MeshBasicMaterial({ color: "#5b8bff" })), warm: sh(new THREE.MeshBasicMaterial({ color: "#fff1c2" })), redL: sh(new THREE.MeshBasicMaterial({ color: "#ff3b30" })),
  };
  return K;
}
function canvas(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const flat = (w, d, m, x, y, z) => { const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); g.translate(x, y, z); return M(g, m); };

// ------------------------------------------------------------------------------ the airliner
// 900 long, 820 across; nose to +x, wheels at y = 0
const LIV = [
  { name: "KERALAM AIR", ml: "കേരളം എയർ", body: "#f3f4f4", tail: "#0f6b4a", belt: "#e0a526" },
  { name: "MALABAR WINGS", ml: "മലബാർ വിങ്സ്", body: "#f4f3ef", tail: "#a3182c", belt: "#1f2f55" },
  { name: "VANCHINAD JET", ml: "വഞ്ചിനാട് ജെറ്റ്", body: "#eef3f6", tail: "#143d7a", belt: "#e8742a" },
];
function foil(root, tip, span, sweep, rise, thR, thT, xo = 0) {
  // a tapered wing along +z from an aerofoil outline
  const N = 12, P = [], I = [], prof = []; for (let i = 0; i <= N; i++) { const t = i / N; prof.push([t, 0.6 * (0.2969 * Math.sqrt(t) - 0.126 * t - 0.3516 * t * t + 0.2843 * t ** 3 - 0.1015 * t ** 4) * 5]); }
  const ring = [...prof.map(([t, y]) => [t, y]), ...prof.slice(1, -1).reverse().map(([t, y]) => [t, -y * 0.55])], S = 7;
  for (let s = 0; s <= S; s++) { const u = s / S, c = root + (tip - root) * u, th = thR + (thT - thR) * u; for (const [t, y] of ring) P.push(xo - u * sweep + c * (0.5 - t), rise * u * u + y * c * th, span * u); }
  const R = ring.length; for (let s = 0; s < S; s++) for (let k = 0; k < R; k++) { const a = s * R + k, b = s * R + (k + 1) % R, c = a + R, d = b + R; I.push(a, b, c, b, d, c); }
  const o = S * R; for (let k = 1; k < R - 1; k++) I.push(o, o + k + 1, o + k);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const mirrorZ = (g) => { const q = g.clone(); q.scale(1, 1, -1); const ix = q.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } q.computeVertexNormals(); return q; };
let planeGeo = null;
function airlinerParts() {
  if (planeGeo) return planeGeo;
  const Y = 112, R = 60, lo = isTouch ? 0.6 : 1;
  const wins = []; for (let x = -270; x <= 300; x += 15) wins.push(x, x + 6.4);
  const body = loft([[-452, Y + 26, Y + 40, 5, 2], [-400, Y + 6, Y + 54, 20, 2], [-300, Y - 32, Y + 60, 42, 2], [-210, Y - 56, Y + 60, 58, 2], [-120, Y - 60, Y + 60, 60, 2], [330, Y - 60, Y + 60, 60, 2], [385, Y - 57, Y + 52, 53, 2], [420, Y - 50, Y + 32, 41, 2], [440, Y - 38, Y + 8, 26, 2], [450, Y - 24, Y - 10, 8, 2]], { n: isTouch ? 34 : 60, m: isTouch ? 26 : 40, part: (x, a, y) => y < Y - 33 ? "belly" : x < -300 && y > Y - 4 ? "tail" : "paint" });
  const winG = []; for (let k = 0; k < wins.length; k += 2) for (const s of [-1, 1]) { const g = new THREE.PlaneGeometry(6.6, 10); const z = body.side(wins[k] + 3, Y + 16); if (s < 0) g.rotateY(Math.PI); g.rotateX(s < 0 ? 0.27 : -0.27); g.translate(wins[k] + 3, Y + 16, s * (z + 0.5)); winG.push(g); }
  // cockpit panes follow the nose
  const pane = (x0, x1, y0, y1, s) => { const P = [], n = 4; for (let i = 0; i <= n; i++) for (let j = 0; j <= 2; j++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * j / 2 - (x - x0) * 0.32; P.push(x, y, s * (body.side(x, y) + 0.7)); } const I = []; for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j; s > 0 ? I.push(a, a + 3, a + 1, a + 1, a + 3, a + 4) : I.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); g.deleteAttribute("uv"); return g; };
  for (const s of [-1, 1]) for (const [a, b] of [[372, 388], [391, 406], [409, 423]]) { const g = pane(a, b, Y + 24, Y + 42, s); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); winG.push(g); }
  const wing = foil(200, 62, 350, 190, 26, 0.75, 0.55, 20); wing.translate(0, Y - 40, 46); const tailH = foil(100, 44, 135, 70, 14, 0.6, 0.5); tailH.translate(-385, Y + 30, 12);
  const fin = foil(150, 58, 165, 120, 0, 0.6, 0.5); fin.rotateX(-Math.PI / 2); fin.translate(-360, Y + 50, 0);
  const tipG = foil(60, 26, 44, 34, 0, 0.5, 0.4); tipG.rotateX(-1.25); tipG.translate(-170, Y - 14, 395);
  const nac = new THREE.LatheGeometry([[24, -62], [31, -40], [34, 0], [33.5, 30], [30, 46], [27.5, 47], [26, 40], [26, 10]].map(([r, x]) => new THREE.Vector2(r, x)), isTouch ? 18 : 28); nac.rotateZ(-Math.PI / 2);
  const cone = new THREE.ConeGeometry(16, 62, 16); cone.rotateZ(Math.PI / 2); cone.translate(-74, 0, 0);
  const pylon = new THREE.BoxGeometry(80, 22, 7); pylon.translate(-20, 38, 0);
  const shift = (g, x, y, z) => g.clone().translate(x, y, z), EN = [[92, 50, 165], [92, 50, -165]];
  const nop = (l) => mergeGeometries(l.map((g) => { const q = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(q.attributes)) if (k !== "position" && k !== "normal") q.deleteAttribute(k); return q; }), false);
  const doors = []; for (const x of [332, -240]) doors.push(trim(body, [[x, Y - 12], [x, Y + 36]], 0.8, 0.3), trim(body, [[x + 25, Y - 12], [x + 25, Y + 36]], 0.8, 0.3), trim(body, [[x, Y + 36], [x + 25, Y + 36]], 0.8, 0.3), trim(body, [[x, Y - 12], [x + 25, Y - 12]], 0.8, 0.3));
  const belt = trim(body, [[-300, Y - 15], [418, Y - 15]], 7, 0.25);
  const tyre = (r, w) => { const g = new THREE.CylinderGeometry(r, r, w, 18); g.rotateX(Math.PI / 2); return g; }, hub = (r, w) => { const g = new THREE.CylinderGeometry(r * 0.5, r * 0.5, w, 12); g.rotateX(Math.PI / 2); return g; };
  const T = [], S = []; for (const z of [-62, 62]) { for (const d of [-8, 8]) { T.push(shift(tyre(17, 11), -40, 17, z + d)); S.push(shift(hub(17, 12), -40, 17, z + d)); } S.push(shift(new THREE.CylinderGeometry(4.5, 4.5, 62, 8), -40, 46, z)); }
  for (const d of [-6, 6]) { T.push(shift(tyre(12, 7), 345, 12, d)); S.push(shift(hub(12, 8), 345, 12, d)); } S.push(shift(new THREE.CylinderGeometry(3.5, 3.5, 48, 8), 345, 38, 0));
  void R; void lo;
  planeGeo = { paint: nop([body.paint]), belly: nop([body.belly, wing, mirrorZ(wing), tailH, mirrorZ(tailH), ...EN.map(([x, y, z]) => shift(pylon, x, y - 4, z))]), tail: nop([body.tail, fin, tipG, mirrorZ(tipG), ...EN.map((e) => shift(nac, ...e))]), win: nop(winG), steel: nop([...EN.map((e) => shift(cone, ...e))]), line: nop(doors), belt, tyre: nop(T), strut: nop(S), EN, Y };
  return planeGeo;
}
const livMats = new Map(); let fanMat = null;
export function buildAirliner(i = 0) {
  const G = airlinerParts(), L = LIV[i % LIV.length], k = kit(), g = new THREE.Group(); let m = livMats.get(i % LIV.length);
  if (!m) {
    const name = canvas(1024, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = L.tail; c.font = "800 92px Inter, sans-serif"; c.textBaseline = "middle"; c.fillText(L.name, 6, 62); c.font = "700 60px 'Baloo Chettan 2', sans-serif"; });
    const pal = canvas(256, 256, (c, w) => { c.clearRect(0, 0, w, w); c.strokeStyle = L.belt; c.fillStyle = L.belt; c.lineWidth = 12; c.beginPath(); c.moveTo(118, 240); c.quadraticCurveTo(150, 170, 128, 104); c.stroke(); for (let q = 0; q < 7; q++) { const a = -Math.PI * (0.02 + q * 0.16); c.save(); c.translate(128, 104); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(50, -26, 96, 14); c.quadraticCurveTo(46, 0, 0, 0); c.fill(); c.restore(); } });
    m = { body: carPaint(L.body), tail: carPaint(L.tail), belt: carPaint(L.belt), belly: std("#c3c8cc", 0.25, 0.4), name: sh(new THREE.MeshLambertMaterial({ map: name, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })), pal: sh(new THREE.MeshLambertMaterial({ map: pal, transparent: true, side: THREE.DoubleSide, depthWrite: false })) }; livMats.set(i % LIV.length, m);
  }
  const add = (geo, mt, cast) => { const q = M(geo, mt); q.castShadow = !!cast; q.receiveShadow = !!cast; g.add(q); return q; };
  add(G.paint, m.body, 1); add(G.belly, m.belly, 1); add(G.tail, m.tail, 1); add(G.belt, m.belt); add(G.win, k.tint); add(G.steel, k.steel); add(G.line, k.grey);
  const gear = new THREE.Group(); gear.add(M(G.tyre, k.rubber), M(G.strut, k.steel)); g.add(gear);
  if (!fanMat) fanMat = sh(new THREE.MeshLambertMaterial({ map: canvas(256, 256, (c) => { c.fillStyle = "#0c0e10"; c.fillRect(0, 0, 256, 256); c.translate(128, 128); for (let q = 0; q < 22; q++) { c.rotate(Math.PI * 2 / 22); const gr = c.createLinearGradient(0, -8, 0, 12); gr.addColorStop(0, "#8b949b"); gr.addColorStop(1, "#24292d"); c.fillStyle = gr; c.beginPath(); c.moveTo(18, -4); c.quadraticCurveTo(80, -20, 122, -6); c.lineTo(122, 10); c.quadraticCurveTo(70, 2, 18, 6); c.fill(); } c.fillStyle = "#c9ced2"; c.beginPath(); c.arc(0, 0, 22, 0, 7); c.fill(); c.strokeStyle = "#f4f4f4"; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 12, 0, 4); c.stroke(); }) }));
  const fans = G.EN.map(([x, y, z]) => { const f = M(new THREE.CircleGeometry(26.5, 24), fanMat); f.rotation.y = Math.PI / 2; const h = new THREE.Group(); h.add(f); g.add(at(h, x + 22, y, z)); return h; });
  for (const s of [-1, 1]) { const n = M(new THREE.PlaneGeometry(250, 31), m.name); n.position.set(110, G.Y + 38, s * 47.5); n.rotation.order = "YXZ"; if (s < 0) n.rotation.y = Math.PI; n.rotation.x = -0.68; g.add(n); const p = M(new THREE.PlaneGeometry(92, 92), m.pal); p.position.set(-430, G.Y + 126, s * 12); if (s < 0) p.rotation.y = Math.PI; g.add(p); }
  const lights = [[k.redL, -185, G.Y - 14, -412], [k.green, -185, G.Y - 14, 412], [k.warm, -452, G.Y + 33, 0]].map(([mt, x, y, z]) => { const q = M(new THREE.SphereGeometry(3, 8, 6), mt); g.add(at(q, x, y, z)); return q; });
  const beacon = M(new THREE.SphereGeometry(4, 8, 6), k.redL); g.add(at(beacon, 40, G.Y + 62, 0));
  const beam = M(new THREE.SphereGeometry(5, 8, 6), k.warm); g.add(at(beam, 352, 58, 0)); void lights;
  g.rotation.order = "YZX"; g.userData = { gear, fans, beacon, beam, keep: true }; g.traverse((o) => { o.userData.keep = true; }); return g;
}

// ------------------------------------------------------------------------------ ground vehicles
function tug() { const k = kit(), g = new THREE.Group(); const b = loft([[-34, 8, 26, 16, 6], [-30, 7, 28, 19, 7], [22, 7, 28, 19, 7], [34, 9, 22, 17, 5]], { n: 8, m: 20 }); g.add(M(b.paint, carPaint("#e9e6dc")), at(box(18, 20, 32, k.glass), -14, 38, 0), at(box(22, 2.5, 36, k.yellow), -14, 49, 0)); for (const x of [-20, 20]) for (const z of [-17, 17]) { const w = M(new THREE.CylinderGeometry(9, 9, 6, 14), k.rubber); w.rotation.x = Math.PI / 2; g.add(at(w, x, 9, z)); } return g; }
function cart(i) { const k = kit(), g = new THREE.Group(); g.add(at(box(48, 3, 30, k.steel), 0, 13, 0), at(box(50, 2, 32, k.steel), 0, 44, 0)); for (const x of [-23, 23]) for (const z of [-14, 14]) g.add(at(box(1.6, 30, 1.6, k.steel), x, 29, z)); const C = ["#7b2a22", "#23324d", "#2f4a35", "#55433a", "#1b1c1f"]; for (let q = 0; q < 5; q++) g.add(at(box(12 + (q * 3) % 5, 9 + (q * 5) % 7, 12, lamC(C[(q + i) % 5])), -16 + (q % 3) * 15, 19 + (q > 2 ? 11 : 0), q % 2 ? 6 : -6)); for (const x of [-17, 17]) for (const z of [-13, 13]) { const w = M(new THREE.CylinderGeometry(6, 6, 4, 12), k.rubber); w.rotation.x = Math.PI / 2; g.add(at(w, x, 6, z)); } return g; }
const lc = new Map(); const lamC = (c) => { if (!lc.has(c)) lc.set(c, lam(c)); return lc.get(c); };
function tanker() {
  const k = kit(), g = new THREE.Group(), cab = loft([[58, 14, 66, 24, 6], [62, 10, 76, 26, 7], [92, 10, 76, 26, 7], [100, 12, 60, 25, 5]], { n: 10, m: 24, part: (x, a, y) => y > 46 && y < 68 && !(a > 62 && a < 118) ? "glass" : "paint" });
  g.add(M(cab.paint, carPaint("#f0f0ec")), M(cab.glass, k.tint)); const t = M(new THREE.CapsuleGeometry(26, 104, 6, 20), std("#d7dbde", 0.7, 0.28)); t.rotation.z = Math.PI / 2; g.add(at(t, -22, 48, 0), at(box(160, 7, 40, k.dark), 10, 17, 0));
  const word = M(new THREE.PlaneGeometry(76, 15), sh(new THREE.MeshLambertMaterial({ map: canvas(512, 100, (c) => { c.fillStyle = "#c22a1f"; c.fillRect(0, 0, 512, 100); c.fillStyle = "#fff"; c.font = "800 62px Inter, sans-serif"; c.textAlign = "center"; c.fillText("AVIATION FUEL", 256, 72); }) }))); for (const s of [-1, 1]) { const w = word.clone(); w.position.set(-22, 48, s * 26.6); if (s < 0) w.rotation.y = Math.PI; g.add(w); }
  for (const x of [-66, -44, 76]) for (const z of [-22, 22]) { const w = M(new THREE.CylinderGeometry(12, 12, 9, 16), k.rubber); w.rotation.x = Math.PI / 2; g.add(at(w, x, 12, z)); } return g;
}
function cone() { const k = kit(), g = new THREE.Group(); g.add(at(M(new THREE.ConeGeometry(5, 18, 10), lamC("#e2561b")), 0, 10, 0), at(box(13, 1.6, 13, lamC("#e2561b")), 0, 1, 0), at(M(new THREE.CylinderGeometry(2.4, 3.3, 4, 10), k.white), 0, 11, 0)); return g; }

// ------------------------------------------------------------------------------ the airport
/* add(mesh) puts scenery in the world's bake; dyn(mesh) keeps it apart. Returns the live parts. */
export function buildAirport(ap, add, ctx) {
  const k = kit(), H = ap.L / 2, rx = ap.rx, cy = ap.y, sy = ap.sy, put = (m, x, y, z) => add(at(m, x, y, z));
  const rnd = (() => { let s = 77; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  // ---- paving, a step above the grass
  add(flat(400, ap.L, k.tar, rx, 0.9, cy)); for (const s of [-1, 1]) add(flat(26, ap.L, k.tar2, rx + s * 212, 0.7, cy));
  add(flat(150, ap.L - 400, k.tar2, rx + 650, 0.9, cy)); for (const s of [-1, 1]) add(flat(420, 150, k.tar2, rx + 390, 0.95, cy + s * (H - 200)));
  add(flat(1360, sy * 2, k.conc, rx + 1400, 1.0, cy)); add(flat(760, 420, k.conc, rx + 1100, 1.0, cy - sy - 208)); add(flat(500, 420, k.conc, rx + 1800, 1.0, cy + sy + 208));
  add(flat(ap.tw + 20, ap.th, k.tile, ap.tx + ap.tw / 2, 1.6, cy)); add(flat(560, ap.th + 120, k.tar2, ap.tx + ap.tw + 280, 0.9, cy)); add(flat(60, ap.th + 40, k.conc, ap.tx + ap.tw + 34, 2.4, cy));
  // ---- runway paint: edges, dashed centre, piano keys, touchdown blocks, numbers
  const pp = [], yp = [], rect = (list, w, d, x, z, r = 0) => { const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); if (r) g.rotateY(r); g.translate(x, 1.35, z); list.push(g); };
  for (const s of [-1, 1]) rect(pp, 7, ap.L - 40, rx + s * 186, cy);
  for (let z = -H + 420; z < H - 400; z += 150) rect(pp, 8, 84, rx, cy + z);
  for (const e of [-1, 1]) { for (let q = 0; q < 12; q++) rect(pp, 14, 150, rx - 170 + q * 31, cy + e * (H - 110)); for (const s of [-1, 1]) { rect(pp, 46, 190, rx + s * 74, cy + e * (H - 760)); for (const f of [1, 2]) for (let q = 0; q < 4 - f; q++) rect(pp, 11, 110, rx + s * (70 + q * 20), cy + e * (H - 760 - f * 330)); }
    const num = canvas(256, 256, (c) => { c.clearRect(0, 0, 256, 256); c.fillStyle = "#f1f1ec"; c.font = "800 200px Inter, sans-serif"; c.textAlign = "center"; c.fillText(e < 0 ? "18" : "36", 128, 200); }); const n = flat(150, 150, new THREE.MeshLambertMaterial({ map: num, transparent: true, polygonOffset: true, polygonOffsetFactor: -3 }), 0, 0, 0); n.rotation.y = e < 0 ? Math.PI : 0; n.userData.keep = true; ctx.dyn(at(n, rx, 1.45, cy + e * (H - 290))); }
  // tyre rubber where the planes touch down
  { const t = canvas(64, 256, (c) => { for (let q = 0; q < 90; q++) { c.fillStyle = `rgba(8,8,9,${0.05 + rnd() * 0.12})`; c.fillRect(10 + rnd() * 44, rnd() * 160, 1 + rnd() * 5, 60 + rnd() * 90); } }); const n = flat(200, 1500, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), 0, 0, 0); ctx.dyn(at(n, rx, 1.4, cy - H + 1150)); }
  // taxi lines
  rect(yp, 5, ap.L - 800, rx + 650, cy); for (const e of [-1, 1]) { rect(yp, 250, 5, rx + 325, cy + e * (H - 200)); for (let q = 0; q < 14; q++) for (const s of [-1, 1]) for (const [c0, e0, r0] of [[650 - 200, H - 400, 0], [200, H - 400, Math.PI / 2]]) { if (s < 0) continue; const a = r0 + (q + 0.5) / 14 * Math.PI / 2; rect(yp, 5, 24, rx + c0 + Math.cos(a) * 200, cy + e * (e0 + Math.sin(a) * 200), e * -a); } }
  for (const s of ap.stands) { rect(yp, 1000, 5, rx + 1350, cy + s); rect(yp, 5, 90, rx + 1885, cy + s); for (const q of [-1, 1]) rect(pp, 820, 4, rx + 1500, cy + s + q * 455); }
  rect(yp, 1300, 5, rx + 1400, cy - sy + 40); rect(yp, 1300, 5, rx + 1400, cy + sy - 40);
  const mg = (l, m) => { if (!l.length) return; const q = M(mergeGeometries(l, false), m); q.receiveShadow = true; q.userData.keep = true; l.forEach((g) => g.dispose()); ctx.dyn(q); }; mg(pp, k.paint); mg(yp, k.ypaint);
  // ---- lights along the runway (warm), taxiway (blue), approach
  { const pts = []; for (let z = -H + 30; z <= H - 30; z += 200) for (const s of [-1, 1]) pts.push([k.warm, rx + s * 200, 4, cy + z]); for (let z = -H + 260; z < H - 200; z += 220) for (const s of [-1, 1]) pts.push([k.blue, rx + 650 + s * 82, 4, cy + z]); for (let q = 0; q < 12; q++) for (const s of [-1, 1]) pts.push([k.green, rx - 176 + q * 32, 4, cy + s * (H - 12)]);
    for (const mt of [k.warm, k.blue, k.green]) { const L = pts.filter((q) => q[0] === mt); const im = new THREE.InstancedMesh(new THREE.SphereGeometry(4.2, 6, 5), mt, L.length), o = new THREE.Matrix4(); L.forEach((q, i) => im.setMatrixAt(i, o.makeTranslation(q[1], q[2], q[3]))); im.computeBoundingSphere(); im.userData.keep = true; ctx.dyn(im); } }
  const live = { ap, planes: [], bridges: [], carts: [], g: null };
  if (!ap.navy) {
    for (const i of [0, 1]) { const p = buildAirliner((ap.code.charCodeAt(1) + i) % 3); p.visible = false; ctx.dyn(p); live.planes.push(p); }
    const rest = buildAirliner((ap.code.charCodeAt(1) + 2) % 3); at(rest, rx + 1540, 1, cy + ap.stands[1]); ctx.dyn(rest); live.rest = rest;
  }
  // ---- terminal: glass wall to the planes, a wing-shaped roof on steel trees, open to the road
  const { tx, ty, tw, th } = ap, cx = tx + tw / 2, HH = 250;
  { const P = [], nX = 14; const roofY = (u) => HH + 46 * Math.sin(u * Math.PI * 0.95) + u * 26; // u 0 airside .. 1 road
    const sheet = new THREE.PlaneGeometry(tw + 230, th + 150, nX, 1); sheet.rotateX(-Math.PI / 2); const p = sheet.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, roofY((p.getX(i) + (tw + 230) / 2) / (tw + 230))); sheet.computeVertexNormals(); void P;
    const top = M(sheet, k.roof); top.castShadow = true; put(top, cx + 45, 0, cy); const under = M(sheet.clone(), k.wood); under.geometry.index.array.reverse(); under.geometry.computeVertexNormals(); put(under, cx + 45, -5, cy);
    for (const s of [-1, 1]) put(box(tw + 230, 14, 6, k.steel), cx + 45, HH + 30, cy + s * (th / 2 + 72));
    for (let z = -th / 2 + 16; z <= th / 2; z += (th - 48) / 6) { const c = M(new THREE.CylinderGeometry(7, 9, HH - 40, 14), k.white); put(c, tx + tw - 8, (HH - 40) / 2, cy + z + 8); for (const [dx, dz] of [[-70, -50], [-70, 50], [90, -50], [90, 50]]) { const L = Math.hypot(dx, dz, 90), b = M(new THREE.CylinderGeometry(3.5, 4.5, L, 8), k.white); b.position.set(tx + tw - 8 + dx / 2, HH - 40 + 45, cy + z + 8 + dz / 2); b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, 90, dz).normalize()); add(b); } }
    const gl = M(new THREE.PlaneGeometry(th, HH - 10), k.glass); gl.rotation.y = -Math.PI / 2; gl.userData.keep = true; ctx.dyn(at(gl, tx + 8, HH / 2, cy)); for (const s of [-1, 1]) { const e = M(new THREE.PlaneGeometry(tw, HH), k.glass); e.userData.keep = true; ctx.dyn(at(e, cx, HH / 2, cy + s * (th / 2 - 8))); put(box(tw, 34, 10, k.wall), cx, 17, cy + s * (th / 2 - 8)); }
    for (let z = -th / 2; z <= th / 2 + 1; z += th / 24) put(box(6, HH - 6, 5, k.steel), tx + 8, HH / 2, cy + z); for (const y of [30, 110, 190, HH - 6]) put(box(5, 4, th, k.steel), tx + 8, y, cy); put(box(12, 30, th, k.wall), tx + 8, 15, cy);
    // the name in big letters over the road side
    const nm = canvas(2048, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = "#ffffff"; c.textAlign = "center"; c.font = "800 104px Inter, sans-serif"; c.fillText(ap.name.toUpperCase(), w / 2, 112, 1980); c.font = "700 92px 'Baloo Chettan 2', sans-serif"; c.fillText(ap.ml, w / 2, 226, 1900); });
    const nmM = new THREE.MeshBasicMaterial({ map: nm, transparent: true, side: THREE.FrontSide, toneMapped: false }); const W = Math.min(th * 0.62, 1100); for (const s of [1, -1]) { const b = box(12, W / 8 + 14, W + 40, k.tint); put(b, s > 0 ? tx + tw + 150 : tx - 60, HH + 118, cy); const n = M(new THREE.PlaneGeometry(W, W / 8), nmM); n.rotation.y = s * Math.PI / 2; n.userData.keep = true; ctx.dyn(at(n, (s > 0 ? tx + tw + 150 : tx - 60) + s * 6.8, HH + 118, cy)); for (const z of [-0.4, 0.4]) put(box(6, 90, 6, k.steel), s > 0 ? tx + tw + 150 : tx - 60, HH + 34, cy + z * W); }
  }
  // ---- inside: check-in, ticket desk, boards, seats
  for (const s of [-1, 1]) { put(box(38, 40, 300, k.white), tx + 173, 21, cy + s * 330); put(box(44, 4, 304, k.wood), tx + 173, 43, cy + s * 330); for (let q = -2; q <= 2; q++) { put(box(3, 16, 24, k.tint), tx + 176, 54, cy + s * 330 + q * 58); } put(box(8, 46, 300, k.tint), tx + 108, 130, cy + s * 330); { const t = canvas(1024, 150, (c) => { c.fillStyle = "#0e3b4f"; c.fillRect(0, 0, 1024, 150); c.fillStyle = "#f2c230"; c.fillRect(0, 138, 1024, 12); c.fillStyle = "#fff"; c.font = "800 66px Inter, sans-serif"; c.fillText(s < 0 ? "CHECK-IN  1 – 5" : "CHECK-IN  6 – 10", 36, 94); c.font = "700 60px 'Baloo Chettan 2', sans-serif"; c.textAlign = "right"; c.fillText("ചെക്ക്-ഇൻ", 990, 92); }); const b = M(new THREE.PlaneGeometry(296, 43), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); b.rotation.y = Math.PI / 2; b.userData.keep = true; ctx.dyn(at(b, tx + 112.6, 130, cy + s * 330)); } for (let q = 0; q < 6; q++) put(box(30, 3, 280, k.dark), tx + 122, 12, cy + s * 330); }
  // security: belts across the hall, scanner arches and x-ray machines in front of the gates
  for (let z = -th / 2 + 40; z <= th / 2 - 40; z += 80) { put(box(4, 34, 4, k.steel), tx + 140, 17, cy + z); if (Math.abs(((z + th / 2) / 80 | 0) % 4 - 2) > 0) put(box(1.4, 5, 78, k.tint), tx + 140, 30, cy + z + 40); }
  for (let z = -th / 2 + 240; z <= th / 2 - 120; z += 320) { for (const e of [-17, 17]) put(box(22, 78, 5, k.white), tx + 140, 39, cy + z + e); put(box(22, 9, 39, k.tint), tx + 140, 80, cy + z); put(box(96, 26, 26, k.grey), tx + 140, 15, cy + z + 52); put(box(40, 48, 32, k.white), tx + 140, 26, cy + z + 52); }
  put(box(30, 42, 130, k.wood), tx + 190, 22, cy); put(box(34, 4, 136, k.white), tx + 190, 45, cy);
  const SEAT = lamC("#22303c"); const row = (x, z) => { put(box(3, 3, 150, k.steel), x, 12, z); for (let q = 0; q < 7; q++) { put(box(16, 3, 17, SEAT), x + 1, 15, z - 63 + q * 21); put(box(3, 19, 17, SEAT), x - 7, 25, z - 63 + q * 21); } for (const q of [-60, 60]) put(box(15, 12, 3, k.steel), x, 6, z + q); };
  for (const z of [-0.36, -0.22, 0.22, 0.36]) for (const x of [64, 330]) row(tx + x, cy + z * th + (z > 0 ? 60 : -60));
  for (const z of [-0.45, 0.45, -0.1, 0.1]) { const pot = M(new THREE.CylinderGeometry(14, 10, 24, 14), k.white); put(pot, tx + 392, 13, cy + z * th); if (ctx.palm) { const p = ctx.palm(); p.scale.setScalar(0.34); put(p, tx + 392, 18, cy + z * th); } }
  live.board = document.createElement("canvas"); live.board.width = 1024; live.board.height = 512; live.bt = new THREE.CanvasTexture(live.board); live.bt.colorSpace = THREE.SRGBColorSpace;
  const bm = new THREE.MeshBasicMaterial({ map: live.bt, toneMapped: false }); for (const s of [-1, 1]) { put(box(8, 108, 212, k.dark), tx + 262, 165, cy + s * 180); const b = M(new THREE.PlaneGeometry(204, 100), bm); b.rotation.y = Math.PI / 2; b.userData.keep = true; ctx.dyn(at(b, tx + 266.6, 165, cy + s * 180)); put(box(3, 50, 3, k.steel), tx + 262, 240, cy + s * 180); }
  // ---- jet bridges
  for (const [i, s] of ap.stands.entries()) {
    const z = cy + s - 170; put(box(56, 60, 56, k.white), tx - 40, 118, z); for (const d of [-18, 18]) put(M(new THREE.CylinderGeometry(6, 6, 90, 10), k.steel), tx - 40, 45, z + d); put(box(60, 64, 46, k.white), tx + 10, 118, z);
    const a = new THREE.Group(); a.position.set(tx - 40, 88, z); const tun = new THREE.Group(); a.add(tun);
    const seg = (L, w, h) => { const g = new THREE.Group(); g.add(at(box(L, 5, w, k.white), 0, h / 2, 0), at(box(L, 6, w, k.grey), 0, -h / 2, 0)); for (const q of [-1, 1]) { g.add(at(box(L, h - 10, 1.5, k.glass), 0, 0, q * (w / 2 - 1)), at(box(L, 12, 3, k.white), 0, -h / 2 + 9, q * w / 2)); for (let e = 0; e <= 4; e++) g.add(at(box(3, h, 3, k.white), -L / 2 + e * L / 4, 0, q * w / 2)); } return g; };
    const A = seg(230, 46, 58), B = seg(210, 38, 50); A.position.set(-115, 30, 0); tun.add(A, B); const cab = box(44, 60, 60, k.white), hood = box(8, 66, 50, k.dark); B.add(at(cab, -116, 2, 8), at(hood, -116, 2, 40)); hood.rotation.y = Math.PI / 2; const leg = new THREE.Group(); leg.add(at(box(10, 64, 10, k.steel), 0, -56, -18), at(box(10, 64, 10, k.steel), 0, -56, 18)); for (const q of [-18, 18]) { const w = M(new THREE.CylinderGeometry(11, 11, 9, 14), k.rubber); w.rotation.x = Math.PI / 2; leg.add(at(w, 0, -79, q)); } B.add(at(leg, -70, 0, 0));
    compactModel(a, () => false); a.traverse((o) => { o.userData.keep = true; if (o.isMesh) o.castShadow = !isTouch; }); ctx.dyn(a); live.bridges.push({ a, B, i, d: i === 1 ? 1 : 0 }); bridge(live.bridges[i], i === 1 ? 1 : 0);
  }
  // ---- control tower
  { const bx = tx + 145, bz = ty - 245, h = 620; const sh2 = M(new THREE.CylinderGeometry(44, 62, h, 24), k.wall); sh2.castShadow = true; put(sh2, bx, h / 2, bz); for (const y of [0.3, 0.55, 0.8]) put(M(new THREE.CylinderGeometry(56 - y * 14, 57 - y * 14, 16, 24), k.tint), bx, h * y, bz); const c1 = M(new THREE.CylinderGeometry(98, 58, 46, 24), k.white); put(c1, bx, h + 22, bz); const cab = M(new THREE.CylinderGeometry(104, 88, 62, 12, 1), k.tint); put(cab, bx, h + 76, bz); for (let q = 0; q < 12; q++) { const a = q / 12 * Math.PI * 2, p = box(4, 66, 4, k.white); p.rotation.y = -a; put(p, bx + Math.cos(a) * 97, h + 76, bz + Math.sin(a) * 97); } put(M(new THREE.CylinderGeometry(112, 112, 10, 24), k.white), bx, h + 112, bz); put(M(new THREE.CylinderGeometry(2, 3, 130, 8), k.red), bx, h + 180, bz); const r = new THREE.Group(); r.add(box(70, 18, 6, k.red)); r.userData.keep = true; r.children[0].userData.keep = true; ctx.dyn(at(r, bx + 40, h + 132, bz)); live.radar = r; put(box(190, 90, 190, k.wall), bx, 45, bz); put(box(194, 26, 194, k.tint), bx, 56, bz); }
  // ---- hangar with a rounded roof
  { const hx = rx + 1800, z0 = cy + ap.sy + 20, D = 370, W = 480; const sheetM = surface(lamC("#7f94a3"), "concrete", { size: 90, k: 0.35 }); const g = new THREE.CylinderGeometry(W / 2 + 4, W / 2 + 4, D, 30, 1, true, -Math.PI / 2, Math.PI); g.rotateX(Math.PI / 2); g.scale(1, 0.55, 1); const m2 = sh(new THREE.MeshLambertMaterial({ color: "#8fa3b0", side: THREE.DoubleSide })); const a = M(g, m2); a.castShadow = true; put(a, hx, 130, z0 + D / 2); for (const s of [-1, 1]) put(box(8, 130, D, sheetM), hx + s * W / 2, 65, z0 + D / 2); const back = new THREE.Shape(); back.moveTo(-W / 2, 0); back.lineTo(W / 2, 0); back.lineTo(W / 2, 130); back.absellipse(0, 130, W / 2, W / 2 * 0.55, 0, Math.PI); const bk = M(new THREE.ShapeGeometry(back, 16), sh(new THREE.MeshLambertMaterial({ color: "#76838c", side: THREE.DoubleSide }))); put(bk, hx, 0, z0 + 4); for (let q = 0; q < 5; q++) { const rib = M(new THREE.TorusGeometry(W / 2 - 4, 4, 5, 24, Math.PI), k.steel); rib.scale.y = 0.55; put(rib, hx, 130, z0 + 20 + q * 82); } }
  // ---- car park, trees, lamps, taxis come from the world; fence round the field
  { const px = tx + tw + 330, g = []; for (let q = -8; q <= 8; q++) for (const s of [0, 1]) { const r = new THREE.PlaneGeometry(110, 3); r.rotateX(-Math.PI / 2); r.translate(px + s * 130 - 10, 1.3, cy + q * 62 * (th / 1200)); g.push(r); } mg(g, k.paint); live.park = []; const COL = ["#d9dde0", "#24486e", "#a81c22", "#23262a", "#e7e3da", "#1f5f56"]; if (ctx.car) for (let q = -7; q <= 7; q += isTouch ? 3 : 2) for (const s of [0, 1]) { if (Math.abs(q) < 2 || rnd() < 0.3) continue; const c = ctx.car(COL[Math.floor(rnd() * 6)]); c.scale.setScalar(1.5 * SK.PEOPLE); c.rotation.y = s ? Math.PI : 0; at(c, px + s * 130 - 10, 1, cy + (q + 0.5) * 62 * (th / 1200)); c.traverse((o) => { o.userData.keep = true; }); ctx.dyn(c); live.park.push(c); } }
  for (let z = -th / 2; z <= th / 2; z += 240) for (const x of [tx + tw + 230, tx + tw + 540]) { put(M(new THREE.CylinderGeometry(3, 4.5, 210, 8), k.steel), x, 105, cy + z); put(box(46, 4, 10, k.white), x - 18, 210, cy + z); }
  { const b = ap.box, F = [], post = [], wire = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), g = new THREE.PlaneGeometry(L, 74); g.rotateY(-Math.atan2(z1 - z0, x1 - x0)); g.translate((x0 + x1) / 2, 40, (z0 + z1) / 2); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * L / 15, u.getY(i) * 5); F.push(g); for (let q = 0; q <= L; q += 170) { const c = new THREE.CylinderGeometry(1.8, 1.8, 84, 5); c.translate(x0 + (x1 - x0) * q / L, 42, z0 + (z1 - z0) * q / L); post.push(c); } }; const X1 = tx + 20; wire(b.x0 + 60, b.y0 + 60, b.x0 + 60, b.y1 - 60); wire(b.x0 + 60, b.y0 + 60, X1, b.y0 + 60); wire(b.x0 + 60, b.y1 - 60, X1, b.y1 - 60); wire(X1, b.y0 + 60, X1, ty - 340); wire(X1, ty + th + 4, X1, b.y1 - 60);
    const t = canvas(64, 64, (c) => { c.clearRect(0, 0, 64, 64); c.strokeStyle = "#a9b0b4"; c.lineWidth = 3; for (const s of [0, 1]) { c.beginPath(); c.moveTo(0, s ? 64 : 0); c.lineTo(64, s ? 0 : 64); c.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; const f = M(mergeGeometries(F), new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide })); f.userData.keep = true; ctx.dyn(f); const pm = M(mergeGeometries(post), k.steel); pm.userData.keep = true; ctx.dyn(pm); }
  // windsock
  { put(M(new THREE.CylinderGeometry(2.5, 3.5, 130, 8), k.white), rx + 330, 65, cy + 420); const s = M(new THREE.CylinderGeometry(11, 6, 62, 14, 4, true), sh(new THREE.MeshLambertMaterial({ map: canvas(64, 8, (c) => { for (let q = 0; q < 5; q++) { c.fillStyle = q % 2 ? "#f3f1ea" : "#e2561b"; c.fillRect(0, q * 1.6, 64, 1.6); } }), side: THREE.DoubleSide }))); s.rotation.z = Math.PI / 2; const h = new THREE.Group(); h.add(at(s, -31, 0, 0)); h.userData.keep = true; s.userData.keep = true; ctx.dyn(at(h, rx + 330, 128, cy + 420)); live.sock = h; }
  if (!ap.navy) {
    const t = new THREE.Group(); const T = compactModel(tug(), () => false); t.add(T); for (let q = 0; q < 3; q++) t.add(at(compactModel(cart(q), () => false), -72 - q * 62, 0, 0)); t.traverse((o) => { o.userData.keep = true; if (o.isMesh) o.castShadow = !isTouch; }); ctx.dyn(t); live.bag = t;
    const f = compactModel(tanker(), () => false); f.scale.setScalar(1.25); f.rotation.y = Math.PI / 2; f.traverse((o) => { o.userData.keep = true; }); ctx.dyn(at(f, rx + 1600, 1, cy + ap.stands[1] + 330)); live.fuel = f;
    for (const s of ap.stands) for (const [x, z] of [[1100, -440], [1100, 440], [2000, 60], [2000, -60]]) put(cone(), rx + x, 1, cy + s + z);
  }
  live.x = rx + 1300; live.y = cy; return live;
}
function bridge(b, d) {
  // swing and stretch from the terminal to the door of the plane (kept as a short arm when nobody's there)
  const reach = 150 + 95 * d, dx = -(130 + reach), dz = 40 + 45 * d; b.B.position.set(-(200 + 105 + (reach - 150) - 60 * (1 - d)), 30, 0); b.a.rotation.y = Math.atan2(dz, -dx) * 1.0 * d * 0.62; b.d = d; void dx;
}
const CITY = ["Bengaluru", "Dubai", "Chennai", "Doha", "Mumbai", "Muscat", "Delhi", "Abu Dhabi", "Kochi", "Sharjah"];
function drawBoard(L, now) {
  const c = L.board.getContext("2d"), P = [0, 1].map((i) => SK.flightPose(L.ap, i, now)); c.fillStyle = "#07131b"; c.fillRect(0, 0, 1024, 512); c.fillStyle = "#f2c230"; c.font = "800 50px Inter, sans-serif"; c.fillText("✈ " + L.ap.code + "  Departures", 28, 62); c.font = "700 36px 'Baloo Chettan 2', sans-serif"; c.fillStyle = "#9fd3e8"; c.fillText("പുറപ്പെടൽ", 780, 60);
  const word = { boarding: ["Boarding", "#4cf08a"], pushback: ["Gate closed", "#ff8b5b"], taxi: ["Taxiing", "#ffe07a"], takeoff: ["Departed", "#8fb3c4"], landing: ["Landing", "#ffe07a"], landed: ["Arrived", "#ffe07a"] };
  for (let i = 0; i < 6; i++) { const y = 128 + i * 64, cyc = Math.floor(now / SK.FLIGHT_T); c.fillStyle = i % 2 ? "#0b1c27" : "#0f2431"; c.fillRect(18, y - 40, 988, 56); c.fillStyle = "#fff"; c.font = "600 36px Inter, sans-serif"; c.fillText(["KL", "MW", "VJ"][i % 3] + " " + (201 + ((cyc * 7 + i * 37) % 700)), 34, y); c.fillText(CITY[(cyc + i * 3) % CITY.length], 250, y); c.fillText("G" + (1 + (i % 3)), 580, y); const w = i < 2 ? word[P[i].phase] || word.boarding : i === 2 ? ["Boarding", "#4cf08a"] : ["On time", "#d7e3ea"]; c.fillStyle = w[1]; c.fillText(w[0], 710, y); }
  L.bt.needsUpdate = true;
}
// every frame: planes by the timetable; far airports sleep. cine = {ap, t} shows one landing up close
export function tickAirports(list, dt, me, serverNow, snd) {
  const now = serverNow / 1000; let near = null, nd = 1e9, loud = 0;
  for (const L of list || []) {
    const d = Math.hypot(L.x - me.x, L.y - me.y), on = d < 9000 || L.cine; if (d < nd) { nd = d; near = L; }
    L.planes.forEach((p, i) => {
      if (!on) { p.visible = false; return; }
      const cine = L.cine && i === 0, q = SK.flightPose(L.ap, i, cine ? L.cine.t - L.ap.L * 0.013 - (L.ap.code.charCodeAt(0) % 7) * 13 : now), u = p.userData; p.visible = q.on; if (!q.on) return;
      p.position.set(q.x, q.alt + 1, q.y); p.rotation.set(0, -q.h, q.pitch);
      u.gear.visible = q.gear > 0.05; u.gear.position.y = (1 - q.gear) * 45; for (const f of u.fans) f.rotation.x -= dt * (4 + 34 * q.thr); u.beacon.visible = (now * 1.1 + i * 0.4) % 1 < 0.12; u.beam.visible = q.phase === "landing" || q.phase === "takeoff" || q.phase === "landed";
      const b = L.bridges[i ? 2 : 0]; if (b && Math.abs(b.d - q.dock) > 0.004) bridge(b, q.dock);
      const dd = Math.hypot(q.x - me.x, q.y - me.y, q.alt); loud = Math.max(loud, q.thr * Math.max(0, 1 - dd / 5200) ** 2);
    });
    if (!on) continue;
    if (L.rest) for (const f of L.rest.userData.fans) f.rotation.x -= dt * 0.4;
    if (L.radar) L.radar.rotation.y += dt * 1.6; if (L.sock) { L.sock.rotation.y = 0.5 + Math.sin(now * 0.4) * 0.3; L.sock.rotation.z = Math.sin(now * 3) * 0.05; }
    if (L.bag) { const T = 46, a = L.ap, X0 = a.rx + 1180, X1 = a.rx + 1960, Z0 = a.y - 500, Z1 = a.y + 500, per = 2 * (X1 - X0 + Z1 - Z0), s = ((now % T) / T) * per; let x, z, h; const w = X1 - X0, hh = Z1 - Z0; if (s < hh) { x = X1; z = Z0 + s; h = Math.PI / 2; } else if (s < hh + w) { x = X1 - (s - hh); z = Z1; h = Math.PI; } else if (s < 2 * hh + w) { x = X0; z = Z1 - (s - hh - w); h = -Math.PI / 2; } else { x = X0 + (s - 2 * hh - w); z = Z0; h = 0; } let dh = -h - L.bag.rotation.y; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2; L.bag.rotation.y += dh * Math.min(1, dt * 4); L.bag.position.set(x, 1, z); L.bag.visible = d < 4500; }
    for (const c of L.park || []) c.visible = Math.hypot(c.position.x - me.x, c.position.z - me.y) < (isTouch ? 900 : 2400);
  }
  if (near && nd < 2600 && (!near.bAt || now - near.bAt > 2)) { near.bAt = now; drawBoard(near, now); }
  if (snd) snd(loud);
}
