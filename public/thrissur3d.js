/* Thrissur Round in 3D: Vadakkunnathan temple (laterite walls with tiled coping, four
   Kerala gopurams, the nalambalam, round and square sreekovils with copper roofs, the
   koothambalam and the brass deepasthambham), shops all round the Swaraj Round facing in,
   Paramekkavu and Thiruvambady temples, and the Pooram kudamattam elephants. */
import * as THREE from "three";
import { buildStreetBuilding } from "./town3d.js";
import { buildElephant } from "./animals3d.js";
import { compactModel } from "./person3d.js";

const mats = new Map();
const lam = (c, extra) => { const k = c + (extra ? JSON.stringify(extra) : ""); if (!mats.has(k)) { const m = new THREE.MeshLambertMaterial({ color: c, ...(extra || {}) }); m.userData.shared = true; mats.set(k, m); } return mats.get(k); };
const brass = new THREE.MeshStandardMaterial({ color: "#c99a3a", metalness: 0.95, roughness: 0.3, envMapIntensity: 1.7 }); brass.userData.shared = true;
const copper = new THREE.MeshStandardMaterial({ color: "#a85a32", metalness: 0.95, roughness: 0.3, envMapIntensity: 1.7 }); copper.userData.shared = true;
let SOLIDS = null;
const SH = (m, cast = true) => { m.castShadow = cast; m.receiveShadow = true; if (SOLIDS && m.geometry && m.geometry.parameters && (m.geometry.parameters.width || 0) * (m.geometry.parameters.height || 0) > 900) SOLIDS.push(m); return m; };
const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };

let woodLattice = null;
function latticeMat() {
  if (woodLattice) return woodLattice;
  const c = document.createElement("canvas"); c.width = 64; c.height = 64;
  const g = c.getContext("2d"); g.fillStyle = "#3a2414"; g.fillRect(0, 0, 64, 64);
  g.fillStyle = "#6b4426"; for (let x = 0; x < 64; x += 8) g.fillRect(x, 0, 4, 64); g.fillRect(0, 0, 64, 5); g.fillRect(0, 59, 64, 5);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 1);
  woodLattice = new THREE.MeshLambertMaterial({ map: t }); woodLattice.userData.shared = true;
  return woodLattice;
}
// Kerala four-sided roof (as in town3d): a 4-sided cone stretched to a w x d footprint
export function hip(w, d, rise, m) {
  const g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1); g.rotateY(Math.PI / 4);
  const mesh = SH(new THREE.Mesh(g, m)); mesh.scale.set(w, rise, d); return mesh;
}
// a long ridge roof (wall coping, cloister roofs): triangle section along x
export function ridge(L, width, rise, m) {
  const sh = new THREE.Shape([new THREE.Vector2(-width / 2, 0), new THREE.Vector2(width / 2, 0), new THREE.Vector2(0, rise)]);
  const g = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false }); g.translate(0, 0, -L / 2); g.rotateY(Math.PI / 2);
  return SH(new THREE.Mesh(g, m));
}
export function kalasham(y) {
  const g = new THREE.Group();
  g.add(at(new THREE.Mesh(new THREE.SphereGeometry(5, 10, 8), brass), 0, y + 4, 0));
  g.add(at(new THREE.Mesh(new THREE.ConeGeometry(2.4, 12, 8), brass), 0, y + 14, 0));
  return g;
}

// the temple wall: laterite with a white band and tiled coping on top
export function buildTempleWall(b, ctx) {
  const g = new THREE.Group(), L = Math.max(b.w, b.h), T = Math.min(b.w, b.h), horiz = b.w >= b.h;
  const H = 135;
  const body = SH(new THREE.Mesh(new THREE.BoxGeometry(L, H, T), ctx.laterite)); body.position.y = H / 2;
  const band = SH(new THREE.Mesh(new THREE.BoxGeometry(L, 12, T + 2), lam("#f1ead8")), false); band.position.y = H - 6;
  const roof = ridge(L + 6, T + 22, 16, ctx.tileMat); roof.position.y = H;
  g.add(body, band, roof);
  if (!horiz) g.rotation.y = Math.PI / 2;
  g.position.set(b.x + b.w / 2, 0, b.y + b.h / 2);
  return { group: g, solid: body };
}

