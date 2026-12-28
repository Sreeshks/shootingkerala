/* Low-poly Kerala vehicles, built from simple shapes. Every model faces +x. */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { buildPerson, seatPerson, compactModel } from "./person3d.js";
import { carPaint } from "./surface3d.js";
import { loft, trim } from "./carbody3d.js";

const mats = new Map();
const mat = (c) => { if (!mats.has(c)) mats.set(c, new THREE.MeshLambertMaterial({ color: c })); return mats.get(c); };
const box = (w, h, d, c) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c));

const wheelGeos = new Map(), wheelMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.5 });
function wheel(r, w = 6) {
  // tyre with a rounded edge, a silver rim and a hub (spokes show the wheel turning)
  // one mesh: tyre, rim and the spoke cross, coloured per vertex
  const key = r + "|" + w;
  if (!wheelGeos.has(key)) {
    const part = (gm, c, rotX) => { let x = gm.index ? gm.toNonIndexed() : gm; if (rotX) x.rotateX(rotX); x.deleteAttribute("uv"); const n = x.attributes.position.count, col = new Float32Array(n * 3), cc = new THREE.Color(c); for (let i = 0; i < n; i++) { col[i * 3] = cc.r; col[i * 3 + 1] = cc.g; col[i * 3 + 2] = cc.b; } x.setAttribute("color", new THREE.BufferAttribute(col, 3)); return x; };
    // tyre with a rounded shoulder, alloy rim with five spokes each side, dark behind
    const prof = [[0.66, -0.5], [0.86, -0.5], [0.96, -0.4], [1, -0.22], [1, 0.22], [0.96, 0.4], [0.86, 0.5], [0.66, 0.5]].map(([a, b]) => new THREE.Vector2(a * r, b * w));
    const P = [part(new THREE.LatheGeometry(prof, 22), "#141414", Math.PI / 2), part(new THREE.CylinderGeometry(r * 0.68, r * 0.68, w * 0.5, 20), "#1a1b1c", Math.PI / 2)];
    for (const z of [-1, 1]) {
      const ring = new THREE.TorusGeometry(r * 0.65, r * 0.045, 5, 22); ring.translate(0, 0, z * w * 0.46); P.push(part(ring, "#c9cdd1"));
      for (let k = 0; k < 5; k++) { const sp = new THREE.BoxGeometry(r * 0.6, r * 0.17, w * 0.1); sp.translate(r * 0.33, 0, z * w * 0.38); sp.rotateZ((k / 5) * Math.PI * 2); P.push(part(sp, "#aeb3b8")); }
      const hub = new THREE.CylinderGeometry(r * 0.15, r * 0.17, w * 0.14, 10); hub.rotateX(Math.PI / 2); hub.translate(0, 0, z * w * 0.42); P.push(part(hub, "#d5d8db"));
    }
    wheelGeos.set(key, mergeGeometries(P, false));
  }
  const m = new THREE.Mesh(wheelGeos.get(key), wheelMat);
  m.userData.wheel = true;
  return m;
}
// a side silhouette (x forward, y up) pushed out across the width, with soft rounded edges
function slab(pts, width, c, bevel = 2) {
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  // painted panels shine like car paint; dark rubber and cloth stay dull
  if (typeof c === "string") { _c.set(c); const l = _c.r * 0.3 + _c.g * 0.6 + _c.b * 0.1; return new THREE.Mesh(g, l > 0.03 || _c.r > 0.12 ? carPaint(c) : mat(c)); }
  return new THREE.Mesh(g, c);
}
const _c = new THREE.Color();
const glassMat = new THREE.MeshStandardMaterial({ color: "#0e161c", metalness: 0.6, roughness: 0.06, envMapIntensity: 2.2, transparent: true, opacity: 0.66 }); glassMat.userData.shared = true;

const lampGlass = new THREE.MeshStandardMaterial({ color: "#f4f6f2", metalness: 0.5, roughness: 0.08, envMapIntensity: 2, emissive: "#fff2c0", emissiveIntensity: 0.25 }); lampGlass.userData.shared = true;
const redGlass = new THREE.MeshStandardMaterial({ color: "#a80f12", metalness: 0.3, roughness: 0.12, envMapIntensity: 1.6, emissive: "#a00000", emissiveIntensity: 0.3 }); redGlass.userData.shared = true;
const dark = "#17181a";
const M3 = (geo, m) => new THREE.Mesh(geo, typeof m === "string" ? mat(m) : m);
const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
// everything of a loft, each group in its material
const skin = (L, mats2) => Object.keys(L).filter((k) => k !== "side" && mats2[k]).map((k) => M3(L[k], mats2[k]));
// dark wheel housings and a lip round them, laid on the side of the body
function arches(list, r, L, paint) {
  const out = [];
  for (const [x, y] of list) for (const s of [-1, 1]) {
    const z = L.side(x, y + r * 0.35);
    const h = M3(new THREE.CylinderGeometry(r, r, 5, 22, 1, false, Math.PI * 0.42, Math.PI * 1.16), dark); h.rotation.x = Math.PI / 2; h.rotation.y = 0; at(h, x, y, s * (z - 2.2)); 
    const lip = M3(new THREE.TorusGeometry(r + 0.4, 1.1, 6, 20, Math.PI * 1.06), paint); lip.rotation.z = -0.1; at(lip, x, y, s * (z - 0.1)); out.push(round(h), round(lip));
  }
  return out;
}
// real length without squashing wheels, wings or people: panels are stretched, round things only move
function long(g, k) {
  g.userData.long = k; const S = new THREE.Matrix4().makeScale(k, 1, 1), X = new THREE.Matrix4();
  for (const c of g.children) {
    if (!c.isMesh || c.userData.wheel !== undefined || c.userData.round || c.children.length) { c.position.x *= k; continue; }
    c.updateMatrix(); X.multiplyMatrices(S, c.matrix); c.geometry = c.geometry.clone().applyMatrix4(X); c.position.set(0, 0, 0); c.rotation.set(0, 0, 0); c.scale.set(1, 1, 1);
  }
  return g;
}
const round = (m) => { m.userData.round = 1; return m; };
const ellipsoid = (rx, ry, rz, m) => { const g = new THREE.SphereGeometry(1, 16, 12); g.scale(rx, ry, rz); return M3(g, m); };

