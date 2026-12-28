/* The finer things in Kerala's places: clipped hedges and tea rows, flower beds, fountains, the rock
   face of Athirappilly, carved church fronts, mosques, beach umbrellas, thatch and fishing boats. */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { surface, carPaint } from "./surface3d.js";
import { loft, trim } from "./carbody3d.js";
const isTouch = matchMedia("(pointer: coarse)").matches;
const at = (m, x, y, z) => { m.position.set(x, y, z); return m; }, SH = (m) => { m.castShadow = true; m.receiveShadow = true; return m; }, M = (g, m) => new THREE.Mesh(g, m);
const lib = new Map(), mk = (k, f) => { if (!lib.has(k)) { const m = f(); m.userData.shared = true; lib.set(k, m); } return lib.get(k); };
const lam = (c) => mk("l" + c, () => new THREE.MeshLambertMaterial({ color: c }));
export const thatchMat = () => mk("thatch", () => surface(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), "thatch", { size: 130, mode: "rep" }));
const wallMat = (c) => mk("w" + c, () => surface(new THREE.MeshLambertMaterial({ color: c }), "plaster", { size: 150, k: 0.75, stain: 1 }));
const wood = () => mk("wood", () => surface(new THREE.MeshLambertMaterial({ color: "#7a4a2a" }), "wood", { size: 70 }));
const rockM = () => mk("rock", () => surface(new THREE.MeshLambertMaterial({ color: "#8d857a" }), "rock", { size: 210, mode: "rep" }));
const goldM = () => mk("gold", () => new THREE.MeshStandardMaterial({ color: "#d9a02c", metalness: 0.95, roughness: 0.28, envMapIntensity: 1.6 }));
const glassM = () => mk("glass", () => new THREE.MeshStandardMaterial({ color: "#16222b", metalness: 0.6, roughness: 0.1, envMapIntensity: 1.8 }));
const nz = (x, y, z) => Math.sin(x * 1.7 + Math.sin(y * 1.3) * 1.4) * Math.cos(z * 1.9 + y * 0.7) + 0.5 * Math.sin(x * 4.1 + z * 3.3 + y * 2.7) + 0.25 * Math.sin(x * 9.3 - y * 7.1 + z * 8.7);

