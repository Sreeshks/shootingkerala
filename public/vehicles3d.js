/* Low-poly Kerala vehicles, built from simple shapes. Every model faces +x. */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { buildPerson, seatPerson, compactModel } from "./person3d.js";

const mats = new Map();
const mat = (c) => { if (!mats.has(c)) mats.set(c, new THREE.MeshLambertMaterial({ color: c })); return mats.get(c); };
const box = (w, h, d, c) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c));

const wheelGeos = new Map(), wheelMat = new THREE.MeshLambertMaterial({ vertexColors: true });
function wheel(r, w = 6) {
  // tyre with a rounded edge, a silver rim and a hub (spokes show the wheel turning)
  // one mesh: tyre, rim and the spoke cross, coloured per vertex
  const key = r + "|" + w;
  if (!wheelGeos.has(key)) {
    const part = (gm, c, rotX) => { let x = gm.index ? gm.toNonIndexed() : gm; if (rotX) x.rotateX(rotX); x.deleteAttribute("uv"); const n = x.attributes.position.count, col = new Float32Array(n * 3), cc = new THREE.Color(c); for (let i = 0; i < n; i++) { col[i * 3] = cc.r; col[i * 3 + 1] = cc.g; col[i * 3 + 2] = cc.b; } x.setAttribute("color", new THREE.BufferAttribute(col, 3)); return x; };
    const hubA = new THREE.BoxGeometry(r * 1.05, r * 0.22, w * 0.8), hubB = new THREE.BoxGeometry(r * 0.22, r * 1.05, w * 0.8);
    wheelGeos.set(key, mergeGeometries([part(new THREE.TorusGeometry(r - w * 0.28, w * 0.42, 8, 18), "#1b1b1b"), part(new THREE.CylinderGeometry(r * 0.62, r * 0.62, w * 0.7, 14), "#b9bcbf", Math.PI / 2), part(hubA, "#6d7073"), part(hubB, "#6d7073")], false));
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
  return new THREE.Mesh(g, typeof c === "string" ? mat(c) : c);
}
const glassMat = new THREE.MeshPhongMaterial({ color: "#1d2b36", specular: "#ffffff", shininess: 90, transparent: true, opacity: 0.72 });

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
  // Kerala auto: rounded yellow tub, narrow nose with one headlamp, black canopy on thin pillars
  const g = new THREE.Group();
  const yellow = "#f4c430";
  const tub = slab([[-31, 9], [14, 9], [14, 31], [-31, 31]], 42, yellow, 3);
  const nose = slab([[12, 9], [31, 9], [37, 15], [38, 34], [30, 44], [18, 46], [12, 46]], 26, yellow, 3);
  const stripe = slab([[-31, 15], [13, 15], [13, 19], [-31, 19]], 43, color, 0.6);
  const seatBack = slab([[-30, 31], [-22, 31], [-24, 52], [-31, 52]], 38, "#3a2a20", 2);
  const seat = slab([[-24, 31], [-8, 31], [-8, 38], [-24, 38]], 36, "#3a2a20", 2);
  const roof = slab([[-34, 70], [-33, 76], [-22, 82], [18, 82], [27, 76], [28, 70]], 46, "#1c1c1c", 2);
  const back = slab([[-34, 31], [-31, 31], [-31, 72], [-34, 72]], 44, "#1c1c1c", 1);
  const pillarL = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 30, 6), mat("#1c1c1c")); pillarL.position.set(24, 58, -12);
  const pillarR = pillarL.clone(); pillarR.position.z = 12;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(24, 26), glassMat); glass.rotation.y = Math.PI / 2; glass.rotation.z = 0.12; glass.position.set(25, 58, 0);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 2, 12), mat("#fff3b0")); lamp.rotation.z = Math.PI / 2; lamp.position.set(41.2, 30, 0);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 24, 6), mat("#9a9a9a")); bar.rotation.x = Math.PI / 2; bar.position.set(18, 50, 0);
  const meter = new THREE.Mesh(new THREE.BoxGeometry(4, 6, 8), mat("#222")); meter.position.set(20, 50, 6);
  const driver = rider(color); driver.scale.setScalar(0.8); driver.position.set(6, 39, 0);
  const wf = wheel(8.5); wf.position.set(30, 8.5, 0);
  const wl = wheel(9.5, 7); wl.position.set(-17, 9.5, -21.5);
  const wr = wheel(9.5, 7); wr.position.set(-17, 9.5, 21.5);
  g.add(tub, nose, stripe, seatBack, seat, roof, back, pillarL, pillarR, glass, lamp, bar, meter, driver, wf, wl, wr);
  return g;
}