// sitting rider: the same person as on foot (banian, mundu, thorthu in the player's colour), seated
function rider(color) {
  const g = new THREE.Group();
  g.userData.rider = true;
  const p = buildPerson("mundu", color, "", { seat: true });
  seatPerson(p);
  p.position.set(-2, -44, 0);
  g.add(p);
  return g;
}
function auto(color) {
  // Kerala auto: rounded black and yellow tub, one headlamp in a curved nose, black hood, open sides
  const g = new THREE.Group(), yellow = carPaint("#e8a800"), black = mat("#151515"), body = carPaint("#1d1f21");
  const tub = loft([[-33, 11, 34, 17, 5], [-30, 9, 36, 20.5, 5], [4, 9, 34, 20.5, 5], [12, 9, 34, 19, 4], [18, 12, 39, 15.5, 3.4], [27, 17, 41, 11.5, 3], [32, 20, 39.5, 9, 2.8], [35, 24, 36, 5.5, 2.4]], { part: (x, a, y) => y > 22 || x > 13 ? "yellow" : "paint" });
  const shell = loft([[-32, 34, 66, 17, 4.5], [-29, 34, 72, 20, 5], [0, 34, 74, 20.5, 5], [17, 34, 73, 19, 4.5], [22, 34, 69, 17, 4]], { half: 1, lean: 0.06, part: (x, a, y) => y > 64 || x < -25 ? "hood" : x > -10 && x < -7 && y < 64 ? "hood" : null });
  const hoodM = new THREE.MeshLambertMaterial({ color: "#191a1b", side: THREE.DoubleSide });
  g.add(...skin(tub, { yellow, paint: body }), ...skin(shell, { hood: hoodM }), M3(trim(tub, [[-29, 22], [12, 22]], 2.4), color), ...arches([[-18, 9]], 11, tub, body));
  const ws = M3(new THREE.PlaneGeometry(29, 30, 6, 1), glassMat); { const p = ws.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -((p.getX(i) / 15) ** 2) * 4); ws.geometry.computeVertexNormals(); } ws.rotation.order = "YXZ"; ws.rotation.y = Math.PI / 2; ws.rotation.x = -0.2; at(ws, 24, 54, 0); g.add(ws);
  for (const z of [-15, 15]) { const p = tube(1.1, 32, "#191a1b"); p.rotation.z = 0.16; g.add(at(p, 21.5, 54, z)); }
  const seatM = mat("#5a2a1c"); g.add(at(M3(new THREE.BoxGeometry(13, 5, 34), seatM), -18, 29.5, 0), at(M3(new THREE.BoxGeometry(4, 20, 34), seatM), -25.5, 42, 0), at(M3(new THREE.BoxGeometry(9, 4, 16), seatM), 0, 31, 0));
  const lamp = ellipsoid(1.6, 4, 4, lampGlass); g.add(at(lamp, 35, 30, 0)); const rim = M3(new THREE.TorusGeometry(4.2, 0.7, 6, 18), chrome); rim.rotation.y = Math.PI / 2; g.add(at(rim, 34.8, 30, 0));
  const mg = M3(new THREE.TorusGeometry(10.5, 2.2, 6, 14, Math.PI * 0.8), yellow); mg.rotation.z = 0.25; g.add(at(round(mg), 27, 8.5, 0));
  const bar = tube(0.9, 22, dark); bar.rotation.x = Math.PI / 2; g.add(at(bar, 14, 47, 0), at(M3(new THREE.BoxGeometry(4, 6, 6), "#222"), 19, 43, 5));
  for (const z of [-1, 1]) { g.add(at(ellipsoid(1, 2.6, 2, chrome), 22, 52, z * 21), at(ellipsoid(0.8, 2.4, 2, redGlass), -33.4, 26, z * 14), at(ellipsoid(1, 1.5, 1.8, mat("#f08a1c")), 32, 24, z * 10)); }
  const plate = M3(new THREE.PlaneGeometry(13, 4), plateMat("KL 08")); plate.rotation.y = -Math.PI / 2; g.add(at(plate, -34, 18, 0));
  const driver = rider(color); driver.scale.setScalar(0.66); g.add(at(driver, 1, 33, 0));
  const wl = wheel(8.5, 6); g.add(at(wl, 27, 8.5, 0)); for (const z of [-19, 19]) g.add(at(wheel(9, 6), -18, 9, z));
  return long(g, 1.1);
}
const plates = new Map();
const plateMat = (t) => { if (!plates.has(t)) { const m = new THREE.MeshBasicMaterial({ map: wordTex(t, "#f4f4ee", "#111111"), color: "#d8d8d8" }); m.userData.shared = true; plates.set(t, m); } return plates.get(t); };