// a hedge or a row of tea: leaves all over, a rounded top, nothing quite straight
export function hedge(b, h, tea) {
  const w = b.w, d = b.h + 8, step = isTouch ? 34 : 22, nx = Math.max(2, Math.round(w / step)), nd = Math.max(2, Math.round(d / step)), g = new THREE.BoxGeometry(w, h, d, Math.min(90, nx), 4, Math.min(90, nd)), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i) + h / 2, z = p.getZ(i); const u = y / h, ex = Math.min(w / 2 - Math.abs(x), 14), ez = Math.min(d / 2 - Math.abs(z), 14), wx = (b.x + x) * 0.045, wz = (b.y + z) * 0.045, n = nz(wx, y * 0.05, wz);
    if (u > 0.98) y -= (1 - Math.min(1, ex / 14)) ** 2 * 7 + (1 - Math.min(1, ez / 14)) ** 2 * 7; if (u < 0.3) { x -= Math.sign(x) * (ex <= 0.01 ? 4 : 0); z -= Math.sign(z) * (ez <= 0.01 ? 4 : 0); }
    const o = n * (tea ? 3.4 : 2.4) * Math.min(1, u * 3); if (ex <= 0.01) x += Math.sign(x) * o; if (ez <= 0.01) z += Math.sign(z) * o; if (u > 0.98) y += o; p.setXYZ(i, x, y - h / 2, z);
  }
  g.computeVertexNormals(); return SH(M(g, mk(tea ? "tea" : "hedge", () => surface(new THREE.MeshLambertMaterial(), tea ? "tea" : "hedge", { size: tea ? 95 : 110, mode: "rep", n: 1.4 }))));
}
// flowers in soil, with a low stone kerb
export function flowerBed(w, d, i = 0) {
  const g = new THREE.Group(); g.add(at(SH(M(new THREE.BoxGeometry(w, 7, d), mk("kerb", () => surface(new THREE.MeshLambertMaterial({ color: "#b5ada0" }), "stone", { size: 90 })))), 0, 3.5, 0), at(M(new THREE.BoxGeometry(w - 9, 8, d - 9), mk("soil", () => surface(new THREE.MeshLambertMaterial(), "soil", { size: 90, mode: "rep" }))), 0, 4, 0));
  const m = mk("flowers", () => { const t = new THREE.TextureLoader().load("/tex/flowers.webp"); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return new THREE.MeshLambertMaterial({ map: t, alphaTest: 0.4, side: THREE.DoubleSide, emissive: "#ffffff", emissiveMap: t, emissiveIntensity: 0.07 }); });
  const G = [], rows = isTouch ? 4 : 6; for (let r = 0; r < rows; r++) { const q = new THREE.PlaneGeometry(w - 12, 26, 6, 1), p = q.attributes.position, u = q.attributes.uv, n = q.attributes.normal; for (let k = 0; k < p.count; k++) { const up = p.getY(k) > 0 ? 1 : 0; p.setXYZ(k, p.getX(k), 7 + up * 26, -d / 2 + 11 + (r + 0.5) * (d - 22) / rows + Math.sin(p.getX(k) * 0.06 + r * 2) * 5 + up * 3); u.setX(k, u.getX(k) * w / 105 + r * 0.31 + i * 0.17); n.setXYZ(k, 0, 1, 0); } G.push(q); }
  const f = M(mergeGeometries(G), m); f.userData.keep = false; g.add(f); return g;
}
export function fountain(R = 42) {
  const g = new THREE.Group(), st = mk("fst", () => surface(new THREE.MeshLambertMaterial({ color: "#cfc7b8" }), "stone", { size: 80 }));
  const ring = (pts) => SH(M(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 36), st));
  g.add(ring([[R - 7, 0], [R + 4, 0], [R + 4, 4], [R, 7], [R, 17], [R + 3, 19], [R + 3, 22], [R - 6, 22], [R - 6, 5]]), ring([[0.1, 0], [10, 0], [9, 5], [5, 9], [4, 30], [7, 36], [21, 43], [23, 46], [20, 46], [6, 40], [0.1, 40]]), ring([[0.1, 40], [3, 40], [2.4, 62], [5, 66], [11, 70], [12, 72], [0.1, 69]]));
  const wm = mk("fw", () => new THREE.MeshStandardMaterial({ color: "#2f7f8c", metalness: 0.4, roughness: 0.06, envMapIntensity: 1.5, transparent: true, opacity: 0.85 })); for (const [r, y] of [[R - 6, 18], [20, 45], [10.5, 71.4]]) { const w = M(new THREE.CircleGeometry(r, 28), wm); w.rotation.x = -Math.PI / 2; g.add(at(w, 0, y, 0)); }
  // jets: thin curved streams falling into the basin, and mist where they land
  const S = [], arc = (a, r0, y0, r1, y1, lift, w) => { const pts = []; for (let k = 0; k <= 10; k++) { const t = k / 10, r = r0 + (r1 - r0) * t, y = y0 + (y1 - y0) * t + lift * 4 * t * (1 - t); pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); } S.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, w, 4)); };
  for (let k = 0; k < 14; k++) arc(k / 14 * Math.PI * 2, 1, 71, 16, 46, 16, 0.55); for (let k = 0; k < 18; k++) arc(k / 18 * Math.PI * 2, 22, 46, R - 12, 18, 5, 0.7); S.push(new THREE.CylinderGeometry(0.6, 1.4, 26, 6).translate(0, 84, 0).toNonIndexed ? new THREE.CylinderGeometry(0.6, 1.4, 26, 6).translate(0, 84, 0) : null);
  const w = M(mergeGeometries(S.filter(Boolean)), mk("jet", () => new THREE.MeshBasicMaterial({ color: "#eafaff", transparent: true, opacity: 0.55, depthWrite: false }))); w.userData.keep = true; g.add(w); return g;
}
// ---- the cliff at Athirappilly: z of the rock at (x, y) so the water can cling to it
export const cliffZ = (x, y, W, H) => { const u = x / (W / 2 + 170), s = y / 62; return -Math.pow(Math.abs(u), 3) * 130 - y * 0.10 - (Math.floor(s) + THREE.MathUtils.smoothstep(s % 1, 0.75, 1)) * 7 + nz(x * 0.016, y * 0.03, 1) * 13 + nz(x * 0.05, y * 0.07, 4) * 5; };
export function cliff(W, H) {
  const nx = isTouch ? 44 : 84, rows = isTouch ? 16 : 28, P = [], C = [], I = [], X = W / 2 + 170, c = new THREE.Color(), moss = new THREE.Color("#4f6a33"), rock = new THREE.Color("#b3aa9c"), wet = new THREE.Color("#4b4843");
  for (let j = 0; j <= rows + 8; j++) for (let i = 0; i <= nx; i++) {
    const x = (i / nx * 2 - 1) * X, e = Math.abs(x) / X, top = H * (1 - 0.75 * THREE.MathUtils.smoothstep(e, 0.72, 1)) + nz(x * 0.02, 0, 9) * 10; let y, z;
    if (j <= rows) { y = top * j / rows - 6; z = cliffZ(x, y, W, H); } else { const k = (j - rows) / 8; z = cliffZ(x, top, W, H) - k * 260; y = top + 6 * Math.sin(k * 3) + nz(x * 0.02, k * 3, 2) * 6 - Math.max(0, k - 0.6) * 2.5 * top; }
    P.push(x, y, z); const m = j > rows ? 1 : Math.max(0, nz(x * 0.03, y * 0.05, 7) * 0.5 - 0.1); c.copy(rock).lerp(wet, e < 0.6 ? 0.7 : 0.15).lerp(moss, Math.min(1, m)); C.push(c.r, c.g, c.b);
  }
  const R = nx + 1; for (let j = 0; j < rows + 8; j++) for (let i = 0; i < nx; i++) { const a = j * R + i; I.push(a, a + 1, a + R, a + 1, a + R + 1, a + R); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
  return SH(M(g, mk("cliff", () => surface(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), "rock", { size: 230, k: 1 }))));
}
export function stream(x0, w, W, H) {
  const g = new THREE.PlaneGeometry(w, H, 8, 26), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + H / 2) / H, x = p.getX(i) * (1.12 - 0.22 * t) + x0, y = t * H; p.setXYZ(i, x + Math.sin(y * 0.03 + x0) * 5, y, cliffZ(x, y, W, H) + 7 + (1 - t) * 10); } g.computeVertexNormals(); return g;
}
export function mist(W) {
  const t = mk("mistT", () => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, "rgba(255,255,255,0.75)"); r.addColorStop(0.5, "rgba(255,255,255,0.25)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); const m = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0.6 }); return m; });
  const g = new THREE.Group(); for (let k = 0; k < 11; k++) { const s = new THREE.Sprite(t), q = 90 + (k * 37) % 70; s.scale.set(q * 1.5, q, 1); g.add(at(s, (k / 10 - 0.5) * W * 0.95, 16 + (k * 23) % 34, (k * 17) % 46)); } return g;
}

// ---- arches, for doors and windows: a frame, and what fills it
const archShape = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false); s.lineTo(-w / 2, 0); return s; };
function arch(w, h, fill, frame) {      // stands on y = 0 facing +x
  const g = new THREE.Group(), o = archShape(w + 7, h + 3.5); o.holes.push(archShape(w, h)); const f = M(new THREE.ExtrudeGeometry(o, { depth: 4, bevelEnabled: false, curveSegments: 10 }), frame), q = M(new THREE.ShapeGeometry(archShape(w, h), 10), fill); f.rotation.y = q.rotation.y = Math.PI / 2; q.position.x = 0.8; g.add(f, q);
  const bars = Math.round(w / 9); for (let k = 1; k < bars; k++) g.add(at(M(new THREE.BoxGeometry(1.4, h - w * 0.35, 1.2), frame), 1.2, (h - w * 0.35) / 2, -w / 2 + k * w / bars)); g.add(at(M(new THREE.BoxGeometry(1.4, 1.4, w), frame), 1.2, h - w / 2, 0)); return g;
}
const prismX = (sh, d) => { const e = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 14 }); e.rotateY(Math.PI / 2); return e; };
// a Kerala-Portuguese church front, facing +x: pilasters, cornices, a scrolled gable, arched door
export function churchFront(W, H, tint = "#f4f0e6", trimC = "#c8a45a") {
  const g = new THREE.Group(), wm = wallMat(tint), tm = wallMat(trimC), s = new THREE.Shape(), a = W / 2; s.moveTo(-a, 0); s.lineTo(a, 0); s.lineTo(a, H); s.bezierCurveTo(a, H + 14, a * 0.86, H + 10, a * 0.74, H + 14); s.bezierCurveTo(a * 0.6, H + 20, a * 0.62, H + 44, a * 0.44, H + 46); s.lineTo(a * 0.40, H + 62); s.bezierCurveTo(a * 0.32, H + 84, a * 0.16, H + 82, 0, H + 96); s.bezierCurveTo(-a * 0.16, H + 82, -a * 0.32, H + 84, -a * 0.40, H + 62); s.lineTo(-a * 0.44, H + 46); s.bezierCurveTo(-a * 0.62, H + 44, -a * 0.6, H + 20, -a * 0.74, H + 14); s.bezierCurveTo(-a * 0.86, H + 10, -a, H + 14, -a, H); s.lineTo(-a, 0);
  g.add(SH(M(prismX(s, 11), wm))); for (const z of [-1, -0.42, 0.42, 1]) { g.add(at(SH(M(new THREE.BoxGeometry(7, H, 9), wm)), 13, H / 2, z * (a - 5))); for (const y of [4, H * 0.55, H - 3]) g.add(at(M(new THREE.BoxGeometry(9, 6, 13), tm), 13, y, z * (a - 5))); }
  for (const [y, w, d] of [[H * 0.56, W + 4, 9], [H, W + 6, 11], [H + 47, W * 0.5, 9]]) g.add(at(SH(M(new THREE.BoxGeometry(d, 5, w), tm)), 12, y, 0));
  g.add(at(arch(W * 0.26, H * 0.44, wood(), tm), 11, 0, 0)); for (const z of [-1, 1]) g.add(at(arch(W * 0.13, H * 0.30, glassM(), tm), 11, H * 0.10, z * W * 0.33), at(arch(W * 0.13, H * 0.28, glassM(), tm), 11, H * 0.64, z * W * 0.33)); g.add(at(arch(W * 0.17, H * 0.32, glassM(), tm), 11, H * 0.63, 0));
  { const r = M(new THREE.TorusGeometry(W * 0.075, 2, 8, 22), tm), q = M(new THREE.CircleGeometry(W * 0.075, 20), glassM()); r.rotation.y = q.rotation.y = Math.PI / 2; g.add(at(r, 12, H + 27, 0), at(q, 11.6, H + 27, 0)); }
  for (const z of [-1, 1]) { g.add(at(M(new THREE.ConeGeometry(5, 26, 4), tm), 6, H + 24, z * (a - 6)), at(M(new THREE.SphereGeometry(4, 10, 8), tm), 6, H + 12, z * (a - 6))); }
  const c = goldM(); g.add(at(M(new THREE.CylinderGeometry(4, 6, 8, 10), tm), 6, H + 99, 0), at(M(new THREE.BoxGeometry(3, 34, 4), c), 6, H + 118, 0), at(M(new THREE.BoxGeometry(3, 4, 20), c), 6, H + 124, 0)); return g;
}
// the long side of a church: arched windows between buttresses. x along the wall, facing z = side
export function churchSide(L, H, side, tint = "#f4f0e6", trimC = "#c8a45a") {
  const g = new THREE.Group(), n = Math.max(2, Math.round(L / 48)); for (let k = 0; k < n; k++) { const x = -L / 2 + (k + 0.5) * L / n, w = arch(16, H * 0.46, glassM(), wallMat(trimC)); w.rotation.y = -side * Math.PI / 2; g.add(at(w, x, H * 0.32, 0)); } for (let k = 0; k <= n; k++) { const b = SH(M(new THREE.BoxGeometry(8, H * 0.9, 9), wallMat(tint))); g.add(at(b, -L / 2 + k * L / n, H * 0.45, side * 3)); } g.add(at(M(new THREE.BoxGeometry(L + 6, 5, 7), wallMat(trimC)), 0, H - 3, side * 2)); return g;
}
export const plasterWall = wallMat;
// a mosque facing +x: arcade of pointed arches, onion dome on a drum, balconied minarets
export function mosqueBuild() {
  const g = new THREE.Group(), w = wallMat("#f3f1e8"), gr = mk("mg", () => new THREE.MeshStandardMaterial({ color: "#1f7a4c", metalness: 0.15, roughness: 0.35, envMapIntensity: 1 })), tr = wallMat("#d9e6d6");
  g.add(at(SH(M(new THREE.BoxGeometry(118, 112, 102), w)), -6, 66, 0));
  const pt = (W2, h) => { const s = new THREE.Shape(); s.moveTo(-W2, 0); s.lineTo(W2, 0); s.lineTo(W2, h * 0.58); s.quadraticCurveTo(W2, h * 0.84, 0, h); s.quadraticCurveTo(-W2, h * 0.84, -W2, h * 0.58); s.lineTo(-W2, 0); return s; };
  const f = new THREE.Shape(); f.moveTo(-54, 0); f.lineTo(54, 0); f.lineTo(54, 96); f.lineTo(-54, 96); f.lineTo(-54, 0); for (const z of [-35, 0, 35]) { const h = pt(12.5, 66), q = new THREE.Path(h.getPoints(10).map((v) => new THREE.Vector2(v.x + z, v.y + 0.5))); f.holes.push(q); } g.add(at(SH(M(prismX(f, 7), w)), 68, 10, 0), at(M(new THREE.BoxGeometry(24, 5, 112), tr), 64, 108, 0), at(M(new THREE.BoxGeometry(20, 3, 106), tr), 62, 11, 0));
  for (const z of [-35, 0, 35]) { const d = M(new THREE.ShapeGeometry(pt(10, 58), 10), z ? glassM() : wood()); d.rotation.y = Math.PI / 2; g.add(at(d, 53.6, 11, z)); } for (const z of [-1, 1]) for (const x of [-46, -14, 18]) { const d = M(new THREE.ShapeGeometry(pt(9, 46), 10), glassM()); d.rotation.y = z > 0 ? 0 : Math.PI; g.add(at(d, x, 42, z * 51.5)); }
  // parapet
  { const P = []; for (let q = -50; q <= 50; q += 10) for (const x of [-64, 52]) { const e = new THREE.ConeGeometry(4, 10, 4); e.translate(x, 127, q); P.push(e); } for (let q = -58; q <= 48; q += 10) for (const z of [-50, 50]) { const e = new THREE.ConeGeometry(4, 10, 4); e.translate(q, 127, z); P.push(e); } g.add(M(mergeGeometries(P), w)); }
  const onion = (R, m) => M(new THREE.LatheGeometry([[0.94, 0], [1.02, 0.14], [1.06, 0.34], [0.99, 0.6], [0.8, 0.86], [0.5, 1.08], [0.22, 1.25], [0.08, 1.4], [0.01, 1.52]].map(([a, b]) => new THREE.Vector2(a * R, b * R)), 32), m);
  g.add(at(SH(M(new THREE.CylinderGeometry(35, 38, 22, 28), w)), -6, 132, 0), at(M(new THREE.TorusGeometry(36, 2, 6, 28).rotateX(Math.PI / 2), tr), -6, 143, 0), at(SH(onion(35, gr)), -6, 143, 0)); g.add(at(M(new THREE.SphereGeometry(3, 10, 8), goldM()), -6, 197, 0), at(M(new THREE.CylinderGeometry(0.8, 1.2, 18, 6), goldM()), -6, 205, 0)); { const c = M(new THREE.TorusGeometry(5, 1, 6, 16, Math.PI * 1.5), goldM()); c.rotation.z = -Math.PI * 0.25 + Math.PI / 2; c.rotation.y = Math.PI / 2; g.add(at(c, -6, 219, 0)); }
  for (const z of [-60, 60]) { g.add(at(SH(M(new THREE.CylinderGeometry(9, 11.5, 150, 18), w)), 56, 75, z), at(SH(M(new THREE.CylinderGeometry(15, 9.5, 9, 18), tr)), 56, 154, z), at(M(new THREE.CylinderGeometry(14.5, 14.5, 9, 18, 1, true), mk("rail", () => new THREE.MeshLambertMaterial({ color: "#e9efe4", side: THREE.DoubleSide }))), 56, 163, z), at(SH(M(new THREE.CylinderGeometry(7, 8, 44, 16), w)), 56, 180, z), at(M(new THREE.CylinderGeometry(10, 7.5, 6, 16), tr), 56, 204, z), at(SH(onion(9, gr)), 56, 207, z), at(M(new THREE.CylinderGeometry(0.5, 0.9, 14, 6), goldM()), 56, 227, z)); for (const y of [40, 85, 125]) g.add(at(M(new THREE.TorusGeometry(10.6, 1.1, 5, 18).rotateX(Math.PI / 2), gr), 56, y, z)); }
  return g;
}
// a striped beach umbrella with a scalloped edge
const parM = new Map();
export function parasol(col) {
  const g = new THREE.Group(), N = 16, P = [], C = [], I = [], a = new THREE.Color(col), b = new THREE.Color("#f3efe4"); if (!parM.size) parM.set(0, mk("par", () => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  for (let k = 0; k < N; k++) { const c = k % 2 ? a : b, o = P.length / 3; for (let j = 0; j <= 4; j++) for (let e = 0; e <= 2; e++) { const an = (k + e / 2) / N * Math.PI * 2, u = j / 4, r = 36 * Math.sin(u * 1.35) / Math.sin(1.35) * (1 - (e === 1 ? 0.035 * u : 0)); P.push(Math.cos(an) * r, 80 - 17 * (1 - Math.cos(u * 1.35)) - (j === 4 && e !== 1 ? 2.5 : 0) + (e === 1 ? 0.8 * u : 0), Math.sin(an) * r); C.push(c.r, c.g, c.b); } for (let j = 0; j < 4; j++) for (let e = 0; e < 2; e++) { const q = o + j * 3 + e; I.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); } }
  const G = new THREE.BufferGeometry(); G.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); G.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); G.setIndex(I); G.computeVertexNormals(); g.add(SH(M(G, parM.get(0))), at(M(new THREE.CylinderGeometry(1.1, 1.3, 80, 8), wood()), 0, 40, 0), at(M(new THREE.SphereGeometry(1.8, 8, 6), wood()), 0, 81, 0)); return g;
}
export function lounger() {
  const g = new THREE.Group(), c = lam("#efe9da"); g.add(at(M(new THREE.BoxGeometry(36, 3, 19), c), -8, 11, 0)); const b = M(new THREE.BoxGeometry(26, 3, 19), c); b.rotation.z = 0.75; g.add(at(b, 18, 19, 0)); for (const x of [-24, 6]) for (const z of [-8, 8]) g.add(at(M(new THREE.BoxGeometry(2, 10, 2), wood()), x, 5, z)); for (const z of [-10, 10]) g.add(at(M(new THREE.BoxGeometry(38, 2, 1.6), wood()), -8, 10, z)); g.add(at(M(new THREE.BoxGeometry(8, 4, 15), lam("#c8553d")), 24, 27, 0)); return g;
}
// a painted fishing boat pulled up on the sand
export function fishingBoat(col = "#1f6fae", band = "#e7b12c") {
  const g = new THREE.Group(), L = loft([[-74, 26, 40, 1, 2], [-64, 12, 32, 7, 2.1], [-40, 3, 25, 15, 2.4], [0, 0, 23, 18, 2.6], [38, 4, 27, 14, 2.3], [62, 14, 37, 6, 2.1], [76, 32, 52, 0.8, 2]], { n: 34, m: 28, part: (x, a, y) => a > 52 && a < 128 ? null : a > 40 && a < 140 ? "band" : "paint" }); const inside = mk("bin", () => surface(new THREE.MeshLambertMaterial({ color: "#8a6844", side: THREE.DoubleSide }), "wood", { size: 60 }));
  g.add(SH(M(L.paint, carPaint(col))), M(L.band, carPaint(band)), M(L.paint.clone(), inside), M(trim(L, [[-60, 22], [0, 14], [56, 26]], 1.6), lam("#f3efe4"))); g.children[2].scale.set(0.97, 0.98, 0.94); for (const x of [-38, -8, 26]) g.add(at(M(new THREE.BoxGeometry(8, 2, 30 - Math.abs(x) * 0.3), inside), x, 19, 0)); const net = M(new THREE.SphereGeometry(10, 10, 6), lam("#2c6b57")); net.scale.set(1.5, 0.5, 1); g.add(at(net, -22, 13, 0)); return g;
}
