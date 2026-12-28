/* Kerala's rivers: moving water between sandy banks, boulders in the upper reaches, country boats,
   and a bridge wherever a road or the railway crosses. Also the forest on the mountains. */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { waterMaterial } from "./realism3d.js";
import { surface } from "./surface3d.js";
import { fishingBoat } from "./places3d.js";
import { lam, tex } from "./station3d.js";

const isTouch = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
const seeded = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const share = (m) => { m.userData.shared = true; return m; };
let rockGeo = null, rockMat = null;
export function boulder() { if (!rockGeo) { rockGeo = new THREE.IcosahedronGeometry(1, 2); const p = rockGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.82 + 0.16 * Math.sin(x * 4.1 + z * 2.3) * Math.cos(y * 3.7 + x) + 0.09 * Math.sin(z * 7 + y * 5); p.setXYZ(i, x * k, y * k * 0.72, z * k); } rockGeo.computeVertexNormals(); rockGeo.userData.shared = true; rockMat = share(surface(new THREE.MeshLambertMaterial({ color: "#8d867a" }), "rock", { size: 130, k: 0.8 })); } return [rockGeo, rockMat]; }

export function buildRivers(map, { add, dyn, SK }) {
  const wm = waterMaterial("#27564c", { opacity: 0.88, rx: 1, ry: 1, flow: [0.0, -0.05] }), wu = waterMaterial("#4a7f78", { opacity: 0.86, rx: 1, ry: 1, flow: [0, -0.16] }), pieces = []; wm.userData.shared = wu.userData.shared = false;
  map.rivers.forEach((R, ri) => {
    const rnd = seeded(31 + ri * 97), P = R.P, n = P.length; let dist = 0; const V = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; if (i) dist += Math.hypot(p.x - P[i - 1].x, p.y - P[i - 1].y); return { ...p, nx: -(b.y - a.y) / l, ny: (b.x - a.x) / l, s: dist }; });
    for (let i0 = 0; i0 < n - 1; i0 += 12) {
      const i1 = Math.min(n - 1, i0 + 12), g = new THREE.Group(), o = V[(i0 + i1) >> 1], pos = [], uv = [], idx = [], C = 6; g.position.set(o.x, 0, o.y);
      for (let i = i0; i <= i1; i++) { const p = V[i], w = p.hw + 9; for (let c = 0; c <= C; c++) { const u = (c / C) * 2 - 1; pos.push(p.x + p.nx * w * u - o.x, p.z + 1.5, p.y + p.ny * w * u - o.y); uv.push(u * w / 150, p.s / 150); } }
      for (let i = 0; i < i1 - i0; i++) for (let c = 0; c < C; c++) { const a = i * (C + 1) + c, b = a + 1, d = a + C + 1, e = d + 1; idx.push(a, d, b, b, d, e); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals(); if (geo.attributes.normal.getY(0) < 0) { for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; } geo.setIndex(idx); geo.computeVertexNormals(); }
      const w = new THREE.Mesh(geo, R.up ? wu : wm); w.receiveShadow = true; g.add(w);
      // boulders: many in the hills and under the falls, a few on the lower banks
      const wild = R.up ? 1 : R.name === "Chalakudy" ? Math.exp(-i0 / 16) : 0.28 * Math.exp(-i0 / 22), L = []; const [rg, rm] = boulder();
      const N = Math.round((isTouch ? 16 : 34) * wild); for (let k = 0; k < N; k++) { const i = i0 + Math.floor(rnd() * (i1 - i0)), p = V[i], side = rnd() < 0.5 ? -1 : 1, u = side * (rnd() < 0.55 ? 0.8 + rnd() * 0.35 : rnd() * 0.75), x = p.x + p.nx * p.hw * u, y = p.y + p.ny * p.hw * u; if (map.falls && Math.hypot(x - map.falls.x, y - map.falls.y) < 200) continue; if (SK.deckAt(map, x, y)) continue; L.push([x, y, 16 + rnd() * rnd() * 62, rnd() * 6.3, SK.heightAt(map, x, y, true)]); }
      if (L.length) { const im = new THREE.InstancedMesh(rg, rm, L.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), t = new THREE.Vector3(); L.forEach(([x, y, r, a, h], k) => { e.set(a * 0.2, a, a * 0.13); q.setFromEuler(e); s.set(r, r * 0.9, r * (0.8 + a * 0.08)); t.set(x - o.x, Math.max(h, V[i0].z - 24) + r * 0.2, y - o.y); im.setMatrixAt(k, m.compose(t, q, s)); }); im.computeBoundingSphere(); im.castShadow = !isTouch; im.receiveShadow = true; g.add(im); }
      // a country boat pulled up at the bank here and there
      if (!R.up && i0 > n * 0.35 && rnd() < 0.55) { const p = V[(i0 + 5) % n], sd = rnd() < 0.5 ? -1 : 1, b = fishingBoat(["#1f6fae", "#2a7a4b", "#7a4a26", "#a8322a"][Math.floor(rnd() * 4)]), x = p.x + p.nx * (p.hw - 26) * sd, y = p.y + p.ny * (p.hw - 26) * sd; if (!SK.deckAt(map, x, y)) { b.scale.multiplyScalar(0.8); b.position.set(x - o.x, p.z + 3, y - o.y); b.rotation.y = -Math.atan2(p.nx, -p.ny) + 0.15; g.add(b); } }
      g.traverse((q) => { q.userData.keep = true; }); dyn(g); pieces.push({ g, x: o.x, y: o.y });
    }
  });
  // ---- bridges
  const conc = tex("#cfcbc0", "concrete", 110), wall = tex("#ddd8cb", "plaster", 120, { stain: 1 }), steel = lam("#8a4a33"), grey = lam("#7f868a");
  for (const b of map.bridges) {
    const o = b.pts[b.pts.length >> 1], G = new THREE.Group(), n = b.pts.length; G.position.set(o[0], 0, o[1]); let s = 0; const V = b.pts.map(([x, y], i) => { const a = b.pts[Math.max(0, i - 1)], c = b.pts[Math.min(n - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; if (i) s += Math.hypot(x - b.pts[i - 1][0], y - b.pts[i - 1][1]); return { x: x - o[0], z: y - o[1], nx: -(c[1] - a[1]) / l, nz: (c[0] - a[0]) / l, a: Math.atan2(c[1] - a[1], c[0] - a[0]), s }; }), hw = b.w / 2 - 4, len = s;
    const sweep = (sec, m) => { const pos = [], idx = [], W = sec.length; for (const v of V) for (const [u, y] of sec) { const yy = typeof y === "function" ? y(v.s) : y; pos.push(v.x + v.nx * u, yy, v.z + v.nz * u); } for (let i = 0; i < n - 1; i++) for (let k = 0; k < W - 1; k++) { const a = i * W + k, c = a + W; idx.push(a, c, a + 1, a + 1, c, c + 1); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const t = g.toNonIndexed(); t.computeVertexNormals(); t.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(t.attributes.position.count * 2), 2)); const q = new THREE.Mesh(t, m); q.castShadow = !isTouch; q.receiveShadow = true; G.add(q); };
    const boxAt = (v, u, y, w, h, d, m, rz = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(v.x + v.nx * u, y, v.z + v.nz * u); q.rotation.set(0, -v.a, rz, "YXZ"); q.castShadow = !isTouch; q.receiveShadow = true; G.add(q); };
    sweep([[hw, 0.6], [hw, -16], [hw * 0.8, -30], [-hw * 0.8, -30], [-hw, -16], [-hw, 0.6], [hw, 0.6]], conc);
    for (let i = 3; i < n - 2; i += 6) { const v = V[i]; boxAt(v, 0, -36, 26, 14, b.w * 0.9, conc); for (const u of b.w > 130 ? [-0.3, 0, 0.3] : [-0.28, 0.28]) { const q = new THREE.Mesh(new THREE.CylinderGeometry(11, 13, 120, 12), conc); q.position.set(v.x + v.nx * u * b.w, -96, v.z + v.nz * u * b.w); q.castShadow = !isTouch; G.add(q); } }
    if (b.kind === "rail") { // steel girders with diagonals on both sides
      for (const e of [-1, 1]) { const u = e * (hw - 3); for (const y of [16, 150]) sweep([[u + 4, y + 5], [u + 4, y - 5], [u - 4, y - 5], [u - 4, y + 5], [u + 4, y + 5]], steel); for (let i = 1; i < n - 1; i += 2) { boxAt(V[i], u, 83, 6, 134, 6, steel); if (i + 2 < n) boxAt(V[i + 1], u, 83, Math.hypot(80, 134), 5, 5, steel, (i % 4 === 1 ? 1 : -1) * Math.atan2(134, 80)); } } for (let i = 1; i < n - 1; i += 4) boxAt(V[i], 0, 152, 6, 6, hw * 2, steel);
    } else {
      for (const e of [-1, 1]) { const u = e * (hw - 3); sweep([[u + 3, 6], [u + 3, 1], [u - 3, 1], [u - 3, 6], [u + 3, 6]], wall); sweep([[u + 3.4, 32], [u + 3.4, 26], [u - 3.4, 26], [u - 3.4, 32], [u + 3.4, 32]], wall); for (let i = 0; i < n; i++) boxAt(V[i], u, 16, 5, 30, 5, wall);
        if (len > 330) { // bow-string arches, like the old bridge at Aluva
          const S = len > 900 ? Math.round(len / 420) : 1, f = (s0) => { const t = (s0 / len * S) % 1; return 8 + 118 * 4 * t * (1 - t); }; sweep([[u + 6, (q) => f(q) + 8], [u + 6, (q) => f(q) - 8], [u - 6, (q) => f(q) - 8], [u - 6, (q) => f(q) + 8], [u + 6, (q) => f(q) + 8]], wall); for (let i = 1; i < n - 1; i += 2) { const h = f(V[i].s); if (h > 44) boxAt(V[i], u, h / 2, 4, h, 4, wall); } } }
      if (!isTouch || b.kind === "hw") for (let i = 4; i < n - 3; i += 8) for (const e of [-1, 1]) { boxAt(V[i], e * (hw - 3), 90, 3, 130, 3, grey); boxAt(V[i], e * (hw - 16), 154, 5, 3, 26, lam("#fdfcf2")); }
    }
    add(G);
  }
  return pieces;
}
export function tickRivers(pieces, me) { for (const p of pieces || []) p.g.visible = Math.hypot(p.x - me.x, p.y - me.y) < (isTouch ? 5200 : 8500); }