const tube = (r, len, c) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), typeof c === "string" ? mat(c) : c); return m; };
const chrome = new THREE.MeshStandardMaterial({ color: "#d4d7da", metalness: 1, roughness: 0.18, envMapIntensity: 1.6 }); chrome.userData.shared = true;
function bike(color) {
  // classic Kerala bullet: teardrop tank, finned engine, chrome exhaust, round headlamp
  const g = new THREE.Group();
  const shape = loft([[-4, 25, 33, 3, 2.4], [2, 24, 35.5, 5.6, 2.4], [10, 24, 36.5, 6.6, 2.3], [17, 26, 35.5, 5, 2.2], [20, 28, 33, 2.4, 2.1]], { n: 16, m: 22 });
  const frame1 = tube(1.6, 40, "#1d1d1d"); frame1.rotation.z = Math.PI / 2 - 0.12; frame1.position.set(2, 24, 0);
  const frame2 = tube(1.6, 26, "#1d1d1d"); frame2.rotation.z = 0.7; frame2.position.set(8, 15, 0);
  const tank = M3(shape.paint, carPaint(color));
  const badge = new THREE.Mesh(new THREE.CircleGeometry(2.2, 12), chrome); badge.position.set(9, 30, 6.8);
  const seat = new THREE.Group(); seat.add(...skin(loft([[-30, 30, 34, 3.4, 2.6], [-20, 28, 34, 5, 3], [-12, 27, 33, 5.4, 3], [-3, 27, 32, 3.4, 2.6]], { n: 14, m: 18 }), { paint: mat("#2a1d17") }));
  const engine = slab([[-6, 6], [10, 6], [12, 20], [-4, 21]], 12, "#6d7073", 1.2);
  for (let k = 0; k < 4; k++) { const fin = new THREE.Mesh(new THREE.BoxGeometry(14, 0.9, 13), chrome); fin.position.set(4, 12 + k * 2.4, 0); g.add(fin); }
  const exhaust = tube(2, 34, chrome); exhaust.rotation.z = Math.PI / 2 - 0.06; exhaust.position.set(-12, 9, 7.5);
  const forkL = tube(1.2, 28, chrome); forkL.rotation.z = -0.38; forkL.position.set(24, 22, -3.5);
  const forkR = forkL.clone(); forkR.position.z = 3.5;
  const bar = tube(0.9, 30, chrome); bar.rotation.x = Math.PI / 2; bar.position.set(20, 37, 0);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(4, 12, 10), chrome); lamp.scale.set(0.8, 1, 1); lamp.position.set(26, 31, 0);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(3.4, 14), lampGlass); lens.rotation.y = Math.PI / 2; lens.position.set(29.3, 31, 0);
  const guardF = new THREE.Mesh(new THREE.TorusGeometry(12, 1.6, 6, 14, Math.PI * 0.9), carPaint(color)); guardF.position.set(27, 11, 0); guardF.rotation.z = 0.15;
  const guardB = new THREE.Mesh(new THREE.TorusGeometry(12.5, 2, 6, 14, Math.PI * 0.9), carPaint(color)); guardB.position.set(-22, 11, 0); guardB.rotation.z = 0.3;
  const wf = wheel(11, 5); wf.position.set(27, 11, 0);
  const wb = wheel(11, 6); wb.position.set(-22, 11, 0);
  const r = rider(color); r.scale.setScalar(0.76); r.position.set(-9, 35, 0);
  g.add(frame1, frame2, tank, badge, seat, engine, exhaust, forkL, forkR, bar, lamp, lens, guardF, guardB, wf, wb, r);
  return g;
}