const tube = (r, len, c) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), typeof c === "string" ? mat(c) : c); return m; };
const chrome = new THREE.MeshPhongMaterial({ color: "#c9ccd0", specular: "#ffffff", shininess: 120 });
function bike(color) {
  // classic Kerala bullet: teardrop tank, finned engine, chrome exhaust, round headlamp
  const g = new THREE.Group();
  const frame1 = tube(1.6, 40, "#1d1d1d"); frame1.rotation.z = Math.PI / 2 - 0.12; frame1.position.set(2, 24, 0);
  const frame2 = tube(1.6, 26, "#1d1d1d"); frame2.rotation.z = 0.7; frame2.position.set(8, 15, 0);
  const tank = new THREE.Mesh(new THREE.SphereGeometry(8, 16, 12), new THREE.MeshPhongMaterial({ color, specular: "#ffffff", shininess: 80 })); tank.scale.set(1.45, 0.72, 0.85); tank.position.set(9, 29, 0);
  const badge = new THREE.Mesh(new THREE.CircleGeometry(2.2, 12), chrome); badge.position.set(9, 29, 6.9);
  const seat = slab([[-20, 26], [-2, 26], [0, 30], [-18, 31]], 11, "#2a1d14", 1.5);
  const engine = slab([[-6, 6], [10, 6], [12, 20], [-4, 21]], 12, "#6d7073", 1.2);
  for (let k = 0; k < 4; k++) { const fin = new THREE.Mesh(new THREE.BoxGeometry(14, 0.9, 13), chrome); fin.position.set(4, 12 + k * 2.4, 0); g.add(fin); }
  const exhaust = tube(2, 34, chrome); exhaust.rotation.z = Math.PI / 2 - 0.06; exhaust.position.set(-12, 9, 7.5);
  const forkL = tube(1.2, 28, chrome); forkL.rotation.z = -0.38; forkL.position.set(24, 22, -3.5);
  const forkR = forkL.clone(); forkR.position.z = 3.5;
  const bar = tube(0.9, 30, chrome); bar.rotation.x = Math.PI / 2; bar.position.set(20, 37, 0);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(4, 12, 10), chrome); lamp.scale.set(0.8, 1, 1); lamp.position.set(26, 31, 0);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(3.4, 14), mat("#fff3b0")); lens.rotation.y = Math.PI / 2; lens.position.set(29.3, 31, 0);
  const guardF = new THREE.Mesh(new THREE.TorusGeometry(12, 1.6, 6, 14, Math.PI * 0.9), mat(color)); guardF.position.set(27, 11, 0); guardF.rotation.z = 0.15;
  const guardB = new THREE.Mesh(new THREE.TorusGeometry(12.5, 2, 6, 14, Math.PI * 0.9), mat(color)); guardB.position.set(-22, 11, 0); guardB.rotation.z = 0.3;
  const wf = wheel(11, 5); wf.position.set(27, 11, 0);
  const wb = wheel(11, 6); wb.position.set(-22, 11, 0);
  const r = rider(color); r.position.set(-8, 29, 0);
  g.add(frame1, frame2, tank, badge, seat, engine, exhaust, forkL, forkR, bar, lamp, lens, guardF, guardB, wf, wb, r);
  return g;
}

