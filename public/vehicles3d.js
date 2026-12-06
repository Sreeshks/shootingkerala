/* Low-poly Kerala vehicles, built from simple shapes. Every model faces +x. */
import * as THREE from "three";

const mats = new Map();
const mat = (c) => { if (!mats.has(c)) mats.set(c, new THREE.MeshLambertMaterial({ color: c })); return mats.get(c); };
const box = (w, h, d, c) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c));
const SKIN = "#8d5a3b";

function wheel(r, w = 6) {
  const g = new THREE.CylinderGeometry(r, r, w, 14);
  g.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(g, mat("#1e1e1e"));
  const hub = new THREE.Mesh(new THREE.BoxGeometry(r * 1.2, r * 0.35, w + 0.5), mat("#9a9a9a"));
  m.add(hub);
  m.userData.wheel = true;
  return m;
}

// sitting rider in banian + mundu with a thorthu in the player's colour
function rider(color) {
  const g = new THREE.Group();
  g.userData.rider = true;
  const legs = box(18, 8, 14, "#f4f1e6"); legs.position.set(4, 0, 0);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(9, 8, 22, 10), mat("#f4f1e6")); torso.position.set(-2, 14, 0);
  const towel = box(4, 22, 18.5, color); towel.position.set(-2, 15, 0); towel.rotation.x = 0.55;
  const head = new THREE.Mesh(new THREE.SphereGeometry(7.5, 12, 10), mat(SKIN)); head.position.set(-1, 31, 0);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(8, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2.2), mat("#1b1410")); hair.position.set(-2, 32, 0); hair.rotation.z = 0.35;
  const stache = box(1.6, 1.6, 7, "#1b1410"); stache.position.set(6.6, 29, 0);
  const armGeo = new THREE.CylinderGeometry(2.6, 2.4, 20, 6); armGeo.rotateZ(Math.PI / 2.6);
  const armL = new THREE.Mesh(armGeo, mat(SKIN)); armL.position.set(8, 17, -8);
  const armR = new THREE.Mesh(armGeo, mat(SKIN)); armR.position.set(8, 17, 8);
  g.add(legs, torso, towel, head, hair, stache, armL, armR);
  return g;
}

function auto(color) {
  const g = new THREE.Group();
  const body = box(50, 26, 40, "#f4c430"); body.position.set(0, 22, 0);
  const nose = box(16, 22, 22, "#f4c430"); nose.position.set(30, 20, 0);
  const stripe = box(51, 4, 41, color); stripe.position.set(0, 14, 0);
  const canopy = box(46, 6, 44, "#1c1c1c"); canopy.position.set(-2, 62, 0);
  const pillarF = box(3, 30, 36, "#1c1c1c"); pillarF.position.set(20, 48, 0);
  const pillarB = box(3, 30, 40, "#1c1c1c"); pillarB.position.set(-24, 48, 0);
  const glass = box(2, 18, 30, "#cfe8ff"); glass.position.set(22, 48, 0);
  const seat = box(14, 8, 36, "#3a2a20"); seat.position.set(-12, 38, 0);
  const driver = rider(color); driver.scale.setScalar(0.8); driver.position.set(6, 36, 0);
  const wf = wheel(8); wf.position.set(32, 8, 0);
  const wl = wheel(9); wl.position.set(-16, 9, -20);
  const wr = wheel(9); wr.position.set(-16, 9, 20);
  g.add(body, nose, stripe, canopy, pillarF, pillarB, glass, seat, driver, wf, wl, wr);
  return g;
}

function bike(color) {
  const g = new THREE.Group();
  const frame = box(42, 8, 8, "#262626"); frame.position.set(0, 20, 0);
  const tank = new THREE.Mesh(new THREE.SphereGeometry(9, 12, 8), mat(color)); tank.scale.set(1.4, 0.8, 0.9); tank.position.set(8, 28, 0);
  const seat = box(18, 5, 10, "#3a2a20"); seat.position.set(-10, 28, 0);
  const engine = box(14, 12, 10, "#7a7a7a"); engine.position.set(0, 13, 0);
  const fork = box(4, 26, 4, "#9a9a9a"); fork.position.set(24, 20, 0); fork.rotation.z = -0.35;
  const bar = box(4, 4, 30, "#9a9a9a"); bar.position.set(20, 34, 0);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(4, 10, 8), mat("#fff3b0")); lamp.position.set(26, 30, 0);
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 26, 8), mat("#b8b8b8")); exhaust.rotation.z = Math.PI / 2; exhaust.position.set(-10, 10, 8);
  const wf = wheel(11, 5); wf.position.set(27, 11, 0);
  const wb = wheel(11, 6); wb.position.set(-22, 11, 0);
  const r = rider(color); r.position.set(-6, 26, 0); r.rotation.z = -0.15;
  g.add(frame, tank, seat, engine, fork, bar, lamp, exhaust, wf, wb, r);
  return g;
}