function scooty(color) {
  // step-through scooter: curved tail and apron, flat floor, small wheels
  const g = new THREE.Group(), shiny = carPaint(color), blk = mat("#1c1c1d");
  const tail = loft([[-33, 22, 28, 1.5, 2.2], [-28, 16, 31, 5, 2.4], [-18, 12, 33, 7.5, 2.8], [-9, 11, 31, 7, 3], [-4, 11, 24, 5, 3]], { n: 18, m: 22 });
  const floor = loft([[-8, 9, 13, 7, 5], [6, 9, 13, 8, 5], [14, 9, 14, 7, 4]], { n: 6, m: 16 });
  const front = new THREE.Group(), ap = loft([[-20, -3, 3, 6, 2.6], [-8, -4, 3.4, 9.5, 2.6], [6, -4, 3, 8.5, 2.6], [15, -3, 3, 5, 2.4]], { n: 16, m: 20 }); front.add(...skin(ap, { paint: shiny })); front.rotation.z = Math.PI / 2 + 0.28; at(front, 17.5, 27, 0);
  const head = ellipsoid(6.5, 4.6, 7.5, shiny); at(head, 17, 46, 0);
  const seat = loft([[-29, 32, 36, 4, 2.6], [-20, 31.5, 37, 6.4, 3], [-9, 30, 35, 6, 3], [-3, 29, 33, 3.6, 2.6]], { n: 14, m: 18 });
  const bar = tube(0.8, 25, blk); bar.rotation.x = Math.PI / 2;
  g.add(...skin(tail, { paint: shiny }), ...skin(floor, { paint: blk }), front, head, ...skin(seat, { paint: mat("#2a1d17") }), at(bar, 14, 47.5, 0), at(ellipsoid(1.6, 2.8, 4.2, lampGlass), 22, 45.5, 0), at(ellipsoid(1, 1.8, 3.4, redGlass), -32, 26, 0));
  for (const z of [-1, 1]) { const st = tube(0.4, 9, chrome); st.rotation.x = z * 0.4; g.add(at(st, 14, 52, z * 9.5), at(ellipsoid(0.8, 2.4, 3, chrome), 14, 56.5, z * 11.5), at(ellipsoid(3.5, 1.2, 1.4, blk), 14, 47.5, z * 11.5)); }
  const mg = M3(new THREE.TorusGeometry(9.2, 2, 6, 14, Math.PI * 0.75), shiny); mg.rotation.z = 0.3; g.add(at(mg, 23, 8, 0)); const fk = tube(1, 20, chrome); fk.rotation.z = 0.28; g.add(at(fk, 21, 15, 3.6));
  const ex = tube(1.9, 18, chrome); ex.rotation.z = Math.PI / 2 - 0.12; g.add(at(ex, -22, 9, 6.5));
  const r = rider(color); r.scale.setScalar(0.74); g.add(at(wheel(8, 4.6), 23, 8, 0), at(wheel(8, 5), -20, 8, 0), at(r, -13, 36, 0));
  return g;
}

function jeep(color, main = "#4f5f33", closed = false) {
  // Mahindra-style jeep: flat bonnet, round lamps, seven-slot grille, canvas or hard top
  const g = new THREE.Group(), paint = carPaint(main), blk = mat("#1b1c1d");
  const body = loft([[-37, 14, 38, 20, 7], [-35, 12, 40, 21.5, 7], [6, 12, 39, 21.5, 7], [12, 13, 38, 20, 6], [30, 14, 36, 18, 6], [36, 16, 35, 17, 6]], { m: 32 });
  g.add(...skin(body, { paint }), M3(trim(body, [[-34, 27], [34, 26]], 3), color), M3(trim(body, [[-3, 16], [-3, 37]], 0.5), dark), M3(trim(body, [[11, 16], [11, 36]], 0.5), dark), M3(trim(body, [[-1, 32], [3, 32]], 1.1, 0.5), chrome));
  // flared wings over the wheels
  for (const x of [23, -22]) for (const z of [-1, 1]) { const f = M3(new THREE.TorusGeometry(14, 2.6, 6, 16, Math.PI * 0.86), blk); f.scale.z = 1.5; f.rotation.z = 0.22; g.add(at(round(f), x, 11.5, z * 20.5)); const h = M3(new THREE.CylinderGeometry(13.4, 13.4, 4, 20, 1, false, Math.PI * 0.5, Math.PI), dark); h.rotation.x = Math.PI / 2; g.add(at(round(h), x, 11.5, z * 19.9)); }
  for (let k = -3; k <= 3; k++) g.add(at(M3(new THREE.BoxGeometry(1.2, 12, 1.7), blk), 36.2, 26, k * 3));
  for (const z of [-1, 1]) { const rim = M3(new THREE.TorusGeometry(3.9, 0.7, 6, 18), chrome); rim.rotation.y = Math.PI / 2; g.add(at(rim, 36.6, 27, z * 13.4), at(ellipsoid(1.3, 3.7, 3.7, lampGlass), 36.4, 27, z * 13.4), at(M3(new THREE.BoxGeometry(1.4, 6, 3), redGlass), -37.2, 30, z * 17), at(ellipsoid(1, 3.4, 2.4, blk), 12, 47, z * 23)); }
  g.add(at(M3(new THREE.BoxGeometry(4, 5, 42), blk), 39, 14.5, 0), at(M3(new THREE.BoxGeometry(3, 4.5, 40), blk), -39, 15, 0));
  const top = loft([[-37, 38, 60, 19, 6], [-35, 38, 63, 20.5, 7], [-6, 38, 64, 20.5, 7], [4, 38, 63.5, 20.3, 7], [7, 38, 58, 20.2, 7], [12, 38, 39, 20, 6]], { half: 1, lean: 0.07, m: 26, cuts: [-32, -8, -5.5, 3.6],
    part: (x, a, y) => { const side = a < 38 || a > 142; if (x > 4) return !side && a > 45 && a < 135 ? "glass" : "frame"; if (y > 60 || !side) return "top"; if (x < -32 || (x > -8 && x < -5.5) || x > 3.6) return "frame"; return closed ? "glass" : null; } });
  const canvas = new THREE.MeshLambertMaterial({ color: closed ? main : "#2b2c28", side: THREE.DoubleSide });
  g.add(...skin(top, { glass: glassMat, frame: closed ? canvas : canvas, top: closed ? paint : canvas }));
  g.add(at(M3(new THREE.BoxGeometry(11, 4, 34), "#33261d"), -7, 27, 0), at(M3(new THREE.BoxGeometry(3, 18, 34), "#33261d"), -14, 37, 0), at(M3(new THREE.BoxGeometry(16, 4, 34), "#33261d"), -27, 27, 0));
  const st = M3(new THREE.TorusGeometry(4.6, 0.6, 6, 16), dark); st.rotation.y = Math.PI / 2 - 0.35; g.add(at(st, 5.5, 41, -9));
  const spare = wheel(9.5, 6); spare.rotation.y = Math.PI / 2; spare.userData.wheel = false; g.add(at(spare, -40, 30, 0));
  const plate = M3(new THREE.PlaneGeometry(13, 3.8), plateMat("KL 14")); plate.rotation.y = Math.PI / 2; g.add(at(plate, 41.2, 14.5, 0));
  const driver = rider(color); driver.scale.setScalar(0.64); g.add(at(driver, -5, 30, -9));
  for (const x of [23, -22]) for (const z of [-20.5, 20.5]) g.add(at(wheel(11.5, 7), x, 11.5, z));
  return long(g, 1.16);
}