function scooty(color) {
  // step-through scooter: rounded side panels, front apron, flat floor, small wheels
  const g = new THREE.Group();
  const shiny = new THREE.MeshPhongMaterial({ color, specular: "#ffffff", shininess: 70 });
  const body = slab([[-25, 14], [-8, 14], [-7, 21], [-10, 29], [-23, 30], [-28, 23]], 15, shiny, 2.5);
  const floor = slab([[-6, 9], [14, 9], [14, 13], [-6, 13]], 16, "#2a2a2a", 1);
  const apron = slab([[12, 9], [18, 9], [22, 34], [20, 44], [15, 44], [14, 30]], 20, shiny, 2.5);
  const seat = slab([[-26, 31], [-6, 30], [-5, 34], [-24, 36]], 14, "#2a1d14", 2);
  const head = slab([[16, 42], [24, 42], [25, 47], [16, 48]], 18, shiny, 2);
  const lamp = new THREE.Mesh(new THREE.CircleGeometry(2.6, 12), mat("#fff3b0")); lamp.rotation.y = Math.PI / 2; lamp.position.set(26.2, 44.5, 0);
  const bar = tube(0.8, 26, chrome); bar.rotation.x = Math.PI / 2; bar.position.set(18, 47, 0);
  const mirrorL = new THREE.Mesh(new THREE.SphereGeometry(2, 8, 6), chrome); mirrorL.position.set(17, 54, -9);
  const mirrorR = mirrorL.clone(); mirrorR.position.z = 9;
  const wf = wheel(8, 5); wf.position.set(20, 8, 0);
  const wb = wheel(8, 6); wb.position.set(-18, 8, 0);
  const r = rider(color); r.position.set(-12, 34, 0);
  g.add(body, floor, apron, seat, head, lamp, bar, mirrorL, mirrorR, wf, wb, r);
  return g;
}

function jeep(color) {
  const g = new THREE.Group();
  const body = slab([[-34, 12], [33, 12], [36, 18], [36, 33], [14, 35], [12, 40], [-34, 40]], 46, "#5b6b3a", 3);
  const hood = slab([[12, 33], [35, 31], [35, 36], [12, 38]], 42, "#4e5d31", 1.5);
  const arches = [[22, -23.6], [22, 23.6], [-20, -23.6], [-20, 23.6]].map(([x, z]) => { const a = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 3, 14, 1, false, 0, Math.PI), mat("#2a2a2a")); a.rotation.x = Math.PI / 2; a.rotation.z = Math.PI / 2; a.rotation.y = 0; a.position.set(x, 12, z); a.rotation.set(Math.PI / 2, 0, 0); return a; });
  const grill = slab([[37, 16], [39.6, 16], [39.6, 30], [37, 30]], 30, "#2a2a2a", 0.5);
  const lampL = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 2, 12), mat("#fff3b0")); lampL.rotation.z = Math.PI / 2; lampL.position.set(39.6, 27, -15);
  const lampR = lampL.clone(); lampR.position.z = 15;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(40, 16), glassMat); glass.rotation.y = Math.PI / 2; glass.rotation.z = 0.2; glass.position.set(12.5, 47, 0);
  const frame = slab([[11, 39], [14, 39], [11.5, 56], [8.5, 56]], 44, "#2a2a2a", 0.8);
  const roll = slab([[-21, 40], [-17, 40], [-17, 62], [-21, 62]], 44, "#2a2a2a", 1);
  const rollTop = slab([[-21, 59], [10, 55], [10, 58], [-21, 62]], 44, "#2a2a2a", 1);
  const stripe = slab([[-34, 24], [36, 24], [36, 28], [-34, 28]], 47, color, 0.5);
  const seats = slab([[-30, 30], [4, 30], [4, 36], [-30, 36]], 38, "#3a2a20", 2);
  const spare = wheel(10, 7); spare.rotation.y = Math.PI / 2; spare.position.set(-37, 28, 0); spare.userData.wheel = false;
  const driver = rider(color); driver.scale.setScalar(0.85); driver.position.set(-2, 34, -9);
  const ws = [[22, -23], [22, 23], [-20, -23], [-20, 23]].map(([x, z]) => { const w = wheel(11.5, 8); w.position.set(x, 11.5, z); return w; });
  g.add(body, hood, ...arches, grill, lampL, lampR, glass, frame, roll, rollTop, stripe, seats, spare, driver, ...ws);
  return g;
}

