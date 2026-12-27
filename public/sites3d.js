/* Famous places built in full: Palakkad Fort, St. Angelo Fort and Bekal Fort (stone walls with
   battlements, round bastions, arched gates, moats with bridges, cannons, the Bekal observation
   tower) and the Sree Padmanabhaswamy temple (the seven-tier gopuram, granite corridors, golden
   sreekovil and the Padmatheertham tank). */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { hip, kalasham, squareShrine, deepasthambham } from "./thrissur3d.js";

const mats = new Map();
const lam = (c) => { if (!mats.has(c)) { const m = new THREE.MeshLambertMaterial({ color: c }); m.userData.shared = true; mats.set(c, m); } return mats.get(c); };
const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
const SH = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
const gold = new THREE.MeshPhongMaterial({ color: "#d9a838", specular: "#fff1c0", shininess: 90 }); gold.userData.shared = true;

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
    g.position.set(x, 0, z); add(g);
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
  sk.position.set(s.cx - 45, 0, s.cy); add(sk);
  add(deepasthambham(s.cx + 120, s.cy));
  // Padmatheertham: stepped stone banks round the tank
  const [tx, tz, tw, td] = s.tank;
  for (let k = 0; k < 3; k++) {
    const o = 14 + k * 14, hh = 6 + k * 6;
    for (const [x, z, w, d] of [[tx + tw / 2, tz - o / 2, tw + o * 2, o], [tx + tw / 2, tz + td + o / 2, tw + o * 2, o], [tx - o / 2, tz + td / 2, o, td], [tx + tw + o / 2, tz + td / 2, o, td]]) add(at(blockBox(w, hh, d, m), x, hh / 2, z));
  }
}
export function buildSites(sites, add, ctx) {
  for (const s of sites || []) {
    if (s.type === "fort") squareFort(s, add, ctx);
    else if (s.type === "roundfort") roundFort(s, add, ctx);
    else if (s.type === "padmanabha") padmanabha(s, add, ctx);
    else if (s.type === "smalltemple") { add(squareShrine(s.x, s.y, s.s, ctx)); add(deepasthambham(s.x + Math.cos(s.face) * 90, s.y + Math.sin(s.face) * 90)); }
  }
}