// a family car (hatchback): rounded body in the player's colour, glass all round, alloy wheels
const carPaints = new Map();
function car(color) {
  // a small hatchback, the kind on every Kerala road: curved panels, glass house, alloy wheels
  const g = new THREE.Group(), col = color && color !== "#ffffff" ? color : "#d8dde2", paint = carPaint(col), blk = mat("#151617");
  const body = loft([[-41, 13, 27, 15, 3.2], [-39.5, 11, 32, 18.4, 4], [-34, 9.5, 34, 20, 4.4], [-10, 9, 33.5, 20.6, 4.6], [14, 9, 32.5, 20.4, 4.4], [27, 9.5, 30.5, 19.8, 4], [36, 10, 27.5, 18, 3.6], [40, 11, 23.5, 15, 3], [41.6, 13, 20, 11, 2.6]], { n: 32, m: 34 });
  const cab = loft([[-39, 30, 32, 16, 3.6], [-35, 30, 45, 17.4, 4], [-29, 30, 51.5, 18.2, 4.4], [-12, 30, 53.5, 18.8, 4.6], [0, 30, 52, 18.8, 4.6], [7, 30, 46.5, 18.8, 4.4], [15, 30, 38, 18.6, 4], [23, 29, 30, 17.6, 3.6]], { half: 1, lean: 0.17, n: 30, m: 30, cuts: [-13.2, -10.8, -31, 3, -3],
    part: (x, a, y) => { const side = a < 44 || a > 136, corner = a < 54 || a > 126; if (x > -1 && !corner) return y < 33 ? "trim" : "glass"; if (x < -31 && !corner) return y > 36 && y < 50 ? "glass" : "paint"; if (!side) return "paint"; if (x > 14 || x < -31 || (x > -13.2 && x < -10.8)) return x > 14 ? "trim" : "paint"; return y > 33.6 ? "glass" : "trim"; } });
  g.add(...skin(body, { paint }), ...skin(cab, { paint, glass: glassMat, trim: blk }));
  for (const L of [[[14, 13], [15, 22], [14, 32]], [[-12, 12], [-12, 33]], [[-30, 20], [-31, 27], [-30, 33]], [[14, 12.6], [-14, 12.2]]]) g.add(M3(trim(body, L, 0.45), dark));
  for (const x of [-7.5, -26]) g.add(M3(trim(body, [[x, 28.5], [x + 5, 28.5]], 1.2, 0.7), chrome));
  g.add(M3(trim(body, [[-38, 11.5], [36, 11.5]], 3), blk), ...arches([[25, 10.5], [-24.5, 10.5]], 12.4, body, paint));
  // face: slim grille, lower intake, wrap-round lamps, plate
  g.add(at(M3(new THREE.BoxGeometry(2, 2.4, 20), blk), 40.7, 21.4, 0), at(M3(new THREE.BoxGeometry(2.4, 3.6, 22), blk), 41, 13.4, 0), at(ellipsoid(0.7, 1.5, 1.5, chrome), 41.9, 21.4, 0));
  for (const z of [-1, 1]) {
    const l = ellipsoid(5, 2.4, 3.6, lampGlass); l.rotation.y = z * 0.62; g.add(at(l, 36.6, 23.4, z * 13.6)); const t = ellipsoid(1.8, 4.4, 2.6, redGlass); t.rotation.y = -z * 0.5; g.add(at(t, -38.6, 28, z * 15.4));
    const m = ellipsoid(1.7, 1.9, 2.8, paint); g.add(at(m, 13.5, 35.6, z * 21.6)); g.add(at(ellipsoid(1.6, 1, 1, lampGlass), 40, 13.6, z * 13));
  }
  const pf = M3(new THREE.PlaneGeometry(13, 3.6), plateMat("KL 07")); pf.rotation.y = Math.PI / 2; const pb = pf.clone(); pb.rotation.y = -Math.PI / 2; g.add(at(pf, 42.6, 16.8, 0), at(pb, -41.6, 21, 0));
  // inside: seats and a wheel, seen through the glass
  g.add(at(M3(new THREE.BoxGeometry(52, 3, 33), "#1f2022"), -9, 32, 0)); for (const [x, z] of [[-9, -9], [-9, 9]]) g.add(at(M3(new THREE.BoxGeometry(3, 15, 10), "#3a3532"), x, 39, z)); g.add(at(M3(new THREE.BoxGeometry(3, 13, 28), "#3a3532"), -28, 38, 0));
  const driver = rider(color); driver.scale.setScalar(0.5); g.add(at(driver, -4, 28, -9));
  for (const x of [25, -24.5]) for (const z of [-17.6, 17.6]) g.add(at(wheel(10.5, 6.4), x, 10.5, z));
  return long(g, 1.3);
}

