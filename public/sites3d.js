/* Famous places built in full: Palakkad Fort, St. Angelo Fort and Bekal Fort (stone walls with
   battlements, round bastions, arched gates, moats with bridges, cannons, the Bekal observation
   tower) and the Sree Padmanabhaswamy temple (the seven-tier gopuram, granite corridors, golden
   sreekovil and the Padmatheertham tank). */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { hip, ridge, kalasham, squareShrine as squareShrine0, deepasthambham, gopuram as gopuram0, TALL } from "./thrissur3d.js";
const squareShrine = (...a) => { const g = squareShrine0(...a); g.scale.y *= TALL; return g; };
const gopuram = (...a) => { const g = gopuram0(...a); g.scale.y *= 1.35; return g; };
import { buildElephant } from "./animals3d.js";
import { compactModel } from "./person3d.js";

const mats = new Map();
const lam = (c) => { if (!mats.has(c)) { const m = new THREE.MeshLambertMaterial({ color: c }); m.userData.shared = true; mats.set(c, m); } return mats.get(c); };
const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
const SH = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
const gold = new THREE.MeshStandardMaterial({ color: "#d9a838", metalness: 0.95, roughness: 0.3, envMapIntensity: 1.7 }); gold.userData.shared = true;

let stoneMats = null;
function stone(kind, ctx) {
  if (!stoneMats) {
    const mk = (base, line, seed) => {
      const c = document.createElement("canvas"); c.width = c.height = 128;
      const g = c.getContext("2d"); g.fillStyle = base; g.fillRect(0, 0, 128, 128);
      let s = seed; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      for (let y = 0; y < 128; y += 21) for (let x = (y / 21) % 2 ? -18 : 0; x < 128; x += 36) {
        g.fillStyle = `rgba(${r() < 0.5 ? "0,0,0" : "255,255,255"},${0.04 + r() * 0.08})`; g.fillRect(x + 1, y + 1, 34, 19);
      }
      g.strokeStyle = line; g.lineWidth = 2;
      for (let y = 0; y < 128; y += 21) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); for (let x = (y / 21) % 2 ? -18 : 0; x < 128; x += 36) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 21); g.stroke(); } }
      for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.12})`; g.fillRect(r() * 128, r() * 128, 2, 2); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
      const m = new THREE.MeshLambertMaterial({ map: t }); m.userData.shared = true; return m;
    };
    stoneMats = { granite: mk("#8d887e", "rgba(50,45,40,0.55)", 5), temple: mk("#b9a88c", "rgba(80,64,44,0.5)", 9) };
  }
  return kind === "laterite" ? ctx.laterite : stoneMats[kind] || stoneMats.granite;
}
// box with its texture repeated so blocks stay the same size on long and short walls
function blockBox(w, h, d, m, unit = 90) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  for (let f = 0; f < 6; f++) { const across = f < 2 ? d : w, up = f === 2 || f === 3 ? (f < 2 ? w : d) : h; for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * Math.max(1, across / unit), uv.getY(i) * Math.max(1, up / unit)); } }
  return SH(new THREE.Mesh(g, m));
}
// battlements: a row of merlons along the top of a wall of length L (x axis), on both edges
function merlons(L, T, y, m) {
  const parts = [];
  for (let x = -L / 2 + 10; x <= L / 2 - 10; x += 26) for (const z of [-T / 2 + 4, T / 2 - 4]) { const b = new THREE.BoxGeometry(14, 16, 8); b.translate(x, y + 8, z); parts.push(b); }
  if (!parts.length) return null;
  return SH(new THREE.Mesh(mergeGeometries(parts, false), m));
}

// one solid fort wall rect (from map.rects, kind "fwall")
export function buildFortWall(b, ctx) {
  const g = new THREE.Group(), L = Math.max(b.w, b.h), T = Math.min(b.w, b.h), H = b.h || 100, m = stone(b.st, ctx);
  const horiz = b.w >= b.h;
  const wall = blockBox(L, H, T, m); wall.position.y = H / 2; g.add(wall);
  if (L > 40) { const cr = merlons(L, T, H, m); if (cr) g.add(cr); }
  if (!horiz) g.rotation.y = Math.PI / 2;
  g.position.set(b.x + b.w / 2, 0, b.y + b.h / 2);
  return { group: g, solid: wall };
}
function bastion(x, z, r, H, m) {
  const g = new THREE.Group();
  const t = SH(new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.08, H + 20, 24), m)); t.position.y = (H + 20) / 2; g.add(t);
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; { const _m = at(SH(new THREE.Mesh(new THREE.BoxGeometry(14, 18, 10), m)), Math.cos(a) * (r - 5), H + 29, Math.sin(a) * (r - 5)); _m.rotation.y = -a; g.add(_m); } }
  g.position.set(x, 0, z);
  return g;
}
// an arched gateway in a wall, facing angle a (outwards), opening width w
function archGate(x, z, a, w, H, T, m) {
  const g = new THREE.Group();
  for (const s of [-1, 1]) g.add(at(blockBox(T + 24, H + 40, 40, m), 0, (H + 40) / 2, s * (w / 2 + 20)));
  g.add(at(blockBox(T + 24, 40, w + 80, m), 0, H + 20, 0));
  const arch = SH(new THREE.Mesh(new THREE.TorusGeometry(w / 2, 9, 8, 16, Math.PI), m)); arch.rotation.y = Math.PI / 2; arch.position.set(T / 2 + 12, H - 40, 0); g.add(arch);
  // big wooden doors, standing open
  for (const s of [-1, 1]) { const d = SH(new THREE.Mesh(new THREE.BoxGeometry(6, H - 10, w / 2), lam("#5a3820"))); d.position.set(T / 2 + 18 + w / 4 * 0.9, (H - 10) / 2, s * (w / 2 + 6)); d.rotation.y = s * 1.3; g.add(d); for (let k = 0; k < 4; k++) { const _m = at(new THREE.Mesh(new THREE.ConeGeometry(2.4, 6, 6), lam("#2a2a2a")), 3.5, -H / 2 + 20 + k * 22, 0); _m.rotation.z = -Math.PI / 2; d.add(_m); } }
  g.rotation.y = -a; g.position.set(x, 0, z);
  return g;
}
function cannon(x, z, a) {
  const g = new THREE.Group();
  const iron = lam("#2a2a2c"), wood = lam("#5a3820");
  g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(46, 12, 26), wood)), 0, 12, 0));
  for (const s of [-1, 1]) for (const wx of [-14, 14]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 5, 12), wood); w.rotation.x = Math.PI / 2; w.position.set(wx, 9, s * 15); g.add(w); }
  const barrel = SH(new THREE.Mesh(new THREE.CylinderGeometry(5, 8, 64, 14), iron)); barrel.rotation.z = -Math.PI / 2 + 0.12; barrel.position.set(14, 26, 0); g.add(barrel);
  g.add(at(new THREE.Mesh(new THREE.SphereGeometry(8.5, 10, 8), iron), -18, 25, 0));
  g.rotation.y = -a; g.position.set(x, 0, z);
  return g;
}
function office(x, z, w, d, ctx) {
  const g = new THREE.Group();
  g.add(at(blockBox(w + 10, 16, d + 10, ctx.laterite), 0, 8, 0));
  g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(w, 90, d), lam("#efe6d2"))), 0, 16 + 45, 0));
  for (let k = -w / 2 + 14; k <= w / 2 - 14; k += 28) g.add(at(new THREE.Mesh(new THREE.BoxGeometry(14, 40, 2), lam("#3f6b4a")), k, 64, d / 2 + 1));
  const r = hip(w + 50, d + 50, Math.min(w, d) * 0.5, ctx.tileMat); r.position.y = 106 + Math.min(w, d) * 0.25; g.add(r);
  g.position.set(x, 0, z);
  return g;
}
function lighthouse(x, z) {
  const g = new THREE.Group();
  for (let i = 0; i < 7; i++) g.add(at(SH(new THREE.Mesh(new THREE.CylinderGeometry(24 - i * 1.6, 25.6 - i * 1.6, 34, 18), lam(i % 2 ? "#f4f1e6" : "#c8372d"))), 0, 17 + i * 34, 0));
  g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(18, 18, 4, 18), lam("#2a2a2a")), 0, 240, 0));
  g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 18, 12), new THREE.MeshBasicMaterial({ color: "#fff3a0" })), 0, 252, 0));
  g.add(at(new THREE.Mesh(new THREE.ConeGeometry(14, 16, 12), lam("#c8372d")), 0, 269, 0));
  g.position.set(x, 0, z);
  return g;
}

function squareFort(s, add, ctx) {
  const m = stone(s.stone, ctx), h = s.S / 2, H = s.h;
  for (const [bx, bz] of [[-h, -h], [h, -h], [-h, h], [h, h]]) add(bastion(s.cx + bx, s.cy + bz, s.B, H, m));
  const ga = { w: Math.PI, e: 0, n: -Math.PI / 2, s: Math.PI / 2 }[s.gate];
  add(archGate(s.cx + Math.cos(ga) * h, s.cy + Math.sin(ga) * h, ga, 120, H, s.T, m));
  // flag on the gate
  const pole = new THREE.Group(); pole.add(at(new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 90, 6), lam("#d9d9d9")), 0, 45, 0));
  pole.add(at(new THREE.Mesh(new THREE.BoxGeometry(1, 26, 40), lam("#ff9933")), 0, 80, 20)); pole.add(at(new THREE.Mesh(new THREE.BoxGeometry(1, 9, 40), lam("#ffffff")), 0, 76, 20)); pole.add(at(new THREE.Mesh(new THREE.BoxGeometry(1, 9, 40), lam("#138808")), 0, 67, 20));
  pole.position.set(s.cx + Math.cos(ga) * h, H + 40, s.cy + Math.sin(ga) * h); add(pole);
  if (s.moat) {
    // wooden bridge over the moat to the gate
    const d = h + 70, gx = Math.cos(ga), gz = Math.sin(ga), mid = d + s.moat / 2;
    const br = new THREE.Group();
    br.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(s.moat + 40, 6, 90), lam("#7a5230"))), 0, 9, 0));
    for (const z of [-44, 44]) br.add(at(new THREE.Mesh(new THREE.BoxGeometry(s.moat + 40, 4, 4), lam("#5a3820")), 0, 34, z));
    for (let x = -s.moat / 2 - 16; x <= s.moat / 2 + 16; x += 22) for (const z of [-44, 44]) br.add(at(new THREE.Mesh(new THREE.BoxGeometry(4, 26, 4), lam("#5a3820")), x, 22, z));
    br.rotation.y = -ga; br.position.set(s.cx + gx * mid, 0, s.cy + gz * mid); add(br);
  }
  for (const [x, z, a] of s.cannons || []) add(cannon(x, z, a));
  for (const it of s.inner || []) {
    if (it.kind === "shrine") { add(squareShrine(it.x, it.y, it.s, ctx)); add(deepasthambham(it.x - 90 - 40, it.y)); }
    if (it.kind === "office") add(office(it.x, it.y, it.w, it.d, ctx));
    if (it.kind === "lighthouse") add(lighthouse(it.x, it.y));
  }
}
function roundFort(s, add, ctx) {
  const m = stone(s.stone, ctx);
  for (let i = 0; i < s.N; i++) { const a = (i / s.N) * Math.PI * 2; add(bastion(s.cx + Math.cos(a) * s.R, s.cy + Math.sin(a) * s.R, 46, s.h, m)); }
  // the diagonal wall pieces are drawn as long straight walls between the bastions
  for (let i = 0; i < s.N; i++) {
    const a1 = (i / s.N) * Math.PI * 2, a2 = ((i + 1) / s.N) * Math.PI * 2;
    const x1 = s.cx + Math.cos(a1) * s.R, z1 = s.cy + Math.sin(a1) * s.R, x2 = s.cx + Math.cos(a2) * s.R, z2 = s.cy + Math.sin(a2) * s.R;
    const L = Math.hypot(x2 - x1, z2 - z1), mid = [(x1 + x2) / 2, (z1 + z2) / 2], ang = Math.atan2(z2 - z1, x2 - x1);
    const g = new THREE.Group();
    if (i === 0) {
      // the gate edge: two short walls and an arched gate in the middle
      for (const s2 of [-1, 1]) { const part = blockBox(L / 2 - 60, s.h, s.T, m); part.position.set(s2 * (L / 4 + 30), s.h / 2, 0); g.add(part); }
    } else { const w = blockBox(L, s.h, s.T, m); w.position.y = s.h / 2; g.add(w); const cr = merlons(L, s.T, s.h, m); if (cr) g.add(cr); }
    g.rotation.y = -ang; g.position.set(mid[0], 0, mid[1]); add(g);
    if (i === 0) add(archGate(mid[0], mid[1], (a1 + a2) / 2, 120, s.h, s.T, m));
  }
  // the observation tower in the middle, with steps up its side
  const tw = new THREE.Group();
  tw.add(at(SH(new THREE.Mesh(new THREE.CylinderGeometry(64, 70, 120, 28), m)), 0, 60, 0));
  tw.add(at(SH(new THREE.Mesh(new THREE.CylinderGeometry(50, 54, 50, 24), m)), 0, 145, 0));
  for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; { const _m = at(SH(new THREE.Mesh(new THREE.BoxGeometry(14, 16, 10), m)), Math.cos(a) * 46, 178, Math.sin(a) * 46); _m.rotation.y = -a; tw.add(_m); } }
  for (let k = 0; k < 12; k++) { const a = -0.4 + k * 0.32; { const _m = at(SH(new THREE.Mesh(new THREE.BoxGeometry(22, 10, 20), m)), Math.cos(a) * 80, 5 + k * 10, Math.sin(a) * 80); _m.rotation.y = -a; tw.add(_m); } }
  tw.position.set(s.cx, 0, s.cy); add(tw);
}
// the seven-tier Dravidian gopuram of Padmanabhaswamy, facing east (+x)
function dravidaGopuram(x, z, ctx) {
  const g = new THREE.Group(), m = stone("temple", ctx);
  const W = 230, D = 120;
  // the stone base: two storeys with a tall doorway
  for (const s of [-1, 1]) g.add(at(blockBox(D, 110, (W - 70) / 2, m), 0, 55, s * (35 + (W - 70) / 4)));
  g.add(at(blockBox(D, 30, W, m), 0, 125, 0));
  // seven tiers, each a little smaller, with a cornice and a row of little shrines (koodus)
  let y = 140, w = W, d = D;
  const orn = lam("#a89478");
  for (let t = 0; t < 7; t++) {
    const th = 34;
    g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(d, th, w), m)), 0, y + th / 2, 0));
    g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(d + 8, 5, w + 8), orn)), 0, y + th, 0));
    for (let k = -w / 2 + 16; k <= w / 2 - 16; k += 26) { const n = new THREE.Mesh(new THREE.BoxGeometry(4, 16, 12), lam("#5a4a38")); n.position.set(d / 2 + 1, y + 15, k); g.add(n); }
    y += th + 5; w -= 22; d -= 9;
  }
  // barrel-vaulted top with seven golden kalashams in a row
  const vault = SH(new THREE.Mesh(new THREE.CylinderGeometry(d / 2, d / 2, w, 16, 1, false, 0, Math.PI), m)); vault.rotation.x = Math.PI / 2; vault.rotation.z = Math.PI / 2; vault.rotation.set(Math.PI / 2, 0, 0); vault.rotation.y = 0; vault.position.y = y; g.add(vault);
  for (let k = 0; k < 7; k++) { const kz = -w / 2 + 12 + k * ((w - 24) / 6); const ka = kalasham(y + d / 2 - 6); ka.children.forEach((c) => (c.material = gold)); ka.position.z = kz; ka.scale.setScalar(1.3); g.add(ka); }
  g.position.set(x, 0, z);
  return g;
}
function padmanabha(s, add, ctx) {
  const m = stone("temple", ctx);
  add(dravidaGopuram(s.cx + s.W / 2, s.cy, ctx));
  // pillared granite corridor round the sreekovil, open to the east
  const corridor = (x, z, L, along) => {
    const g = new THREE.Group();
    g.add(at(blockBox(L, 10, s.CT + 20, m), 0, 5, 0));
    for (let k = -L / 2 + 12; k <= L / 2 - 12; k += 24) for (const zz of [-s.CT / 2, s.CT / 2]) g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(7, 70, 7), m)), k, 45, zz));
    g.add(at(blockBox(L + 10, 12, s.CT + 30, m), 0, 86, 0));
    if (!along) g.rotation.y = Math.PI / 2;
    g.scale.y = TALL; g.position.set(x, 0, z); add(g);
  };
  corridor(s.cx, s.cy - s.CH / 2 + s.CT / 2, s.CW, true); corridor(s.cx, s.cy + s.CH / 2 - s.CT / 2, s.CW, true);
  corridor(s.cx - s.CW / 2 + s.CT / 2, s.cy, s.CH, false);
  const sideL = s.CH / 2 - 50; for (const sg of [-1, 1]) corridor(s.cx + s.CW / 2 - s.CT / 2, s.cy + sg * (50 + sideL / 2), sideL, false);
  // the sreekovil: long granite shrine with a golden roof and the door to the east
  const sk = new THREE.Group();
  sk.add(at(blockBox(160, 14, 130, m), 0, 7, 0));
  sk.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(150, 66, 120), m)), 0, 47, 0));
  const r = hip(190, 160, 70, gold); r.position.y = 80 + 35; sk.add(r);
  sk.add(at(new THREE.Mesh(new THREE.BoxGeometry(2, 44, 30), lam("#2a1a10")), 76, 36, 0));
  for (let k = 0; k < 3; k++) { const ka = kalasham(150); ka.children.forEach((c) => (c.material = gold)); ka.position.x = -40 + k * 40; sk.add(ka); }
  sk.scale.y = TALL; sk.position.set(s.cx - 45, 0, s.cy); add(sk);
  add(deepasthambham(s.cx + 120, s.cy));
  // Padmatheertham: stepped stone banks round the tank
  const [tx, tz, tw, td] = s.tank;
  for (let k = 0; k < 3; k++) {
    const o = 14 + k * 14, hh = 6 + k * 6;
    for (const [x, z, w, d] of [[tx + tw / 2, tz - o / 2, tw + o * 2, o], [tx + tw / 2, tz + td + o / 2, tw + o * 2, o], [tx - o / 2, tz + td / 2, o, td], [tx + tw + o / 2, tz + td / 2, o, td]]) add(at(blockBox(w, hh, d, m), x, hh / 2, z));
  }
}
// St. Francis Church, Fort Kochi: white walls, the stepped gable front facing the sea, tiled roof
function church(s, add, ctx) {
  const g = new THREE.Group(), white = lam("#f3efe6");
  g.add(at(blockBox(s.w + 10, 12, s.d + 10, ctx.laterite), 0, 6, 0));
  g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(s.w, 110, s.d), white)), 0, 12 + 55, 0));
  const r = ridge(s.w + 10, s.d + 30, 60, ctx.tileMat); r.rotation.y = 0; r.position.y = 122; g.add(r);
  // stepped (Portuguese) front gable on the west end (-x) with a small belfry
  const front = new THREE.Group();
  front.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(10, 150, s.d + 10), white)), 0, 87, 0));
  for (const [y, w] of [[170, s.d * 0.75], [190, s.d * 0.5], [208, s.d * 0.28]]) front.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(10, 22, w), white)), 0, y, 0));
  front.add(at(new THREE.Mesh(new THREE.BoxGeometry(12, 10, 3), lam("#4a3a2a")), 0, 228, 0)); front.add(at(new THREE.Mesh(new THREE.BoxGeometry(12, 3, 10), lam("#4a3a2a")), 0, 230, 0));
  front.add(at(new THREE.Mesh(new THREE.BoxGeometry(2, 60, 34), lam("#5a3820")), -6, 42, 0));
  for (const z of [-30, 30]) front.add(at(new THREE.Mesh(new THREE.BoxGeometry(2, 34, 14), lam("#3a5a7a")), -6, 100, z));
  front.position.x = -s.w / 2 - 5; g.add(front);
  for (let k = -2; k <= 2; k++) for (const z of [-1, 1]) g.add(at(new THREE.Mesh(new THREE.BoxGeometry(14, 40, 2), lam("#3a5a7a")), k * 30, 80, z * (s.d / 2 + 1)));
  g.rotation.y = Math.PI - s.face; g.position.set(s.x, 0, s.y); add(g);
}
// Mattancherry Palace: a Kerala nalukettu with a long sloping tiled roof round an open courtyard
function palace(s, add, ctx) {
  const S = s.s, T = s.t, wing = (x, z, L, along) => {
    const g = new THREE.Group();
    g.add(at(blockBox(L, 14, T + 12, ctx.laterite), 0, 7, 0));
    g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(L, 100, T), lam("#efe3c8"))), 0, 14 + 50, 0));
    for (let k = -L / 2 + 16; k <= L / 2 - 16; k += 30) for (const zz of [-1, 1]) g.add(at(new THREE.Mesh(new THREE.BoxGeometry(14, 30, 2), lam("#5a3820")), k, 80, zz * (T / 2 + 1)));
    const r = ridge(L + 30, T + 60, 56, ctx.tileMat); r.position.y = 114; g.add(r);
    if (!along) g.rotation.y = Math.PI / 2;
    g.scale.y = 1.35; g.position.set(x, 0, z); add(g);
  };
  wing(s.x, s.y - S / 2 + T / 2, S, true); wing(s.x, s.y + S / 2 - T / 2, S, true); wing(s.x + S / 2 - T / 2, s.y, S - 2 * T, false);
  const sideL = S / 2 - T - 40; for (const sg of [-1, 1]) wing(s.x - S / 2 + T / 2, s.y + sg * (40 + sideL / 2), sideL, false);
  add(squareShrine(s.x - 20, s.y, 50, ctx));
}
function guruvayur(s, add, ctx) {
  const h2 = s.W / 2;
  for (const dx of [1, -1]) add(gopuram(s.cx + dx * h2, s.cy, dx > 0 ? 0 : Math.PI, 180, 100, s.gap - 30, ctx));
  const [NW, NH, NT] = s.nal;
  const wing = (x, z, L, along) => {
    const g = new THREE.Group();
    g.add(at(blockBox(L, 12, NT + 14, ctx.laterite), 0, 6, 0));
    g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(L, 56, NT), lam("#f4efe2"))), 0, 40, 0));
    for (let k = -L / 2 + 10; k <= L / 2 - 10; k += 22) g.add(at(new THREE.Mesh(new THREE.BoxGeometry(4, 56, 4), lam("#5a3820")), k, 40, NT / 2 + 4));
    const r = ridge(L + 20, NT + 54, 44, ctx.tileMat); r.position.y = 68; g.add(r); if (ctx.solids) ctx.solids.push(r);
    if (!along) g.rotation.y = Math.PI / 2;
    g.scale.y = TALL; g.position.set(x, 0, z); add(g);
  };
  wing(s.cx, s.cy - NH / 2 + NT / 2, NW, true); wing(s.cx, s.cy + NH / 2 - NT / 2, NW, true);
  for (const sx of [-1, 1]) { const L = NH / 2 - NT - 40; wing(s.cx + sx * (NW / 2 - NT / 2), s.cy - NH / 2 + NT + L / 2, L, false); wing(s.cx + sx * (NW / 2 - NT / 2), s.cy + 40 + L / 2, L, false); }
  // the sreekovil: two-tier, gold-plated roof
  const sk = new THREE.Group();
  sk.add(at(blockBox(100, 14, 100, ctx.laterite), 0, 7, 0));
  sk.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(84, 56, 84), lam("#f4efe2"))), 0, 42, 0));
  sk.add(at(new THREE.Mesh(new THREE.BoxGeometry(2, 40, 26), lam("#2a1a10")), 43, 34, 0));
  const r1 = hip(124, 124, 44, gold); r1.position.y = 70 + 22; sk.add(r1);
  sk.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(46, 16, 46), lam("#f4efe2"))), 0, 108, 0));
  const r2 = hip(80, 80, 40, gold); r2.position.y = 116 + 20; sk.add(r2);
  const ka = kalasham(156); ka.children.forEach((c) => (c.material = gold)); sk.add(ka);
  sk.scale.y = TALL; sk.position.set(s.cx, 0, s.cy); add(sk);
  // the tall golden flagstaff (dhwajasthambham) and the deepasthambham at the east gate
  const fl = new THREE.Group();
  fl.add(at(blockBox(26, 16, 26, ctx.laterite), 0, 8, 0));
  fl.add(at(SH(new THREE.Mesh(new THREE.CylinderGeometry(4, 6, 230, 12), gold)), 0, 131, 0));
  for (let k = 0; k < 8; k++) fl.add(at(new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 3, 12), gold), 0, 40 + k * 26, 0));
  fl.add(at(new THREE.Mesh(new THREE.BoxGeometry(4, 16, 24), gold), 0, 250, 0));
  fl.position.set(s.cx + h2 - 102, 0, s.cy); add(fl);
  add(deepasthambham(s.cx + h2 - 62, s.cy));
  // Rudratheertham: stepped laterite banks
  const [tx, tz, tw, td] = s.tank;
  for (let k = 0; k < 3; k++) { const o = 14 + k * 14, hh = 6 + k * 6; for (const [x, z, w, d] of [[tx + tw / 2, tz - o / 2, tw + o * 2, o], [tx + tw / 2, tz + td + o / 2, tw + o * 2, o], [tx - o / 2, tz + td / 2, o, td], [tx + tw + o / 2, tz + td / 2, o, td]]) add(at(blockBox(w, hh, d, ctx.laterite), x, hh / 2, z)); }
  // the temple tuskers waiting outside the east gate
  for (const e of s.elephants) { const el = compactModel(buildElephant({ dressed: false })); el.rotation.y = -e.a; el.position.set(e.x, 0, e.y); add(el); }
}
function kovalam(s, add, ctx) {
  // Vizhinjam lighthouse: tall, red and white, on its rocks
  const g = new THREE.Group();
  g.add(at(blockBox(76, 20, 76, stone("granite", ctx)), 0, 10, 0));
  for (let i = 0; i < 9; i++) g.add(at(SH(new THREE.Mesh(new THREE.CylinderGeometry(26 - i * 1.4, 27.4 - i * 1.4, 36, 20), lam(i % 2 ? "#c8372d" : "#f4f1e6"))), 0, 20 + 18 + i * 36, 0));
  g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(22, 22, 5, 20), lam("#2a2a2a")), 0, 346, 0));
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; g.add(at(new THREE.Mesh(new THREE.BoxGeometry(1.5, 14, 1.5), lam("#2a2a2a")), Math.cos(a) * 21, 355, Math.sin(a) * 21)); }
  g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 20, 14), new THREE.MeshBasicMaterial({ color: "#fff3a0" })), 0, 358, 0));
  g.add(at(new THREE.Mesh(new THREE.ConeGeometry(17, 18, 14), lam("#c8372d")), 0, 377, 0));
  g.position.set(s.lh[0], 0, s.lh[1]); add(g);
  // beach shacks with thatched roofs
  for (const [x, z] of s.shacks) {
    const h = new THREE.Group();
    for (const [px, pz] of [[-30, -24], [30, -24], [-30, 24], [30, 24]]) h.add(at(new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, 60, 6), lam("#6b4a2a")), px, 30, pz));
    h.add(at(new THREE.Mesh(new THREE.BoxGeometry(62, 4, 50), lam("#7a5230")), 0, 10, 0));
    h.add(at(new THREE.Mesh(new THREE.BoxGeometry(56, 24, 4), lam("#8a6a42")), 0, 22, 24));
    const roof = hip(90, 78, 40, lam("#c9a86a")); roof.position.y = 60 + 20; h.add(roof);
    h.scale.y = 1.6; h.position.set(x, 0, z); add(h);
  }
  // umbrellas and sun beds on the sand
  const cols = ["#d6362b", "#2f7fd0", "#f2c12e", "#3fae4a", "#e67e22"];
  for (const [x, z, k] of s.umbrellas) {
    const u = new THREE.Group();
    u.add(at(new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 70, 6), lam("#eeeeee")), 0, 35, 0));
    const top = new THREE.Mesh(new THREE.ConeGeometry(34, 14, 12, 1, true), new THREE.MeshLambertMaterial({ color: cols[k % cols.length], side: THREE.DoubleSide })); top.position.y = 72; u.add(top);
    const bed = new THREE.Mesh(new THREE.BoxGeometry(46, 4, 18), lam("#f4f1e6")); bed.position.set(18, 9, 14); bed.rotation.z = 0.15; u.add(bed);
    u.position.set(x, 0, z); add(u);
  }
  for (const [x, z, a] of s.boats) {
    const b = new THREE.Group();
    const hull = SH(new THREE.Mesh(new THREE.CylinderGeometry(14, 10, 110, 12, 1, false, 0, Math.PI), lam("#2f6fb0"))); hull.rotation.z = Math.PI / 2; hull.rotation.y = Math.PI / 2; hull.rotation.set(Math.PI, 0, Math.PI / 2); hull.position.y = 14; b.add(hull);
    b.add(at(new THREE.Mesh(new THREE.BoxGeometry(110, 3, 20), lam("#f2c12e")), 0, 14, 0));
    b.rotation.y = a; b.position.set(x, 0, z); add(b);
  }
}
function dam(s, add, ctx) {
  const conc = stone("granite", ctx);
  // the dam wall: a long concrete wall with a road on top, railings and the spillway shutters
  const w = new THREE.Group();
  w.add(at(blockBox(s.DW, 120, 48, conc, 120), 0, 60, 0));
  w.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(s.DW, 8, 70), lam("#9a958b"))), 0, 124, 0));
  for (const z of [-34, 34]) w.add(at(new THREE.Mesh(new THREE.BoxGeometry(s.DW, 10, 3), lam("#e8e4da")), 0, 133, z));
  for (let k = -3; k <= 3; k++) {
    w.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(14, 160, 60), lam("#c9c4b8"))), k * 90 + 45, 80, 0));
    w.add(at(new THREE.Mesh(new THREE.BoxGeometry(70, 70, 4), lam("#3a5a7a")), k * 90, 60, 26));
  }
  for (let k = -s.DW / 2 + 40; k <= s.DW / 2 - 40; k += 120) w.add(at(new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 40, 6), lam("#2f3b45")), k, 150, 30));
  w.position.set(s.mx, 0, s.dy); add(w);
  // garden: flower beds, lawns and fountains
  const flowers = ["#d6362b", "#f2c12e", "#e07ab0", "#ffffff", "#9b59b6"];
  s.beds.forEach(([x, z], i) => {
    const b = new THREE.Group();
    b.add(at(new THREE.Mesh(new THREE.BoxGeometry(170, 6, 90), lam("#7a5230")), 0, 3, 0));
    for (let k = 0; k < 24; k++) b.add(at(new THREE.Mesh(new THREE.SphereGeometry(6, 6, 4), lam(flowers[(i + k) % flowers.length])), -75 + (k % 8) * 21, 10, -30 + Math.floor(k / 8) * 30));
    b.position.set(x, 0, z); add(b);
  });
  for (const [x, z] of s.fountains) {
    const f = new THREE.Group();
    f.add(at(SH(new THREE.Mesh(new THREE.CylinderGeometry(40, 42, 14, 24), conc)), 0, 7, 0));
    f.add(at(new THREE.Mesh(new THREE.CylinderGeometry(36, 36, 2, 24), lam("#4b9cbf")), 0, 14.5, 0));
    f.add(at(new THREE.Mesh(new THREE.CylinderGeometry(4, 6, 40, 10), conc), 0, 34, 0));
    const spray = new THREE.Mesh(new THREE.ConeGeometry(16, 46, 14, 1, true), new THREE.MeshBasicMaterial({ color: "#dff6ff", transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })); spray.position.y = 64; spray.rotation.x = Math.PI; f.add(spray);
    f.position.set(x, 0, z); add(f);
  }
}
// a village church: white walls, a tall front gable with a cross, a small bell tower
function vchurch(s, add, ctx) {
  const g = new THREE.Group(), white = lam("#f6f3ea");
  g.add(at(blockBox(150, 10, 110, ctx.laterite), 0, 5, 0));
  g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(130, 120, 90), white)), 0, 70, 0));
  const r = ridge(140, 120, 60, ctx.tileMat); r.position.y = 130; g.add(r);
  const front = new THREE.Group();
  front.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(10, 170, 96), white)), 0, 95, 0));
  for (const [y, w] of [[188, 70], [206, 40]]) front.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(10, 20, w), white)), 0, y, 0));
  front.add(at(new THREE.Mesh(new THREE.BoxGeometry(8, 34, 5), gold), 0, 236, 0)); front.add(at(new THREE.Mesh(new THREE.BoxGeometry(8, 5, 20), gold), 0, 242, 0));
  front.add(at(new THREE.Mesh(new THREE.BoxGeometry(2, 70, 34), lam("#5a3820")), 6, 45, 0));
  { const win = at(new THREE.Mesh(new THREE.CircleGeometry(14, 16), lam("#3a5a7a")), 6, 140, 0); win.rotation.y = Math.PI / 2; front.add(win); }
  front.position.x = 70; g.add(front);
  g.rotation.y = -s.face; g.position.set(s.x, 0, s.y); add(g);
}
// a village mosque: white hall, a green dome and two slim minarets
function mosque(s, add, ctx) {
  const g = new THREE.Group(), white = lam("#f6f3ea"), green = lam("#2e8b57");
  g.add(at(blockBox(150, 10, 120, ctx.laterite), 0, 5, 0));
  g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(120, 110, 100), white)), 0, 65, 0));
  g.add(at(SH(new THREE.Mesh(new THREE.CylinderGeometry(34, 38, 20, 20), white)), 0, 130, 0));
  const dome = SH(new THREE.Mesh(new THREE.SphereGeometry(36, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), green)); dome.position.y = 140; g.add(dome);
  g.add(at(new THREE.Mesh(new THREE.ConeGeometry(4, 22, 8), gold), 0, 186, 0));
  for (const z of [-52, 52]) {
    g.add(at(SH(new THREE.Mesh(new THREE.CylinderGeometry(7, 9, 210, 10), white)), 58, 105, z));
    g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 8, 10), green), 58, 170, z));
    g.add(at(new THREE.Mesh(new THREE.ConeGeometry(9, 24, 10), green), 58, 222, z));
  }
  for (const z of [-30, 0, 30]) g.add(at(new THREE.Mesh(new THREE.BoxGeometry(2, 50, 18), lam("#2e5a3e")), 61, 45, z));
  g.rotation.y = -s.face; g.position.set(s.x, 0, s.y); add(g);
}
export function buildSites(sites, add, ctx) {
  for (const s of sites || []) {
    if (s.type === "fort") squareFort(s, add, ctx);
    else if (s.type === "roundfort") roundFort(s, add, ctx);
    else if (s.type === "padmanabha") padmanabha(s, add, ctx);
    else if (s.type === "church") church(s, add, ctx);
    else if (s.type === "vchurch") vchurch(s, add, ctx);
    else if (s.type === "mosque") mosque(s, add, ctx);
    else if (s.type === "palace") palace(s, add, ctx);
    else if (s.type === "guruvayur") guruvayur(s, add, ctx);
    else if (s.type === "kovalam") kovalam(s, add, ctx);
    else if (s.type === "dam") dam(s, add, ctx);
    else if (s.type === "smalltemple") { add(squareShrine(s.x, s.y, s.s, ctx)); add(deepasthambham(s.x + Math.cos(s.face) * 90, s.y + Math.sin(s.face) * 90)); }
  }
}

// "Welcome to Kerala" at Walayar: two tall Kerala-style pillars with tiled caps, an arch with
// the board, and a pair of iron gates that swing open when you arrive.
export function buildWelcome(W, ctx) {
  const g = new THREE.Group();
  const half = W.w / 2 + 40, H = 260;
  const white = lam("#f4efe2");
  for (const sd of [-1, 1]) {
    const p = new THREE.Group();
    p.add(at(blockBox(54, 30, 54, ctx.laterite), 0, 15, 0));
    p.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(44, H, 44), white)), 0, 30 + H / 2, 0));
    for (const y of [80, 160, 240]) p.add(at(new THREE.Mesh(new THREE.BoxGeometry(48, 8, 48), lam("#b5653f")), 0, y, 0));
    const cap = hip(70, 70, 40, ctx.tileMat); cap.position.y = 30 + H + 20; p.add(cap);
    const k = kalasham(30 + H + 40); k.children.forEach((c) => (c.material = gold)); p.add(k);
    p.position.set(0, 0, sd * half); g.add(p);
  }
  // the arch beam and the board, readable from both sides
  g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(30, 26, half * 2), lam("#8b2f24"))), 0, 30 + H - 30, 0));
  const c = document.createElement("canvas"); c.width = 1024; c.height = 256;
  const x2 = c.getContext("2d");
  const grd = x2.createLinearGradient(0, 0, 0, 256); grd.addColorStop(0, "#1f6f4a"); grd.addColorStop(1, "#0f3d29"); x2.fillStyle = grd; x2.fillRect(0, 0, 1024, 256);
  x2.strokeStyle = "#e6bf5a"; x2.lineWidth = 14; x2.strokeRect(8, 8, 1008, 240);
  x2.textAlign = "center"; x2.fillStyle = "#f3d98a"; x2.font = "bold 74px 'Noto Sans Malayalam', sans-serif"; x2.fillText("കേരളത്തിലേക്ക് സ്വാഗതം", 512, 108);
  x2.fillStyle = "#ffffff"; x2.font = "bold 58px sans-serif"; x2.fillText("WELCOME TO KERALA · GOD'S OWN COUNTRY", 512, 196, 980);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(half * 2 - 40, (half * 2 - 40) / 4), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
  board.rotation.y = Math.PI / 2; board.position.set(0, 30 + H - 30 - 50 - (half * 2 - 40) / 8 + 26, 0); g.add(board);
  // two iron gate leaves hinged at the pillars
  const leaves = [];
  for (const sd of [-1, 1]) {
    const hinge = new THREE.Group(); hinge.position.set(0, 0, sd * (half - 22));
    const len = half - 22, leaf = new THREE.Group();
    for (let i = 0; i <= 10; i++) leaf.add(at(new THREE.Mesh(new THREE.BoxGeometry(3, 110, 3), lam("#2b2b2b")), 0, 60, -sd * (i / 10) * len));
    for (const y of [12, 60, 112]) leaf.add(at(new THREE.Mesh(new THREE.BoxGeometry(4, 5, len), lam("#c9962b")), 0, y, -sd * len / 2));
    hinge.add(leaf); g.add(hinge); leaves.push({ hinge, sd });
  }
  g.rotation.y = -Math.atan2(W.hy, W.hx);
  g.position.set(W.x, ctx.gy, W.y);
  return { group: g, leaves, open: 0 };
}
export function tickWelcome(st, dt, near) {
  if (near) st.open = Math.min(1, st.open + dt * 0.5);
  const a = st.open * st.open * (3 - 2 * st.open) * 1.6;
  for (const L of st.leaves) L.hinge.rotation.y = -L.sd * a;   // swing inward, into Kerala
}

// a cricket ground (oval outfield, the pitch, stumps, sight screens and a small pavilion) or a
// football ground (striped grass, lines, goals with nets, a little gallery)
export function buildGround(G, ctx) {
  const g = new THREE.Group();
  const grass = lam("#4f9a3c"), grass2 = lam("#5aa845"), white = lam("#f4f4ef");
  if (G.type === "cricket") {
    const field = new THREE.Mesh(new THREE.CircleGeometry(1, 64), grass2); field.scale.set(G.w / 2, G.h / 2, 1); field.rotation.x = -Math.PI / 2; field.position.y = 1.5; g.add(field);
    const rope = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 64), white); rope.scale.set(G.w / 2, G.h / 2, 1); rope.rotation.x = -Math.PI / 2; rope.position.y = 1.8; g.add(rope);
    g.add(at(new THREE.Mesh(new THREE.BoxGeometry(44, 1, 200), lam("#c9b48f")), 0, 1.9, 0));
    for (const z of [-90, 90]) for (const x of [-6, 0, 6]) g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 28, 6), lam("#f2e3b5")), x, 15, z));
    for (const z of [-1, 1]) g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(120, 70, 6), white)), 0, 35, z * (G.h / 2 + 30)));
    const pav = new THREE.Group();
    pav.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(200, 90, 90), lam("#f1e4c4"))), 0, 45, 0));
    const r = hip(240, 130, 50, ctx.tileMat); r.position.y = 90 + 25; pav.add(r);
    for (let k = 0; k < 4; k++) pav.add(at(new THREE.Mesh(new THREE.BoxGeometry(210, 8, 20), lam("#9a958b")), 0, 6 + k * 10, 55 + k * 18));
    pav.position.set(G.w / 2 + 120, 0, 0); pav.rotation.y = Math.PI / 2; g.add(pav);
  } else {
    for (let k = 0; k < 10; k++) g.add(at(new THREE.Mesh(new THREE.BoxGeometry(G.w / 10, 1, G.h), k % 2 ? grass : grass2), -G.w / 2 + G.w / 20 + k * G.w / 10, 1.5, 0));
    const line = (x, z, w, d) => g.add(at(new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, d), white), x, 2.2, z));
    line(0, -G.h / 2, G.w, 4); line(0, G.h / 2, G.w, 4); line(-G.w / 2, 0, 4, G.h); line(G.w / 2, 0, 4, G.h); line(0, 0, 4, G.h);
    const circ = new THREE.Mesh(new THREE.RingGeometry(78, 82, 48), white); circ.rotation.x = -Math.PI / 2; circ.position.y = 2.3; g.add(circ);
    for (const sx of [-1, 1]) {
      line(sx * (G.w / 2 - 80), 0, 4, 300); line(sx * (G.w / 2 - 40), -150, 80, 4); line(sx * (G.w / 2 - 40), 150, 80, 4);
      const goal = new THREE.Group();
      for (const z of [-60, 60]) goal.add(at(new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 80, 8), white), 0, 40, z));
      goal.add(at(new THREE.Mesh(new THREE.BoxGeometry(5, 5, 124), white), 0, 80, 0));
      const net = new THREE.Mesh(new THREE.BoxGeometry(40, 80, 120), new THREE.MeshLambertMaterial({ color: "#ffffff", transparent: true, opacity: 0.25, wireframe: true }));
      net.position.set(sx * 20, 40, 0); goal.add(net);
      goal.position.set(sx * G.w / 2, 0, 0); g.add(goal);
    }
    for (let k = 0; k < 4; k++) g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(G.w * 0.6, 10, 22), lam(k % 2 ? "#9a958b" : "#b8b2a4"))), 0, 6 + k * 12, -(G.h / 2 + 40 + k * 22)));
  }
  g.position.set(G.x, ctx.gy, G.y);
  return g;
}
// a wooden beach chair (sit on it with E)
export function buildChair(c, gy) {
  const g = new THREE.Group(), wood = lam("#a0703a"), cloth = lam(["#d6362b", "#2f7fd0", "#f2c12e", "#3fae4a"][Math.abs(Math.round(c.y / 70)) % 4]);
  for (const [x, z] of [[-14, -11], [14, -11], [-14, 11], [14, 11]]) g.add(at(new THREE.Mesh(new THREE.BoxGeometry(3, 18, 3), wood), x, 9, z));
  g.add(at(new THREE.Mesh(new THREE.BoxGeometry(32, 3, 26), cloth), 0, 19, 0));
  const back = new THREE.Mesh(new THREE.BoxGeometry(3, 34, 26), cloth); back.position.set(-15, 34, 0); back.rotation.z = -0.35; g.add(back);
  for (const z of [-13, 13]) g.add(at(new THREE.Mesh(new THREE.BoxGeometry(26, 3, 3), wood), 0, 28, z));
  g.rotation.y = -c.a; g.position.set(c.x, gy, c.y);
  return g;
}