// a family car (hatchback): rounded body in the player's colour, glass all round, alloy wheels
const carPaint = new Map();
function car(color) {
  const g = new THREE.Group();
  const col = color && color !== "#ffffff" ? color : "#d8dde2";
  if (!carPaint.has(col)) carPaint.set(col, new THREE.MeshPhongMaterial({ color: col, specular: "#ffffff", shininess: 70 }));
  const paint = carPaint.get(col);
  const body = slab([[-38, 10], [36, 10], [40, 16], [40, 27], [30, 31], [-38, 32]], 44, paint, 4);
  const cabin = slab([[-34, 31], [16, 31], [6, 50], [-28, 51], [-35, 42]], 40, paint, 4);
  const glassF = new THREE.Mesh(new THREE.PlaneGeometry(36, 22), glassMat); glassF.rotation.y = Math.PI / 2; glassF.rotation.x = 0; glassF.rotation.z = 0.95; glassF.position.set(11.6, 40.6, 0);
  const sideL = slab([[-31, 34], [10, 34], [3, 47], [-26, 48], [-31, 41]], 41, glassMat, 0.4);
  const glassB = new THREE.Mesh(new THREE.PlaneGeometry(32, 14), glassMat); glassB.rotation.y = -Math.PI / 2; glassB.rotation.z = -0.5; glassB.position.set(-35.5, 44, 0);
  const pillar = slab([[-12, 32], [-9, 32], [-10, 50], [-13, 50]], 41.4, paint, 0.5);
  const grille = slab([[39, 15], [41.5, 15], [41.5, 22], [39, 22]], 26, "#1b1b1b", 0.4);
  const bumperF = slab([[36, 8], [42, 8], [42, 14], [36, 14]], 44, "#2b2b2b", 1.5);
  const bumperB = slab([[-41, 8], [-36, 8], [-36, 14], [-41, 14]], 44, "#2b2b2b", 1.5);
  const lampMat = mat("#fff6c8"), tail = mat("#c0392b");
  const lamps = [-14, 14].flatMap((z) => { const l = new THREE.Mesh(new THREE.BoxGeometry(2, 4, 9), lampMat); l.position.set(40.8, 25, z); const t = new THREE.Mesh(new THREE.BoxGeometry(2, 5, 7), tail); t.position.set(-38.6, 26, z); return [l, t]; });
  const mirror = [-23, 23].map((z) => { const m = box(4, 4, 5, "#1b1b1b"); m.position.set(12, 36, z); return m; });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(14, 4), new THREE.MeshBasicMaterial({ map: wordTex("KL 07", "#ffffff", "#111111") })); plate.rotation.y = Math.PI / 2; plate.position.set(42.2, 11, 0);
  const driver = rider(color); driver.scale.setScalar(0.8); driver.position.set(-6, 26, -9);
  const ws = [[24, -22], [24, 22], [-24, -22], [-24, 22]].map(([x, z]) => { const w = wheel(10.5, 7); w.position.set(x, 10.5, z); return w; });
  g.add(body, cabin, glassF, sideL, glassB, pillar, grille, bumperF, bumperB, ...lamps, ...mirror, plate, driver, ...ws);
  return g;
}