// police jeep: white with a blue band, a red-blue light bar and POLICE on the bonnet
function pjeep(color) {
  const g = jeep("#2a4fa8", "#eceae4", true);
  const red = box(6, 5, 12, "#e02020"), blue = box(6, 5, 12, "#2050e0");
  red.position.set(-7, 66, -7); blue.position.set(-7, 66, 7);
  red.userData.siren = "r"; blue.userData.siren = "b";
  const word = new THREE.Mesh(new THREE.PlaneGeometry(30, 9), new THREE.MeshBasicMaterial({ map: wordTex("POLICE", "#2a4fa8", "#ffffff") }));
  word.rotation.x = -Math.PI / 2; word.rotation.z = -Math.PI / 2; word.position.set(26.5, 38.9, 0);
  g.add(red, blue, word);
  return g;
}
// the thieves' getaway jeep: rusty maroon with a dented spare
function kjeep(color) {
  return jeep(color, "#6e2a22");
}
const wordCache = new Map();
function wordTex(text, bg, fg) {
  const key = text + bg + fg;
  if (wordCache.has(key)) return wordCache.get(key);
  const c = document.createElement("canvas"); c.width = 256; c.height = 72;
  const g = c.getContext("2d"); g.fillStyle = bg; g.fillRect(0, 0, 256, 72);
  g.fillStyle = fg; g.font = "800 50px sans-serif"; g.textAlign = "center"; g.fillText(text, 128, 54);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; wordCache.set(key, t); return t;
}
// passengers: where they sit on each kind of vehicle (bus riders are inside, behind the glass)
const JEEP = [[-5, 30, 9], [-25, 30, -9], [-25, 30, 9]];
const SEATS = {
  jeep: JEEP, pjeep: JEEP, kjeep: JEEP,
  car: [[-4, 28, 9], [-24, 28, -9], [-24, 28, 9]], auto: [[-17, 33, -8], [-17, 33, 8]], bike: [[-22, 36, 0]], scooty: [[-23, 38, 0]], bus: [],
  boat: [[-6, 18, 10], [-26, 18, -10], [-26, 18, 10]],
  houseboat: [[-8, 22, 12], [-28, 22, -12], [-28, 22, 12]],
  plane: [],
  heli: [[8, 22, 10], [-14, 22, -10], [-14, 22, 10]],
};
const SEAT_SCALE = { auto: 0.64, bike: 0.74, scooty: 0.72, jeep: 0.64, pjeep: 0.64, kjeep: 0.64, car: 0.5 };
// how much bigger each is drawn where people walk about, so a car is car-sized next to a person
export const TOWN_SIZE = { car: 1.5, jeep: 1.45, pjeep: 1.45, kjeep: 1.45, auto: 1.35, bike: 1.35, scooty: 1.35, bus: 1.65 };
export function seatRiders(g, n, colors = [], veh = "jeep") {
  for (const r of g.userData.extra || []) g.remove(r);
  g.userData.extra = [];
  const seats = SEATS[veh] || JEEP;
  for (let i = 0; i < Math.min(seats.length, n); i++) {
    const r = rider(colors[i] || "#e63946"); r.scale.setScalar(SEAT_SCALE[veh] || 0.85); r.position.set(seats[i][0] * (g.userData.long || 1), seats[i][1], seats[i][2]); g.add(r); g.userData.extra.push(r);
  }
}