// a Kerala gopuram over a gate: white piers, a carved wooden upper storey, two tiled roofs and
// a gabled front (mukhappu). `a` is the outward direction of the gate.
export function gopuram(x, z, a, W, D, gapW, ctx) {
  void 0;
  const g = new THREE.Group();
  g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(D + 10, 14, W + 10), ctx.laterite)), 0, 7, 0));
  const pierW = (W - gapW) / 2;
  for (const s of [-1, 1]) g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(D, 84, pierW), lam("#f4efe2"))), 0, 14 + 42, s * (gapW / 2 + pierW / 2)));
  g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(D + 6, 16, W + 6), lam("#5a3820"))), 0, 106, 0));
  const upper = SH(new THREE.Mesh(new THREE.BoxGeometry(D - 18, 52, W - 26), latticeMat())); upper.position.y = 140; g.add(upper);
  const r1 = hip(D + 70, W + 70, 54, ctx.tileMat); r1.position.y = 114 + 27; g.add(r1); if (SOLIDS) SOLIDS.push(r1);
  const r2 = hip(D + 24, W + 18, 84, ctx.tileMat); r2.position.y = 166 + 42; g.add(r2);
  // gabled front on the top roof, facing out
  const sh = new THREE.Shape([new THREE.Vector2(-W * 0.24, 0), new THREE.Vector2(W * 0.24, 0), new THREE.Vector2(0, 46)]);
  const gab = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 6, bevelEnabled: false }), lam("#6b4426"));
  gab.rotation.y = Math.PI / 2; gab.position.set(D / 2 + 2, 180, 0); g.add(gab);
  const gabEdge = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 2, bevelEnabled: false }), brass); gabEdge.rotation.y = Math.PI / 2; gabEdge.scale.set(1.08, 1.08, 1); gabEdge.position.set(D / 2 + 7, 178, 0); g.add(gabEdge);
  g.add(kalasham(166 + 84));
  // brass lamps hanging in the gateway
  for (const s of [-1, 1]) g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(3, 5, 8, 8), brass), D / 2 - 4, 90, s * 20));
  g.rotation.y = -a;
  g.position.set(x, 0, z);
  return g;
}
export function roundShrine(x, z, ctx) {
  const g = new THREE.Group();
  g.add(at(SH(new THREE.Mesh(new THREE.CylinderGeometry(40, 42, 14, 28), ctx.laterite)), 0, 7, 0));
  g.add(at(SH(new THREE.Mesh(new THREE.CylinderGeometry(33, 33, 54, 28), lam("#f4efe2"))), 0, 14 + 27, 0));
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.add(at(new THREE.Mesh(new THREE.BoxGeometry(3, 54, 3), lam("#6b4426")), Math.cos(a) * 33.5, 41, Math.sin(a) * 33.5)); }
  g.add(at(SH(new THREE.Mesh(new THREE.CylinderGeometry(24, 50, 24, 28), copper)), 0, 68 + 12, 0));   // lower copper roof
  g.add(at(SH(new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 14, 24), lam("#f4efe2"))), 0, 99, 0));
  g.add(at(SH(new THREE.Mesh(new THREE.ConeGeometry(31, 40, 28), copper)), 0, 106 + 20, 0));          // upper cone
  g.add(kalasham(146));
  g.position.set(x, 0, z);
  return g;
}
export function squareShrine(x, z, s, ctx) {
  const g = new THREE.Group();
  g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(s + 10, 14, s + 10), ctx.laterite)), 0, 7, 0));
  g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(s, 52, s), lam("#f4efe2"))), 0, 40, 0));
  const r1 = hip(s + 34, s + 34, 40, copper); r1.position.y = 66 + 20; g.add(r1);
  g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(s * 0.55, 14, s * 0.55), lam("#f4efe2"))), 0, 100, 0));
  const r2 = hip(s * 0.8, s * 0.8, 36, copper); r2.position.y = 106 + 18; g.add(r2);
  g.add(kalasham(142));
  g.position.set(x, 0, z);
  return g;
}
export function deepasthambham(x, z) {
  const g = new THREE.Group();
  g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(10, 12, 10, 12), brass), 0, 5, 0));
  g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.4, 120, 10), brass), 0, 70, 0));
  for (let k = 0; k < 9; k++) { const r = 14 - k * 1.2; g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.8, 2.6, 16), brass), 0, 26 + k * 11, 0)); }
  g.add(at(new THREE.Mesh(new THREE.ConeGeometry(5, 14, 10), brass), 0, 136, 0));
  g.position.set(x, 0, z);
  return g;
}