// police jeep: white with a blue band, a red-blue light bar and POLICE on the bonnet
function pjeep(color) {
  const g = jeep(color);
  g.traverse((o) => { if (o.isMesh && o.material === mat("#5b6b3a")) o.material = mat("#f2f2ee"); else if (o.isMesh && o.material === mat("#4e5d31")) o.material = mat("#e8e8e2"); });
  const band = box(65, 5, 45, "#2a4fa8"); band.position.set(0, 20, 0);
  const red = box(6, 5, 12, "#e02020"), blue = box(6, 5, 12, "#2050e0");
  red.position.set(-4, 64, -8); blue.position.set(-4, 64, 8);
  red.userData.siren = "r"; blue.userData.siren = "b";
  const word = new THREE.Mesh(new THREE.PlaneGeometry(30, 9), new THREE.MeshBasicMaterial({ map: wordTex("POLICE", "#2a4fa8", "#ffffff") }));
  word.rotation.x = -Math.PI / 2; word.rotation.z = -Math.PI / 2; word.position.set(24, 40.5, 0);
  g.add(band, red, blue, word);
  return g;
}
// the thieves' getaway jeep: rusty maroon with a dented spare
function kjeep(color) {
  const g = jeep(color);
  g.traverse((o) => { if (o.isMesh && o.material === mat("#5b6b3a")) o.material = mat("#6e2a22"); else if (o.isMesh && o.material === mat("#4e5d31")) o.material = mat("#5a221b"); });
  const rust = box(20, 10, 45.5, "#8a5a2a"); rust.position.set(-20, 18, 0);
  g.add(rust);
  return g;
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
const JEEP = [[-2, 30, 9], [-24, 30, -9], [-24, 30, 9]];
const SEATS = {
  jeep: JEEP, pjeep: JEEP, kjeep: JEEP,
  auto: [[-12, 34, -8], [-12, 34, 8]], bike: [[-19, 28, 0]], scooty: [[-18, 31, 0]], bus: [],
  boat: [[-6, 18, 10], [-26, 18, -10], [-26, 18, 10]],
  houseboat: [[-8, 22, 12], [-28, 22, -12], [-28, 22, 12]],
  plane: [],
  heli: [[8, 22, 10], [-14, 22, -10], [-14, 22, 10]],
};
const SEAT_SCALE = { auto: 0.8, bike: 1, scooty: 1 };
export function seatRiders(g, n, colors = [], veh = "jeep") {
  for (const r of g.userData.extra || []) g.remove(r);
  g.userData.extra = [];
  const seats = SEATS[veh] || JEEP;
  for (let i = 0; i < Math.min(seats.length, n); i++) {
    const r = rider(colors[i] || "#e63946"); r.scale.setScalar(SEAT_SCALE[veh] || 0.85); r.position.set(...seats[i]); g.add(r); g.userData.extra.push(r);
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
  // Kerala private bus: rounded red body, cream band, a long row of windows, destination board
  const g = new THREE.Group();
  const body = slab([[-60, 8], [58, 8], [61, 14], [62, 72], [58, 80], [-58, 80], [-61, 76], [-61, 12]], 56, "#c62828", 4);
  const band = slab([[-61, 44], [62, 44], [62, 50], [-61, 50]], 57.5, "#f2c230", 0.5);
  const roof = slab([[-58, 78], [57, 78], [55, 84], [-56, 84]], 50, "#efe6d2", 2);
  const stripe = slab([[-61, 18], [61, 18], [61, 22], [-61, 22]], 57, color, 0.5);
  const win = [];
  for (let x = -52; x <= 40; x += 15.5) for (const z of [-28.4, 28.4]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(13, 20), glassMat); w.position.set(x, 62, z); if (z < 0) w.rotation.y = Math.PI; win.push(w); }
  const front = new THREE.Mesh(new THREE.PlaneGeometry(48, 26), glassMat); front.rotation.y = Math.PI / 2; front.position.set(66.3, 58, 0);
  if (!busSign) busSign = new THREE.MeshBasicMaterial({ map: signTex("ERNAKULAM") });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(40, 8), busSign); sign.rotation.y = Math.PI / 2; sign.position.set(66.4, 76, 0);
  const lampL = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 2, 12), mat("#fff3b0")); lampL.rotation.z = Math.PI / 2; lampL.position.set(65.6, 22, -20);
  const lampR = lampL.clone(); lampR.position.z = 20;
  const ws = [[38, -26], [38, 26], [-36, -26], [-36, 26]].map(([x, z]) => { const w = wheel(12, 8); w.position.set(x, 12, z); return w; });
  g.add(body, band, roof, stripe, ...win, front, sign, lampL, lampR, ...ws);
  return g;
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