function signTex(text) {
  const c = document.createElement("canvas"); c.width = 256; c.height = 48;
  const g = c.getContext("2d");
  g.fillStyle = "#111"; g.fillRect(0, 0, 256, 48);
  g.fillStyle = "#ffb020"; g.font = "700 30px 'Baloo Chettan 2', sans-serif"; g.textAlign = "center"; g.fillText(text, 128, 35);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let busSign = null;
function bus(color) {
  // Kerala private bus: a long curved steel body, big split windscreen, open windows, board on top
  const g = new THREE.Group(), red = carPaint("#b3201f"), cream = carPaint("#f0e4c4"), blk = mat("#17181a");
  const wins = []; for (let x = -56; x < 40; x += 13.5) wins.push(x, x + 11.8);
  const inWin = (x) => { for (let k = 0; k < wins.length; k += 2) if (x > wins[k] && x < wins[k + 1]) return true; return false; };
  const L = loft([[-66, 14, 74, 20, 5], [-64, 10, 81, 23, 6.5], [-58, 9, 84, 24, 8], [50, 9, 84, 24, 8], [60, 9, 82, 23.4, 7], [66, 10, 76, 22, 5.5], [69, 13, 60, 19.5, 4.6]], { n: 40, m: 44, cuts: wins.concat([59, 63]),
    part: (x, a, y) => { const roof = a > 60 && a < 120; if (x > 61 && y > 42 && y < 68 && !roof) return "glass"; if (y > 74 || roof && y > 40 || x > 61 && y >= 68) return "cream"; if (y > 50 && y < 70 && inWin(x)) return "glass"; if (y > 46) return "cream"; if (y > 40 && y <= 46) return "band"; return "paint"; } });
  g.add(...skin(L, { paint: red, cream, glass: glassMat, band: carPaint("#e8b021") }), M3(trim(L, [[-62, 24], [62, 24]], 3), color), M3(trim(L, [[-64, 11.5], [62, 11.5]], 3), blk));
  const front = M3(new THREE.PlaneGeometry(38, 24, 8, 1), glassMat); { const p = front.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -((p.getX(i) / 19) ** 2) * 3); front.geometry.computeVertexNormals(); } front.rotation.order = "YXZ"; front.rotation.y = Math.PI / 2; front.rotation.x = -0.12; g.add(at(front, 70, 56, 0)); g.add(at(M3(new THREE.BoxGeometry(0.8, 24, 1), blk), 70.6, 56, 0));
  if (!busSign) { busSign = new THREE.MeshBasicMaterial({ map: signTex("ERNAKULAM") }); busSign.userData.shared = true; }
  const sign = M3(new THREE.PlaneGeometry(34, 6.4), busSign); sign.rotation.y = Math.PI / 2; g.add(at(M3(new THREE.BoxGeometry(5, 8, 36), blk), 65.6, 75, 0), at(sign, 68.3, 75, 0));
  g.add(at(M3(new THREE.BoxGeometry(3, 6, 42), blk), 69.5, 14, 0), at(M3(new THREE.BoxGeometry(1.5, 8, 26), blk), 69.6, 27, 0));
  for (const z of [-1, 1]) { g.add(at(ellipsoid(1.8, 3.4, 3.4, lampGlass), 69, 27, z * 16.4), at(M3(new THREE.BoxGeometry(1.4, 9, 4), redGlass), -66, 28, z * 15), at(ellipsoid(1.4, 6, 2.4, blk), 71, 58, z * 25)); }
  for (const z of [-13, 13]) { const rail = tube(0.6, 96, chrome); rail.rotation.z = Math.PI / 2; g.add(at(rail, -6, 87, z)); }
  for (const x of [38, -38]) for (const z of [-1, 1]) { const h = M3(new THREE.CylinderGeometry(14.4, 14.4, 3, 20, 1, false, Math.PI * 0.45, Math.PI * 1.1), dark); h.rotation.x = Math.PI / 2; g.add(at(round(h), x, 12, z * 22.9), at(wheel(12, 7), x, 12, z * 21.6)); }
  return long(g, 1.36);
}

function boat(color) {
  const g = new THREE.Group();
  const hull = box(86, 16, 40, "#f5f2ea"); hull.position.set(0, 10, 0);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(22, 34, 4), mat("#f5f2ea"));
  bow.rotation.z = -Math.PI / 2; bow.rotation.x = Math.PI / 4; bow.scale.set(1, 1, 0.55); bow.position.set(54, 12, 0);
  const stripe = box(88, 5, 41.5, color); stripe.position.set(0, 14, 0);
  const deck = box(68, 4, 34, "#8a5a32"); deck.position.set(-2, 18, 0);
  const glass = box(4, 14, 32, "#bfe6ff"); glass.position.set(24, 24, 0); glass.rotation.z = 0.3;
  const motor = box(14, 18, 14, "#262626"); motor.position.set(-46, 14, 0);
  const driver = rider(color); driver.scale.setScalar(0.85); driver.position.set(8, 18, -10);
  g.add(hull, bow, stripe, deck, glass, motor, driver);
  return g;
}