// ---- forest on high ground: the trees of one square of terrain, as a few instanced clumps of leaves
let trunkG = null;
export function forest(map, SK, cx, cz, SIZE, blocked, F) {
  const rnd = seeded(((cx * 7349 + cz * 9151) % 99991) + 3), L = [], N = isTouch ? 80 : 190;
  for (let i = 0; i < N; i++) { const x = (cx + rnd()) * SIZE, z = (cz + rnd()) * SIZE, h = SK.heightAt(map, x, z), a = rnd(), b = rnd(), s = rnd(); if (h < 150 || a > 0.3 + h / 800 || L.length >= (isTouch ? 30 : 84)) continue; const sl = Math.hypot(SK.heightAt(map, x + 30, z) - h, SK.heightAt(map, x, z + 30) - h) / 30; if (sl > 1.3 || (h > 1700 && b < 0.75)) continue; const r = SK.riverAt(map, x, z); if (r && r.e < 70) continue; if (map.falls && Math.abs(x - map.falls.x) < 600 && z > map.falls.y - 420 && z < map.falls.y + 60) continue; if (blocked && blocked(x, z)) continue; L.push([x, z, h, 0.75 + s * 0.7, Math.floor(b * 4), a * 17]); }
  if (!L.length) return null; if (!trunkG) { trunkG = new THREE.CylinderGeometry(4, 9, 260, 7, 1, true); trunkG.translate(0, 110, 0); { const u = trunkG.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, u.getY(i) * 5); } trunkG.userData.shared = true; }
  const g = new THREE.Group(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), t = new THREE.Vector3(), c = new THREE.Color(), ox = (cx + 0.5) * SIZE, oz = (cz + 0.5) * SIZE; g.position.set(ox, 0, oz);
  const tr = new THREE.InstancedMesh(trunkG, F.bark, L.length); L.forEach(([x, z, h, k, v, a], i) => { e.set(0.05 * Math.sin(a * 3), a, 0.05 * Math.cos(a * 5)); q.setFromEuler(e); tr.setMatrixAt(i, m.compose(t.set(x - ox, h - 8, z - oz), q, s.set(k, k, k))); }); g.add(tr);
  const per = isTouch ? 2 : 4; for (let v = 0; v < 2; v++) { const cr = new THREE.InstancedMesh(F.blobs[v + 1], F.mango[v], L.length * per / 2); let n = 0; for (const [x, z, h, k, , a] of L) for (let j = 0; j < per / 2; j++) { const an = a * 2 + (j * 2 + v) * 2.4, d = 44 * k, r = (isTouch ? 104 : 82) * k * (0.85 + 0.3 * ((a * 7 + j) % 1)); e.set(0, an, 0); q.setFromEuler(e); cr.setMatrixAt(n, m.compose(t.set(x - ox + Math.cos(an) * d, h + (205 + ((j * 2 + v) % 3) * 36) * k, z - oz + Math.sin(an) * d), q, s.set(r, r * 0.8, r))); c.setHSL(0.22 + (a % 1) * 0.1, 0.35, 0.42 + ((a * 5) % 1) * 0.28); cr.setColorAt(n++, c); } g.add(cr); }
  for (const o of g.children) { o.castShadow = !isTouch && o !== tr; o.receiveShadow = !isTouch; o.computeBoundingSphere(); o.userData.keep = o.userData.noRay = true; } g.userData.keep = true; return g;
}