const flameMat = new THREE.MeshBasicMaterial({ color: "#ffb030" }); flameMat.userData.shared = true;
export function nilavilakku(x, z) {
  const g = new THREE.Group();
  g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(6, 8, 3, 12), brass), 0, 1.5, 0));
  g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2, 34, 8), brass), 0, 19, 0));
  g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(7, 3, 3, 12), brass), 0, 37, 0));
  for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; const f = new THREE.Mesh(new THREE.ConeGeometry(0.9, 3.4, 6), flameMat); f.position.set(Math.cos(a) * 5, 40.5, Math.sin(a) * 5); g.add(f); }
  g.add(at(new THREE.Mesh(new THREE.ConeGeometry(2.2, 6, 8), brass), 0, 41, 0));
  g.position.set(x, 0, z);
  return g;
}
// temple buildings are built a size up in height so you walk in under the roofs comfortably
export const TALL = 1.65;
const tall = (g, k = TALL) => { g.scale.y *= k; return g; };
export function buildThrissur(T, add, ctx) {
  SOLIDS = ctx.solids || null;
  const P = T.parts, h2 = T.WALL / 2;
  // Vadakkunnathan: four gopurams on the wall, facing out
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const G = gopuram(T.cx + dx * h2, T.cy + dz * h2, Math.atan2(dz, dx), 178, 96, 58, ctx); G.scale.multiplyScalar(1.8); add(tall(G, 1.05)); }      // about 15 metres to the kalasham
  // nalambalam: four long wings with low walls, wooden pillars and a big sloping roof
  const [NW, NH, NT] = P.nal;
  const wing = (x, z, L, along) => {
    const g = new THREE.Group();
    g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(L, 12, NT + 14), ctx.laterite)), 0, 6, 0));
    g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(L, 56, NT), lam("#f4efe2"))), 0, 12 + 28, 0));
    for (let k = -L / 2 + 10; k <= L / 2 - 10; k += 22) g.add(at(new THREE.Mesh(new THREE.BoxGeometry(4, 56, 4), lam("#5a3820")), k, 40, NT / 2 + 4));
    const r = ridge(L + 20, NT + 54, 44, ctx.tileMat); r.position.y = 68; g.add(r); if (SOLIDS) SOLIDS.push(r);
    if (!along) g.rotation.y = Math.PI / 2;
    g.position.set(x, 0, z);
    add(tall(g));
  };
  wing(T.cx, T.cy - NH / 2 + NT / 2, NW, true); wing(T.cx, T.cy + NH / 2 - NT / 2, NW, true);
  for (const s of [-1, 1]) { const L = NH / 2 - NT - 40; wing(T.cx + s * (NW / 2 - NT / 2), T.cy - NH / 2 + NT + L / 2, L, false); wing(T.cx + s * (NW / 2 - NT / 2), T.cy + 40 + L / 2, L, false); }
  for (const q of [roundShrine(P.round[0], P.round[1], ctx), squareShrine(P.square[0], P.square[1], 60, ctx)]) { q.scale.multiplyScalar(1.45); add(tall(q, 1.35)); }
  // koothambalam: the temple theatre, a pillared hall under a steep, tall roof
  {
    const [kx, kz, kw, kd] = P.kooth, g = new THREE.Group();
    g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(kw + 12, 18, kd + 12), ctx.laterite)), 0, 9, 0));
    for (let i = -kw / 2 + 8; i <= kw / 2 - 8; i += 16) for (const s of [-1, 1]) g.add(at(SH(new THREE.Mesh(new THREE.CylinderGeometry(3, 3.4, 60, 8), lam("#5a3820"))), i, 48, s * (kd / 2 - 6)));
    g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(kw - 30, 50, kd - 30), latticeMat())), 0, 43, 0));
    const r = hip(kw + 40, kd + 40, 100, ctx.tileMat); r.position.y = 78 + 50; g.add(r);
    g.add(kalasham(178));
    g.position.set(kx, 0, kz); add(tall(g, 1.9));
  }
  add(deepasthambham(P.deepa[0], P.deepa[1]));
  // brass nilavilakku lamps, lit, on both sides of every sreekovil door
  for (const sh of ctx.shrines || []) {
    const fx = Math.cos(sh.a), fz = Math.sin(sh.a), sx = -fz, sz = fx;
    for (const side of [-1, 1]) add(nilavilakku(sh.x + fx * 18 + sx * side * 26, sh.y + fz * 18 + sz * side * 26));
  }
  // shops round the outside, facing the maidan
  for (const s of T.shops) {
    const sb = buildStreetBuilding({ x: -s.w / 2, y: -s.d / 2, w: s.w, h: s.d, kind: "bldg", face: 1, fl: s.fl, roof: s.roof, col: s.col, sign: s.sign }, ctx);
    sb.group.rotation.y = Math.PI - s.a;
    sb.group.position.set(s.x, 0, s.y);
    add(sb.group);
  }
  // Paramekkavu and Thiruvambady: a gopuram facing the Round, a two-tier shrine and a lamp
  for (const t of T.temples) {
    const out = t.face, gx = t.x + Math.cos(out) * t.s / 2, gz = t.y + Math.sin(out) * t.s / 2;
    { const G = gopuram(gx, gz, out, 160, 92, 66, ctx); G.scale.multiplyScalar(1.4); add(tall(G, 1.1)); }
    { const q = squareShrine(t.x, t.y, 80, ctx); q.scale.multiplyScalar(1.35); add(tall(q, 1.4)); }
    add(deepasthambham(t.x + Math.cos(out) * 140, t.y + Math.sin(out) * 140));
  }
  // kudamattam elephants
  // phones get a shorter line-up with one rider each (the kuda holder), to stay smooth
  for (const e of T.elephants) {
    if (ctx.lite && Math.abs((e.x - T.cx) / 84) > 2.1) continue;
    const el = buildElephant({ dressed: true, umbrella: e.umb, free: true, riders: ctx.lite ? 1 : 2 });
    compactModel(el); el.scale.setScalar(window.SK.PEOPLE);
    el.rotation.y = -e.a;
    el.position.set(e.x, 0, e.y); el.userData.keep = true; el.traverse((o) => { o.userData.keep = true; });
    add(el); if (ctx.beasts) ctx.beasts.push(el);
  }
}