function plane(color) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(16, 12, 130, 12), mat("#f7f6f2"));
  body.rotation.z = -Math.PI / 2; body.position.set(0, 26, 0);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(16, 26, 12), mat(color));
  nose.rotation.z = -Math.PI / 2; nose.position.set(78, 26, 0);
  const stripe = box(112, 5, 33, color); stripe.position.set(0, 25, 0);
  const cockpit = box(24, 12, 22, "#1f3a52"); cockpit.position.set(42, 36, 0);
  const wing = box(34, 4, 175, "#e8e6df"); wing.position.set(8, 26, 0);
  const wingTipsL = box(34, 5, 16, color); wingTipsL.position.set(8, 27, -86);
  const wingTipsR = wingTipsL.clone(); wingTipsR.position.z = 86;
  const tailV = box(24, 32, 4, color); tailV.position.set(-54, 46, 0);
  const tailH = box(18, 4, 62, "#e8e6df"); tailH.position.set(-54, 30, 0);
  const prop = new THREE.Group(); prop.position.set(92, 26, 0); prop.userData.rotor = "front";
  const b1 = box(3, 44, 6, "#222"), b2 = box(3, 6, 44, "#222");
  prop.add(b1, b2);
  const wf = wheel(7, 5); wf.position.set(44, 7, 0);
  const wl = wheel(8, 6); wl.position.set(-10, 8, -22);
  const wr = wheel(8, 6); wr.position.set(-10, 8, 22);
  g.add(body, nose, stripe, cockpit, wing, wingTipsL, wingTipsR, tailV, tailH, prop, wf, wl, wr);
  return g;
}

function heli(color) {
  const g = new THREE.Group();
  const cabin = new THREE.Mesh(new THREE.SphereGeometry(24, 14, 10), mat(color));
  cabin.scale.set(1.5, 0.95, 0.9); cabin.position.set(8, 30, 0);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(21, 12, 8), mat("#24425c"));
  glass.scale.set(1.2, 0.85, 0.88); glass.position.set(18, 33, 0);
  const boom = box(72, 9, 9, color); boom.position.set(-46, 34, 0);
  const fin = box(14, 22, 4, "#f2c230"); fin.position.set(-80, 44, 0);
  const skidL = box(68, 4, 4, "#2b2b2b"); skidL.position.set(6, 4, -20);
  const skidR = skidL.clone(); skidR.position.z = 20;
  const strutFL = box(4, 18, 4, "#2b2b2b"); strutFL.position.set(22, 13, -16); strutFL.rotation.x = 0.25;
  const strutFR = strutFL.clone(); strutFR.position.z = 16; strutFR.rotation.x = -0.25;
  const strutBL = strutFL.clone(); strutBL.position.x = -12;
  const strutBR = strutFR.clone(); strutBR.position.x = -12;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(3, 4, 14, 8), mat("#333")); mast.position.set(6, 56, 0);
  const rotor = new THREE.Group(); rotor.position.set(6, 63, 0); rotor.userData.rotor = "top";
  const r1 = box(136, 2.5, 8, "#222"), r2 = box(8, 2.5, 136, "#222");
  rotor.add(r1, r2);
  const tailRotor = new THREE.Group(); tailRotor.position.set(-82, 46, 5); tailRotor.userData.rotor = "tail";
  tailRotor.add(box(4, 26, 2, "#222"), box(26, 4, 2, "#222"));
  const driver = rider(color); driver.scale.setScalar(0.8); driver.position.set(10, 22, -10);
  g.add(cabin, glass, boom, fin, skidL, skidR, strutFL, strutFR, strutBL, strutBR, mast, rotor, tailRotor, driver);
  return g;
}

function houseboat(color) {
  const g = new THREE.Group();
  const hull = box(128, 16, 52, "#5c3a1e"); hull.position.set(0, 8, 0);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(26, 36, 4), mat("#5c3a1e"));
  bow.rotation.z = -Math.PI / 2; bow.rotation.x = Math.PI / 4; bow.scale.set(1, 1, 0.5); bow.position.set(80, 11, 0);
  const deck = box(114, 4, 46, "#8a5a32"); deck.position.set(-2, 17, 0);
  const cabin = box(72, 26, 38, "#c8a264"); cabin.position.set(-14, 32, 0);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(23, 23, 82, 10, 1, false, 0, Math.PI), mat("#a67c46"));
  roof.rotation.z = Math.PI / 2; roof.rotation.x = Math.PI / 2; roof.position.set(-14, 45, 0);
  const stripe = box(120, 4, 53, color); stripe.position.set(0, 12, 0);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(4, 8, 6), mat("#ffe066")); lamp.position.set(60, 26, 0);
  const driver = rider(color); driver.scale.setScalar(0.85); driver.position.set(34, 18, 0);
  g.add(hull, bow, deck, cabin, roof, stripe, lamp, driver);
  return g;
}

const BUILDERS = { auto, bike, scooty, jeep, car, bus, pjeep, kjeep, boat, houseboat, plane, heli };

export function buildVehicle(id, color, noRider = false) {
  const g = (BUILDERS[id] || auto)(color);
  if (noRider) { const riders = []; g.traverse((o) => { if (o.userData && o.userData.rider) riders.push(o); }); riders.forEach((o) => o.parent.remove(o)); }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  // merge the plain-coloured body parts (not wheels, rotors, sirens or riders, which move or change)
  compactModel(g, (o) => o.userData.wheel || o.userData.rotor || o.userData.siren);
  g.userData.wheels = [];
  g.traverse((o) => { if (o.userData && o.userData.wheel) g.userData.wheels.push(o); });
  g.userData.rotors = [];
  g.traverse((o) => { if (o.userData && o.userData.rotor) g.userData.rotors.push(o); });
  g.userData.sirens = []; g.traverse((o) => { if (o.userData && o.userData.siren) g.userData.sirens.push(o); });
  return g;
}