// ---- flyovers: the ramp walls, the deck on its piers, parapets and lamps, and the road on top
export function buildFlyovers(map, { add, SK, ribbons }) {
  const conc = tex("#c6c3ba", "concrete", 110), wall = tex("#dedace", "plaster", 120, { stain: 1 }), grey = lam("#7f868a"), white = lam("#fdfcf2");
  for (const f of map.flyovers || []) {
    const V0 = f.V, hgt = (s) => { const t = Math.max(0, Math.min(1, Math.min(s, f.L - s) / f.ramp)); return f.H * t * t * (3 - 2 * t); }, hw = f.hw;
    for (let i0 = 0; i0 < V0.length - 1; i0 += 24) {          // in pieces, so far ones can be left out
      const V = V0.slice(i0, i0 + 25), o = V[V.length >> 1], G = new THREE.Group(), n = V.length; G.position.set(o.x, 0, o.y);
      const sweep = (sec, m) => { const pos = [], idx = [], W = sec.length; for (const v of V) for (const [u, y] of sec) pos.push(v.x + v.nx * u - o.x, y(v.s), v.y + v.ny * u - o.y); for (let i = 0; i < n - 1; i++) for (let k = 0; k < W - 1; k++) { const a = i * W + k, c = a + W; idx.push(a, c, a + 1, a + 1, c, c + 1); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const t = g.toNonIndexed(); t.computeVertexNormals(); t.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(t.attributes.position.count * 2), 2)); const q = new THREE.Mesh(t, m); q.castShadow = !isTouch; q.receiveShadow = true; G.add(q); };
      const top = (s) => hgt(s) + 0.4, low = (d) => (s) => (hgt(s) < 118 ? -3 : hgt(s) - d);
      sweep([[hw, top], [hw, low(20)], [hw * 0.72, low(34)], [-hw * 0.72, low(34)], [-hw, low(20)], [-hw, top], [hw, top]], conc);
      for (const e of [-1, 1]) { const u = e * (hw - 4), y = (d) => (s) => hgt(s) + d; sweep([[u + 4, y(27)], [u + 4, y(0)], [u - 5, y(0)], [u - 3, y(27)], [u + 4, y(27)]], wall); }
      for (let i = 0; i < n - 1; i += 6) { const v = V[i], h = hgt(v.s); if (h < 14) continue; for (const e of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.6, 150, 6), grey); p.position.set(v.x + v.nx * e * (hw - 4) - o.x, h + 96, v.y + v.ny * e * (hw - 4) - o.y); G.add(p); const a = new THREE.Mesh(new THREE.BoxGeometry(5, 3, 30), white); a.position.set(v.x + v.nx * e * (hw - 18) - o.x, h + 170, v.y + v.ny * e * (hw - 18) - o.y); a.rotation.y = -Math.atan2(-v.nx, v.ny); G.add(a); } }
      add(G);
    }
    for (const [x, y, s] of f.piers) { const h = hgt(s), v = V0.reduce((a, b) => (Math.abs(b.s - s) < Math.abs(a.s - s) ? b : a)), G = new THREE.Group(); G.position.set(x, 0, y); G.rotation.y = -Math.atan2(-v.nx, v.ny); const c = new THREE.Mesh(new THREE.CylinderGeometry(17, 18, h - 56, 18), conc); c.position.y = (h - 56) / 2; const cap = new THREE.CylinderGeometry(1, 0.32, 30, 4, 1); cap.rotateY(Math.PI / 4); cap.scale(28, 1, hw * 1.12); const k = new THREE.Mesh(cap, conc); k.position.y = h - 46; const band = new THREE.Mesh(new THREE.CylinderGeometry(19, 19, 34, 18), lam("#e8c21c")); band.position.y = 17; for (const q of [c, k, band]) { q.castShadow = !isTouch; q.receiveShadow = true; G.add(q); } add(G); }
    for (const r of ribbons([{ w: hw * 2 - 18, pts: V0.map((v) => [v.x, v.y]), kind: hw > 100 ? "deck" : "hw" }], (x, z) => { const q = SK.flyAt(map, x, z); return q ? q.h : 0; })) { r.userData.fixY = true; add(r); }
  }
}
// low bushes down the middle of the wide highways
export function medians(map, SK, F, add, chunks) {
  const B = new Map(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), t = new THREE.Vector3(), c = new THREE.Color(), rnd = seeded(77), STEP = isTouch ? 105 : 58, pil = map.rects.filter((r) => r.pillar), near = new Set(pil.map((r) => Math.round(r.x / 60) + "," + Math.round(r.y / 60))), rail = new Set((map.railway || []).flatMap(([x, y]) => [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => (Math.round(x / 150) + a) + "," + (Math.round(y / 150) + b)))));
  for (const P of map.paths) { if (P.w < 250) continue; let acc = 0; for (let i = 0; i < P.pts.length - 1; i++) { const [x1, y1] = P.pts[i], [x2, y2] = P.pts[i + 1], L = Math.hypot(x2 - x1, y2 - y1); for (; acc < L; acc += STEP) { const x = x1 + (x2 - x1) * acc / L, y = y1 + (y2 - y1) * acc / L; if (SK.flyAt(map, x, y) || SK.deckAt(map, x, y) || near.has(Math.round(x / 60) + "," + Math.round(y / 60)) || rail.has(Math.round(x / 150) + "," + Math.round(y / 150))) continue; const k = Math.floor(x / 3000) * 1000 + Math.floor(y / 3000); if (!B.has(k)) B.set(k, []); B.get(k).push([x, y, rnd()]); } acc -= L; } }
  for (const L of B.values()) { const im = new THREE.InstancedMesh(F.blobs[0], F.mango[0], L.length); let cx = 0, cz = 0; L.forEach(([x, y, r], i) => { e.set(0, r * 6.3, 0); q.setFromEuler(e); const z = 13 + r * 8; im.setMatrixAt(i, m.compose(t.set(x, 10 + r * 5, y), q, s.set(z, z, z))); c.setHSL(r > 0.8 ? 0.93 : 0.24 + r * 0.05, r > 0.8 ? 0.5 : 0.35, 0.5 + r * 0.2); im.setColorAt(i, c); cx += x; cz += y; }); cx /= L.length; cz /= L.length; im.computeBoundingSphere(); im.receiveShadow = !isTouch; add(im); chunks.push({ mesh: im, x: cx, z: cz, r: 2250, lim: isTouch ? 2400 : 4200 }); }
}