function scooty(color) {
  const g = new THREE.Group();
  const deck = box(30, 6, 16, "#2a2a2a"); deck.position.set(0, 10, 0);
  const body = new THREE.Mesh(new THREE.SphereGeometry(12, 14, 10), mat(color)); body.scale.set(1.5, 0.9, 0.8); body.position.set(-10, 22, 0);
  const shield = box(6, 30, 18, color); shield.position.set(16, 24, 0); shield.rotation.z = -0.25;
  const bar = box(4, 4, 24, "#d0d0d0"); bar.position.set(18, 40, 0);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(3.5, 10, 8), mat("#fff3b0")); lamp.position.set(21, 37, 0);
  const seat = box(18, 5, 12, "#3a2a20"); seat.position.set(-10, 32, 0);
  const wf = wheel(8, 5); wf.position.set(18, 8, 0);
  const wb = wheel(8, 6); wb.position.set(-16, 8, 0);
  const r = rider(color); r.position.set(-6, 30, 0);
  g.add(deck, body, shield, bar, lamp, seat, wf, wb, r);
  return g;
}

function jeep(color) {
  const g = new THREE.Group();
  const body = box(64, 22, 44, "#5b6b3a"); body.position.set(0, 22, 0);
  const hood = box(20, 8, 40, "#4e5d31"); hood.position.set(24, 36, 0);
  const grill = box(2, 16, 34, "#2a2a2a"); grill.position.set(33, 26, 0);
  const lampL = new THREE.Mesh(new THREE.SphereGeometry(3.5, 10, 8), mat("#fff3b0")); lampL.position.set(33, 28, -14);
  const lampR = lampL.clone(); lampR.position.z = 14;
  const glass = box(2, 14, 40, "#cfe8ff"); glass.position.set(13, 42, 0); glass.rotation.z = 0.2;
  const roll = box(4, 30, 44, "#2a2a2a"); roll.position.set(-18, 46, 0);
  const rollTop = box(30, 4, 44, "#2a2a2a"); rollTop.position.set(-4, 60, 0);
  const stripe = box(65, 4, 45, color); stripe.position.set(0, 26, 0);
  const spare = wheel(10, 6); spare.rotation.y = Math.PI / 2; spare.position.set(-35, 28, 0); spare.userData.wheel = false;
  const driver = rider(color); driver.scale.setScalar(0.85); driver.position.set(-2, 30, -9);
  const ws = [[22, -24], [22, 24], [-20, -24], [-20, 24]].map(([x, z]) => { const w = wheel(11, 8); w.position.set(x, 11, z); return w; });
  g.add(body, hood, grill, lampL, lampR, glass, roll, rollTop, stripe, spare, driver, ...ws);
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
  const g = new THREE.Group();
  const lower = box(118, 30, 54, "#c62828"); lower.position.set(0, 28, 0);
  const band = box(119, 8, 55, "#f2c230"); band.position.set(0, 46, 0);
  const windows = box(110, 22, 55.5, "#2b3a44"); windows.position.set(0, 61, 0);
  const pillars = [];
  for (let x = -48; x <= 40; x += 16) { const p = box(3, 22, 56, "#c62828"); p.position.set(x, 61, 0); pillars.push(p); }
  const roof = box(118, 6, 54, "#efe6d2"); roof.position.set(0, 75, 0);
  const front = box(2, 22, 46, "#9fd0e8"); front.position.set(59.5, 60, 0);
  if (!busSign) busSign = new THREE.MeshBasicMaterial({ map: signTex("ERNAKULAM") });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(40, 8), busSign); sign.rotation.y = Math.PI / 2; sign.position.set(60.6, 70, 0);
  const stripe = box(119, 4, 55, color); stripe.position.set(0, 18, 0);
  const ws = [[38, -27], [38, 27], [-36, -27], [-36, 27]].map(([x, z]) => { const w = wheel(12, 8); w.position.set(x, 12, z); return w; });
  g.add(lower, band, windows, ...pillars, roof, front, sign, stripe, ...ws);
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

const BUILDERS = { auto, bike, scooty, jeep, bus, pjeep, kjeep, boat, houseboat, plane, heli };

export function buildVehicle(id, color, noRider = false) {
  const g = (BUILDERS[id] || auto)(color);
  if (noRider) { const riders = []; g.traverse((o) => { if (o.userData && o.userData.rider) riders.push(o); }); riders.forEach((o) => o.parent.remove(o)); }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  g.userData.wheels = [];
  g.traverse((o) => { if (o.userData && o.userData.wheel) g.userData.wheels.push(o); });
  g.userData.rotors = [];
  g.traverse((o) => { if (o.userData && o.userData.rotor) g.userData.rotors.push(o); });
  g.userData.sirens = []; g.traverse((o) => { if (o.userData && o.userData.siren) g.userData.sirens.push(o); });
  return g;
}