// ---- railway level crossings: striped booms, warning lamps, a gatekeeper's cabin and planks between the rails
export function buildGates(map, { add, dyn }) {
  const red = lam("#c8261d"), white = lam("#f4f2ea"), post = lam("#e9c21d"), dark = lam("#24282b"), wall = tex("#f0dfae", "plaster", 110, { stain: 1 }), roof = lam("#8c3626"), out = [];
  for (const g of map.crossings) {
    const G = new THREE.Group(), D = new THREE.Group(), booms = [], lamps = []; for (const q of [G, D]) { q.position.set(g.x, 0, g.y); q.rotation.y = -Math.atan2(g.n, g.c); }
    const B = (p, w, h, d, m, x, y, z) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.castShadow = !isTouch; q.receiveShadow = true; p.add(q); return q; };
    const two = g.w > 200, len = two ? g.w / 2 + 6 : g.w + 14;
    for (const e of [-1, 1]) { for (const s of two ? [-1, 1] : [e]) {
        const z = s * (g.w / 2 + 14); B(G, 16, 46, 16, post, e * g.d, 23, z); B(G, 9, 110, 9, dark, e * (g.d + 16), 55, z + s * 6); B(G, 5, 20, 46, dark, e * (g.d + 16), 104, z + s * 6);
        for (const o of [-13, 13]) { const l = new THREE.Mesh(new THREE.SphereGeometry(6.5, 10, 8), new THREE.MeshBasicMaterial({ color: "#3a0c08" })); l.position.set(e * (g.d + 20), 104, z + s * 6 + o); D.add(l); lamps.push([l, o > 0 ? 1 : 0]); }
        const arm = new THREE.Group(); arm.position.set(e * g.d, 40, z); const N = Math.max(4, Math.round(len / 26)); const parts = [[], []]; for (let k = 0; k < N; k++) { const b = new THREE.BoxGeometry(5, 7, len / N); b.translate(0, 0, -s * (k + 0.5) * len / N); parts[k % 2].push(b); } for (const [i, m] of [[0, red], [1, white]]) { const q = new THREE.Mesh(mergeGeometries(parts[i], false), m); q.castShadow = !isTouch; arm.add(q); } B(arm, 14, 16, 26, dark, 0, 0, s * 16); D.add(arm); booms.push([arm, s]); } }
    // planks over the sleepers, and the gatekeeper's cabin
    B(G, 206, 5, g.w, tex("#5a5752", "concrete", 80), 0, 4, 0); const cx = g.d + 70, cz = g.w / 2 + 120; B(G, 84, 92, 74, wall, cx, 46, cz); B(G, 104, 6, 94, roof, cx, 95, cz); B(G, 26, 60, 2, dark, cx, 30, cz - 37.6); for (const o of [-1, 1]) B(G, 2, 26, 30, dark, cx + o * 42.4, 56, cz);
    add(G); D.traverse((o) => { o.userData.keep = true; }); dyn(D); out.push({ g, D, booms, lamps, a: 1 });
  }
  return out;
}
let dingAt = 0;
export function tickGates(list, sec, me, dt, ding) {
  for (const L of list || []) {
    const d = Math.hypot(L.g.x - me.x, L.g.y - me.y); L.D.visible = d < (isTouch ? 2600 : 4500); if (!L.D.visible) continue;
    const want = L.g.shut ? 0 : 1, st = Math.min(3, Math.max(0, sec - (L.t || sec))) * 0.45; void dt; L.t = sec; L.a += Math.max(-st, Math.min(st, want - L.a)); for (const [b, s] of L.booms) b.rotation.x = s * L.a * 1.36;
    const on = L.g.shut ? Math.floor(sec * 2.4) % 2 : -1; for (const [l, k] of L.lamps) l.material.color.set(on === k ? "#ff3322" : "#3a0c08");
    if (L.g.shut && d < 900 && sec - dingAt > 0.8) { dingAt = sec; ding(); }
  }
}
