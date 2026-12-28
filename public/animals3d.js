/* Animals, sculpted from smooth shapes with jointed legs: the Kerala temple tusker (plain or in
   full Pooram dress with nettipattam, bells and riders holding the muthukuda), street dogs, cows,
   and the zoo's tiger, lion, deer and peacock. Everything faces +x. */
import * as THREE from "three";
import { attachBeast } from "./beast3d.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { buildPerson, seatPerson } from "./person3d.js";

const mats = new Map();
const mat = (c, extra) => { const k = c + (extra ? JSON.stringify(extra) : ""); if (!mats.has(k)) { const m = new THREE.MeshLambertMaterial({ color: c, ...(extra || {}) }); m.userData.shared = true; mats.set(k, m); } return mats.get(k); };
const S = (m) => { m.castShadow = true; return m; };
const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
const sph = (r, sx, sy, sz, seg = 12) => { const g = new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)); g.scale(sx, sy, sz); return g; };
// a tube along a curve that narrows from r0 to r1 (trunks, tails, necks)
function taperTube(points, r0, r1, seg = 16, radial = 10) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, seg, 1, radial, false);
  const pos = g.attributes.position, c = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, r = r0 + (r1 - r0) * t; curve.getPointAt(t, c);
    for (let j = 0; j <= radial; j++) { const k = i * (radial + 1) + j; p.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c); pos.setXYZ(k, p.x, p.y, p.z); }
  }
  g.computeVertexNormals();
  return g;
}
// a leg on a hip/shoulder pivot: upper and lower part with a knee, foot at the ground
function leg(len, r0, r1, m, foot) {
  const g = new THREE.Group();
  const up = new THREE.CylinderGeometry(r0, r0 * 0.82, len * 0.52, 12); up.translate(0, -len * 0.26, 0);
  g.add(S(new THREE.Mesh(up, m)));
  const knee = new THREE.Group(); knee.position.y = -len * 0.5; g.add(knee);
  const lo = new THREE.CylinderGeometry(r0 * 0.8, r1, len * 0.5, 12); lo.translate(0, -len * 0.25, 0);
  knee.add(S(new THREE.Mesh(lo, m)));
  knee.add(new THREE.Mesh(new THREE.SphereGeometry(r0 * 0.8, 10, 8), m));
  if (foot) knee.add(foot(len * 0.5));
  g.userData.knee = knee;
  return g;
}
// wrinkled grey skin
let skinTex = null;
function elephantSkin() {
  if (skinTex) return skinTex;
  const c = document.createElement("canvas"); c.width = 128; c.height = 128;
  const g = c.getContext("2d"); g.fillStyle = "#8f8780"; g.fillRect(0, 0, 128, 128);
  let s = 9; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(${r() < 0.5 ? "40,36,32" : "150,140,130"},${0.25 + r() * 0.25})`; g.lineWidth = 1; g.beginPath(); const x = r() * 128, y = r() * 128; g.moveTo(x, y); g.quadraticCurveTo(x + 6, y + (r() - 0.5) * 4, x + 10 + r() * 10, y + (r() - 0.5) * 3); g.stroke(); }
  skinTex = new THREE.CanvasTexture(c); skinTex.colorSpace = THREE.SRGBColorSpace; skinTex.wrapS = skinTex.wrapT = THREE.RepeatWrapping; skinTex.repeat.set(3, 2);
  return skinTex;
}
let nettiTex = null;
function nettipattamTex() {
  if (nettiTex) return nettiTex;
  const c = document.createElement("canvas"); c.width = 128; c.height = 256;
  const g = c.getContext("2d"); g.fillStyle = "#7a0f12"; g.fillRect(0, 0, 128, 256);
  // rows of golden discs getting smaller towards the trunk, a big boss at the top
  for (let row = 0; row < 11; row++) {
    const y = 18 + row * 22, n = Math.max(1, 5 - Math.floor(row / 3)), rr = 9 - row * 0.4;
    for (let k = 0; k < n; k++) {
      const x = 64 + (k - (n - 1) / 2) * 22;
      const gr = g.createRadialGradient(x - 3, y - 3, 1, x, y, rr); gr.addColorStop(0, "#fff3b0"); gr.addColorStop(0.5, "#e7b93a"); gr.addColorStop(1, "#8a5f10");
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
    }
  }
  g.strokeStyle = "#f2cf5a"; g.lineWidth = 6; g.strokeRect(3, 3, 122, 250);
  nettiTex = new THREE.CanvasTexture(c); nettiTex.colorSpace = THREE.SRGBColorSpace;
  return nettiTex;
}

// ---------------------------------------------------------------------------------- elephant
let clothM = null;
function clothMat() {
  if (clothM) return clothM; const c = document.createElement("canvas"); c.width = 256; c.height = 512; const g = c.getContext("2d"); g.fillStyle = "#8f0d18"; g.fillRect(0, 0, 256, 512);
  g.strokeStyle = "#e2ad35"; g.lineWidth = 14; g.strokeRect(9, 9, 238, 494); g.lineWidth = 4; g.strokeRect(26, 26, 204, 460); g.fillStyle = "#e9bd4a"; for (let y = 46; y < 480; y += 34) for (let x = 46; x < 220; x += 34) { g.beginPath(); g.arc(x + (y % 68 ? 0 : 0), y, 4.5, 0, 7); g.fill(); g.beginPath(); g.arc(x + 17, y + 17, 2.2, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; clothM = new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.75 }); clothM.userData.shared = true; return clothM;
}
const goldM = new THREE.MeshStandardMaterial({ color: "#d99e24", metalness: 0.92, roughness: 0.28, envMapIntensity: 1.7 }); goldM.userData.shared = true;
const ivory = new THREE.MeshStandardMaterial({ color: "#e9dfc6", roughness: 0.32 }); ivory.userData.shared = true;
const skinMats = new Map();
const skinMat = (tone) => { if (!skinMats.has(tone)) { const m = new THREE.MeshLambertMaterial({ map: elephantSkin(), color: tone }); m.userData.shared = true; skinMats.set(tone, m); } return skinMats.get(tone); };
const nettiMats = { m: null };
export function buildElephant(opts = {}) {
  const g = new THREE.Group();
  const skin = skinMat(opts.tone || "#bdb5ad");
  const H = 135;                                   // shoulder height
  // body: a long, deep barrel with the back rising to the shoulders
  const body = S(new THREE.Mesh(sph(1, 78, 52, 48, 14), skin)); body.position.set(-8, H - 30, 0); g.add(body);
  const shoulder = S(new THREE.Mesh(sph(1, 42, 50, 46, 14), skin)); shoulder.position.set(34, H - 24, 0); g.add(shoulder);
  const rump = S(new THREE.Mesh(sph(1, 40, 44, 44, 14), skin)); rump.position.set(-56, H - 34, 0); g.add(rump);
  const belly = S(new THREE.Mesh(sph(1, 60, 30, 40, 14), skin)); belly.position.set(-6, H - 56, 0); g.add(belly);
  // head with the two domes, small eyes, ears, tusks and a long trunk
  const head = new THREE.Group(); head.position.set(80, H, 0); g.add(head);
  head.add(S(new THREE.Mesh(sph(1, 30, 36, 30, 14), skin)));
  for (const z of [-11, 11]) { const d = new THREE.Mesh(sph(1, 18, 16, 15, 14), skin); d.position.set(4, 26, z); head.add(d); }
  for (const z of [-21, 21]) {
    head.add(at(new THREE.Mesh(sph(1, 2.6, 2.2, 2.2, 8), mat("#1b1410")), 18, 8, z));
    // ear: a thick rounded flap hanging behind the eye
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(-26, 6, -34, -30, -20, -52); sh.bezierCurveTo(-8, -60, 6, -40, 4, -14); sh.lineTo(0, 0);
    const eg = new THREE.ExtrudeGeometry(sh, { depth: 2, bevelEnabled: true, bevelSize: 1.5, bevelThickness: 1.5, bevelSegments: 1, curveSegments: 6 });
    const ear = S(new THREE.Mesh(eg, skin)); ear.position.set(-4, 20, z > 0 ? 29 : -31); ear.rotation.y = z > 0 ? -0.5 : 0.5; head.add(ear);
  }
  const trunk = S(new THREE.Mesh(taperTube([[24, -6, 0], [36, -30, 0], [40, -62, 0], [38, -92, 0], [36, -112, 0], [44, -122, 0]], 13, 4.5, 14, 8), skin));
  head.add(trunk);
  if (opts.tusks !== false) {
    for (const z of [-12, 12]) { const t = S(new THREE.Mesh(taperTube([[18, -14, z], [32, -30, z * 1.1], [48, -38, z * 1.15], [62, -34, z * 1.2]], 4.2, 1.2, 12, 8), mat("#f4ecd8"))); head.add(t); }
  }
  // legs: thick columns with flat round feet and toenails
  const foot = () => { const f = new THREE.Group(); const pad = new THREE.Mesh(new THREE.CylinderGeometry(15, 16, 9, 16), skin); pad.position.y = -64 + 4.5; f.add(pad); for (let k = -1; k <= 1; k++) { const n = new THREE.Mesh(sph(1, 3, 3, 3.4, 8), mat("#e8dcc4")); n.position.set(14, -64 + 3, k * 7); f.add(n); } return f; };
  const legs = [];
  for (const [x, z] of [[38, -20], [38, 20], [-56, -20], [-56, 20]]) { const l = leg(128, 15, 13.5, skin, foot); l.position.set(x, 128, z); g.add(l); legs.push(l); }
  const tail = new THREE.Mesh(taperTube([[-92, H - 30, 0], [-100, H - 50, 0], [-102, H - 80, 0]], 3, 1.5, 10, 6), skin); g.add(tail);
  const tuft = new THREE.Mesh(sph(1, 3, 6, 3, 8), mat("#1b1410")); tuft.position.set(-102, H - 84, 0); g.add(tuft);
  g.userData.legs = legs; g.userData.head = head; g.userData.trunk = trunk; g.userData.gait = "walk";
  const bare = [...g.children];
  const D = new THREE.Group(); D.userData.dress = true;      // what it wears stays when the real tusker arrives
  const face = new THREE.Group();
  if (opts.dressed) {
    head.add(face);
    // Pooram dress: nettipattam on the face, bells, a red cloth on the back and three riders
    const net = new THREE.Mesh(new THREE.PlaneGeometry(36, 76, 1, 8), nettiMats.m || (nettiMats.m = Object.assign(new THREE.MeshLambertMaterial({ map: nettipattamTex(), side: THREE.DoubleSide }), { userData: { shared: true } })));
    { const p = net.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = (y + 38) / 76; p.setX(i, p.getX(i) * (0.35 + 0.65 * t)); p.setZ(i, -Math.pow(1 - t, 2) * 10); } net.geometry.computeVertexNormals(); }
    net.rotation.y = Math.PI / 2; const lean = new THREE.Group(); lean.add(net); lean.rotation.z = 0.30; lean.position.set(29, -10, 0); face.add(lean);
    // the velvet cloth, laid over the back and down both flanks
    const C = new THREE.PlaneGeometry(1, 1, 10, 24), cp = C.attributes.position; for (let i = 0; i < cp.count; i++) { const a = cp.getY(i) * 3.5, x = cp.getX(i) * 92 - 4; cp.setXYZ(i, x, 111 + 48.5 * Math.cos(a) + Math.sin(x * 0.2) * 0.6 * Math.abs(a), 41.5 * Math.sin(a)); } C.computeVertexNormals();
    D.add(S(new THREE.Mesh(C, clothMat())));

    for (let k = -2; k <= 2; k++) { const bell = new THREE.Mesh(new THREE.SphereGeometry(4, 8, 6), goldM); bell.position.set(56, H - 72 + Math.abs(k) * 6, k * 9); D.add(bell); }
    // riders: the one in front holds the muthukuda, the two behind wave aalavattam and venchamaram
    const umb = opts.umbrella || "#e0182a";
    const riders = [[30, "kuda"], [0, "aalavattam"], [-30, "venchamaram"]].filter(([, w], i) => (opts.free ? w === "kuda" || w === "venchamaram" && opts.riders > 1 : i < (opts.riders || 3)));
    for (const [x, what] of riders) {
      const r = buildPerson("mundu", "#f2c12e", "", { seat: true });
      r.scale.setScalar(0.92); r.position.set(x - 2, H + 20 - 40, 0); r.rotation.y = 0;
seatPerson(r, { up: true, wheel: null });
      D.add(r);
      const top = new THREE.Group(); top.position.set(x + 2, H + 20 + 72, 0); D.add(top);
      if (what === "kuda" && opts.free) { /* its umbrella is drawn with all the others in pooram3d.js */ } else if (what === "kuda") {
        // muthukuda: a layered, sequinned umbrella with hanging tassels
        top.add(at(new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 70, 6), goldM), 0, -20, 0));
        const c1 = new THREE.Mesh(new THREE.ConeGeometry(34, 16, 24, 1, true), mat(umb, { side: THREE.DoubleSide })); c1.position.y = 18; top.add(c1);
        const c2 = new THREE.Mesh(new THREE.CylinderGeometry(34, 34, 8, 24, 1, true), mat("#f2cf5a", { side: THREE.DoubleSide })); c2.position.y = 7; top.add(c2);
        for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; const t = new THREE.Mesh(new THREE.ConeGeometry(2.2, 9, 6), goldM); t.position.set(Math.cos(a) * 33, -1, Math.sin(a) * 33); t.rotation.x = Math.PI; top.add(t); }
        const knob = new THREE.Mesh(new THREE.SphereGeometry(3.4, 10, 8), goldM); knob.position.y = 28; top.add(knob);
        top.userData.spin = 1;
      } else if (what === "aalavattam") {
        top.add(at(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 50, 6), mat("#6b4426")), 0, -10, 0));
        for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; const f = new THREE.Mesh(sph(1, 3, 10, 1, 8), mat(k % 2 ? "#1f6fb0" : "#1f8a4a")); f.position.set(0, 18 + Math.sin(a) * 10, Math.cos(a) * 10); f.rotation.x = -a; top.add(f); const eye = new THREE.Mesh(new THREE.SphereGeometry(1.4, 6, 4), goldM); eye.position.set(0.6, 18 + Math.sin(a) * 18, Math.cos(a) * 18); top.add(eye); }
        top.userData.wave = 1;
      } else {
        top.add(at(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 40, 6), goldM), 0, -12, 0));
        const whisk = new THREE.Mesh(sph(1, 6, 16, 6, 10), mat("#fbfaf4")); whisk.position.y = 14; top.add(whisk);
        top.userData.wave = -1;
      }
    }
  }
  if (D.children.length) g.add(D);
  attachBeast(g, "elephant", 1.13, (b) => {
    // ivory tusks curving up from the lip
    if (opts.tusks !== false) for (const z of [-1, 1]) { const t = S(new THREE.Mesh(taperTube([[92, 99, z * 8], [101, 88, z * 10], [113, 80, z * 13], [127, 80, z * 14.5], [138, 86, z * 14]], 3.5, 0.9, 14, 10), ivory)); b.hang("Head", t, 0, 0, 0); }
    if (opts.dressed) { face.parent && face.parent.remove(face); face.rotation.z = 0.10; b.hang("Head", face, 71, 122, 0); }
    if (opts.still) g.userData.still = true;
  });
  void bare;
  return g;
}

// ---------------------------------------------------------------------------------- dog
const DOG_COATS = [["#b8844e", "#f2e6d0"], ["#2a2420", "#b8844e"], ["#e9dcc4", "#c9a77a"], ["#8a5a32", "#2a2420"], ["#d9b27a", "#ffffff"]];
export function buildDog(id = 0) {
  const g = new THREE.Group();
  const [c1, c2] = DOG_COATS[Math.abs(id) % DOG_COATS.length], fur = mat(c1), pale = mat(c2);
  const H = 30;
  g.add(S(at(new THREE.Mesh(sph(1, 17, 9, 8.5, 16), fur), -1, H, 0)));
  g.add(S(at(new THREE.Mesh(sph(1, 9, 9.5, 8, 14), fur), 10, H + 1, 0)));      // chest
  g.add(at(new THREE.Mesh(sph(1, 9, 5, 6.5, 12), pale), 6, H - 5, 0));     // pale belly
  const neck = S(new THREE.Mesh(taperTube([[14, H + 4, 0], [19, H + 11, 0], [21, H + 15, 0]], 5.4, 4.4, 6, 10), fur)); g.add(neck);
  const head = new THREE.Group(); head.position.set(22, H + 17, 0); g.add(head);
  head.add(S(new THREE.Mesh(sph(1, 6.4, 5.8, 5.6, 14), fur)));
  const snout = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.4, 7.5, 10), pale); snout.rotation.z = -Math.PI / 2; snout.position.set(7.2, -1.6, 0); head.add(snout);
  head.add(at(new THREE.Mesh(sph(1, 1.5, 1.2, 1.6, 8), mat("#141414")), 11, -0.8, 0));
  for (const z of [-2.6, 2.6]) {
    head.add(at(new THREE.Mesh(sph(1, 0.9, 1, 0.9, 6), mat("#141414")), 4.6, 1.6, z));
    const ear = new THREE.Mesh(new THREE.ConeGeometry(2.3, 6, 4), fur); ear.position.set(-0.5, 6.4, z * 1.25); ear.rotation.set(z > 0 ? 0.3 : -0.3, 0, -0.15); head.add(ear);
  }
  // the curled-up tail every Kerala street dog has
  const tail = new THREE.Mesh(taperTube([[-17, H + 2, 0], [-21, H + 9, 0], [-18, H + 15, 0], [-12, H + 14, 0]], 2.1, 1.1, 10, 6), fur); g.add(tail);
  const paw = (len) => { const f = new THREE.Mesh(sph(1, 2.4, 1.3, 1.8, 8), pale); f.position.set(1.2, -len + 1.2, 0); return f; };
  const legs = [];
  for (const [x, z] of [[11, -3.6], [11, 3.6], [-12, -3.8], [-12, 3.8]]) { const l = leg(H - 2, 2.4, 1.6, x > 0 ? fur : fur, paw); l.position.set(x, H - 1, z); g.add(l); legs.push(l); }
  g.userData.legs = legs; g.userData.tail = tail; g.userData.head = head;
  return g;
}

// ---------------------------------------------------------------------------------- cow
export function buildCow(id = 0) {
  const g = new THREE.Group();
  const coats = [["#f2ece0", "#d9cfbd"], ["#7a4a2a", "#5a341c"], ["#2b2622", "#4a403a"], ["#c9a77a", "#a5835a"]];
  const [c1, c2] = coats[Math.abs(id) % coats.length], hide = mat(c1), dark = mat(c2);
  const H = 64;
  g.add(S(at(new THREE.Mesh(sph(1, 34, 20, 17, 14), hide), -2, H, 0)));
  g.add(S(at(new THREE.Mesh(sph(1, 8, 6, 7, 12), hide), 20, H + 13, 0)));   // hump
  g.add(at(new THREE.Mesh(sph(1, 10, 12, 4, 12), hide), 28, H - 6, 0));    // dewlap
  const neck = S(new THREE.Mesh(taperTube([[24, H + 4, 0], [34, H + 8, 0], [40, H + 6, 0]], 9, 7, 6, 10), hide)); g.add(neck);
  const head = new THREE.Group(); head.position.set(43, H + 4, 0); g.add(head);
  const skull = S(new THREE.Mesh(sph(1, 9, 7, 6.5, 14), hide)); head.add(skull);
  const muzzle = new THREE.Mesh(sph(1, 6, 5, 5.5, 12), dark); muzzle.position.set(9, -5, 0); head.add(muzzle);
  for (const z of [-5.2, 5.2]) {
    head.add(at(new THREE.Mesh(sph(1, 1.1, 1.2, 1.1, 6), mat("#141414")), 5, 2.4, z));
    const horn = new THREE.Mesh(taperTube([[-2, 5, z * 0.7], [-1, 10, z * 1.3], [2, 14, z * 1.4]], 1.6, 0.5, 6, 6), mat("#d9cfb2")); head.add(horn);
    const ear = new THREE.Mesh(sph(1, 2, 4.5, 1, 8), hide); ear.position.set(-2, 2, z * 1.6); ear.rotation.x = z > 0 ? 1.1 : -1.1; head.add(ear);
  }
  const bell = new THREE.Mesh(new THREE.SphereGeometry(2.6, 8, 6), mat("#c9962b")); bell.position.set(33, H - 12, 0); g.add(bell);
  const tail = new THREE.Mesh(taperTube([[-35, H + 6, 0], [-38, H - 14, 0], [-38, H - 36, 0]], 1.6, 1, 10, 6), hide); g.add(tail);
  g.add(at(new THREE.Mesh(sph(1, 2.4, 5, 2.4, 8), mat("#1b1410")), -38, H - 40, 0));
  const hoof = (len) => { const f = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3, 4, 8), mat("#2a2420")); f.position.y = -len + 2; return f; };
  const legs = [];
  for (const [x, z] of [[22, -7], [22, 7], [-26, -7.5], [-26, 7.5]]) { const l = leg(H - 6, 4.6, 2.8, hide, hoof); l.position.set(x, H - 6, z); g.add(l); legs.push(l); }
  g.userData.legs = legs; g.userData.tail = tail; g.userData.head = head;
  return g;
}

// ---------------------------------------------------------------------------------- zoo
let tigerMat = null;
function tigerFur() {
  if (tigerMat) return tigerMat;
  const c = document.createElement("canvas"); c.width = 256; c.height = 128;
  const g = c.getContext("2d"); g.fillStyle = "#e2771f"; g.fillRect(0, 0, 256, 128);
  let s = 3; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.fillStyle = "#1b1410";
  for (let x = 6; x < 256; x += 14 + r() * 8) { g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= 128; y += 16) g.lineTo(x + Math.sin(y / 18 + x) * 4 + (y > 64 ? (y - 64) * 0.05 : 0), y); for (let y = 128; y >= 0; y -= 16) g.lineTo(x + 3 + r() * 2 + Math.sin(y / 18 + x) * 4, y); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  tigerMat = new THREE.MeshLambertMaterial({ map: t }); tigerMat.userData.shared = true;
  return tigerMat;
}
export function buildBigCat(kind) {
  const g = new THREE.Group();
  const tiger = kind === "tiger", col = tiger ? "#e2771f" : "#d4a24a", pale = mat("#f2e6d0");
  const fur = tiger ? tigerFur() : mat(col);
  const H = 48;
  g.add(S(at(new THREE.Mesh(sph(1, 30, 14, 13, 14), fur), 0, H, 0)));
  g.add(at(new THREE.Mesh(sph(1, 22, 8, 10, 14), pale), 2, H - 7, 0));
  const head = new THREE.Group(); head.position.set(32, H + 8, 0); g.add(head);
  head.add(S(new THREE.Mesh(sph(1, 11, 10, 10.5, 16), fur)));
  head.add(at(new THREE.Mesh(sph(1, 6, 5, 7, 12), pale), 8, -3, 0));
  head.add(at(new THREE.Mesh(sph(1, 1.6, 1.3, 2, 8), mat("#3a2016")), 13.5, -1, 0));
  for (const z of [-4.5, 4.5]) { head.add(at(new THREE.Mesh(sph(1, 1.4, 1.4, 1.4, 8), mat("#c9b23a")), 8.5, 3, z)); const ear = new THREE.Mesh(sph(1, 2.4, 3, 1.4, 8), fur); ear.position.set(-1, 9, z * 1.5); head.add(ear); }
  if (!tiger) { const mane = S(new THREE.Mesh(sph(1, 12, 15, 16, 14), mat("#6b3a14"))); mane.position.set(-4, 0, 0); head.add(mane); }
  const tail = new THREE.Mesh(taperTube([[-30, H + 4, 0], [-44, H - 2, 0], [-54, H + 6, 0], [-58, H + 14, 0]], 2.4, 1.6, 10, 6), fur); g.add(tail);
  const paw = (len) => { const f = new THREE.Mesh(sph(1, 4, 2.2, 3.4, 8), pale); f.position.set(1.5, -len + 2, 0); return f; };
  const legs = [];
  for (const [x, z] of [[20, -7], [20, 7], [-20, -7], [-20, 7]]) { const l = leg(H - 4, 5, 3.4, fur, paw); l.position.set(x, H - 4, z); g.add(l); legs.push(l); }
  g.userData.legs = legs; g.userData.tail = tail;
  return g;
}
export function buildDeer() {
  const g = new THREE.Group(), fur = mat("#a8693a"), pale = mat("#f2e6d0");
  const H = 52;
  g.add(S(at(new THREE.Mesh(sph(1, 22, 11, 9.5, 16), fur), 0, H, 0)));
  for (let k = 0; k < 10; k++) g.add(at(new THREE.Mesh(new THREE.SphereGeometry(1.1, 6, 4), pale), -14 + k * 3.2, H + 8 + (k % 2), k % 2 ? 4 : -4));
  g.add(S(new THREE.Mesh(taperTube([[16, H + 4, 0], [24, H + 18, 0], [27, H + 26, 0]], 4.6, 3.4, 6, 10), fur)));
  const head = new THREE.Group(); head.position.set(29, H + 28, 0); g.add(head);
  head.add(S(new THREE.Mesh(sph(1, 7.5, 4.6, 4.4, 12), fur)));
  head.add(at(new THREE.Mesh(sph(1, 1.4, 1.2, 1.4, 6), mat("#141414")), 7.2, -1, 0));
  for (const z of [-2.4, 2.4]) {
    const ant = new THREE.Mesh(taperTube([[-2, 3, z], [-4, 12, z * 2], [-2, 20, z * 3], [-6, 26, z * 3.4]], 0.9, 0.4, 10, 5), mat("#5a3a1e")); head.add(ant);
    const tine = new THREE.Mesh(taperTube([[-3, 10, z * 1.8], [2, 16, z * 2.4]], 0.6, 0.3, 4, 5), mat("#5a3a1e")); head.add(tine);
    const ear = new THREE.Mesh(sph(1, 1.6, 3.4, 0.8, 8), fur); ear.position.set(-2, 2, z * 2.2); ear.rotation.x = z > 0 ? 0.8 : -0.8; head.add(ear);
  }
  const hoof = (len) => { const f = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.4, 3, 6), mat("#1b1410")); f.position.y = -len + 1.5; return f; };
  const legs = [];
  for (const [x, z] of [[15, -4.5], [15, 4.5], [-16, -4.5], [-16, 4.5]]) { const l = leg(H - 4, 2.6, 1.4, fur, hoof); l.position.set(x, H - 4, z); g.add(l); legs.push(l); }
  g.userData.legs = legs;
  return g;
}
const M1 = 51.5; let fanMats = null;
// the peacock's train: opened into a great shimmering fan, or folded and trailing behind
function train(open) {
  if (!fanMats) fanMats = ["pfan", "ptrain"].map((n) => { const t = new THREE.TextureLoader().load(`/tex/${n}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.35, side: THREE.DoubleSide, metalness: 0.3, roughness: 0.42, envMapIntensity: 1.3 }); m.userData.shared = true; return m; });
  const g = new THREE.Group();
  if (open) { const f = new THREE.PlaneGeometry(150, 84, 20, 10), p = f.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) + 42; p.setXYZ(i, x, y, (x * x + y * y) * 0.0021); } f.computeVertexNormals(); const m = S(new THREE.Mesh(f, fanMats[0])); m.rotation.y = Math.PI / 2; m.rotation.order = "YXZ"; m.rotation.x = -0.16; m.position.set(-9, 20, 0); g.add(m); }
  else { const f = new THREE.PlaneGeometry(92, 44, 16, 8); f.rotateX(-Math.PI / 2); const p = f.attributes.position; for (let i = 0; i < p.count; i++) { const u = (p.getX(i) + 46) / 92, z = p.getZ(i); p.setXYZ(i, -8 - u * 88, 26 - 22 * Math.sin(u * 1.57) - z * z * 0.032 * (1 - u * 0.5) + 1.5, z * (0.55 + u * 0.6)); } f.computeVertexNormals(); g.add(S(new THREE.Mesh(f, fanMats[1]))); }
  g.traverse((o) => { o.userData.keep = true; }); return g;
}
export function buildPeacock() {
  const g = new THREE.Group(), blue = mat("#1a5fb4");
  g.add(S(at(new THREE.Mesh(sph(1, 9, 7, 6, 14), blue), 0, 22, 0)));
  g.add(S(new THREE.Mesh(taperTube([[6, 25, 0], [10, 34, 0], [11, 42, 0]], 2.6, 1.8, 6, 8), blue)));
  const head = new THREE.Mesh(sph(1, 2.8, 2.6, 2.4, 10), blue); head.position.set(12, 44, 0); g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.8, 3, 6), mat("#d9cfb2")); beak.rotation.z = -Math.PI / 2; beak.position.set(15.5, 43.6, 0); g.add(beak);
  for (let k = 0; k < 5; k++) { const cr = new THREE.Mesh(new THREE.SphereGeometry(0.7, 5, 4), blue); cr.position.set(11 - k * 0.4, 48 + k * 0.3, (k - 2) * 0.9); g.add(cr); }
  // the fan: feathers with eyes, opened up behind
  const fan = new THREE.Group(); fan.position.set(-6, 26, 0); g.add(fan);
  for (let k = 0; k < 21; k++) {
    const a = -1.35 + (k / 20) * 2.7;
    const f = new THREE.Mesh(sph(1, 1.5, 22, 3.2, 8), mat(k % 2 ? "#1f8a4a" : "#2ea862")); f.position.set(0, Math.cos(a) * 22, Math.sin(a) * 22); f.rotation.x = -a; fan.add(f);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(2.4, 8, 6), mat("#16357a")); eye.position.set(0.6, Math.cos(a) * 40, Math.sin(a) * 40); fan.add(eye);
    const ring = new THREE.Mesh(new THREE.SphereGeometry(1.3, 6, 4), mat("#e0b23a")); ring.position.set(1.2, Math.cos(a) * 40, Math.sin(a) * 40); fan.add(ring);
  }
  fan.rotation.z = 0.25;
  const legs = [];
  for (const z of [-2.5, 2.5]) { const l = leg(16, 0.9, 0.7, mat("#8a7a62")); l.position.set(0, 17, z); g.add(l); legs.push(l); }
  g.userData.legs = legs;
  return g;
}

export function buildAnimal(kind, id = 0, opts = {}) {
  const g = pick(kind, id, opts);
  // parts that move on their own stay separate when the model is merged
  for (const k of ["tail", "trunk"]) if (g.userData[k]) g.userData[k].userData.keep = true;
  const n = Math.abs(Number(id) || String(id).length * 7 + (String(id).charCodeAt(0) || 0));
  const real = kind === "dog" ? ["dog" + (n % 2), 1] : kind === "cow" ? [["cow0", "cow1", "goat0", "goat1", "bull"][n % 5], 1] : kind === "tiger" || kind === "lion" ? [kind, 1.08] : kind === "deer" ? ["deer", 1.05] : kind === "hen" ? [n % 4 ? "hen" : "rooster", 1.1] : null;
  if (real) attachBeast(g, real[0], real[1]);
  if (kind === "peacock") attachBeast(g, "peacock", 1.15, (b) => { const t = train(id % 2 === 0); t.scale.setScalar(1 / (M1 * 1.15)); b.root.add(t); g.userData.fan = t; });
  return g;
}
function pick(kind, id, opts) {
  switch (kind) {
    case "elephant": return buildElephant(opts);
    case "dog": return buildDog(id);
    case "cow": return buildCow(id);
    case "tiger": case "lion": return buildBigCat(kind);
    case "deer": return buildDeer();
    case "peacock": return buildPeacock();
    default: return buildDog(id);
  }
}

// walk cycle for four legs (left-fore, right-hind, right-fore, left-hind), tail wag, ear flap
export function animateAnimal(g, t, moving, amt = 1) {
  if (g.userData.beast) { g.userData.beast.update(t, moving, amt); if (g.userData.fan) g.userData.fan.rotation.x = Math.sin(performance.now() / 90) * 0.006; const D = g.children.find((c) => c.userData.dress); if (D) D.traverse((o) => { if (o.userData.spin) o.rotation.y = t * 0.6; if (o.userData.wave) o.rotation.x = Math.sin(t * 1.4) * 0.35 * o.userData.wave; }); return; }
  const legs = g.userData.legs || [];
  const a = moving ? amt : 0;
  const offs = legs.length === 4 ? [0, Math.PI, Math.PI * 1.5, Math.PI * 0.5] : [0, Math.PI];
  legs.forEach((l, i) => {
    const s = Math.sin(t + offs[i]);
    l.rotation.z = s * 0.42 * a;
    if (l.userData.knee) l.userData.knee.rotation.z = (i < 2 || legs.length === 2 ? 1 : -1) * Math.max(0, Math.cos(t + offs[i])) * 0.5 * a;
  });
  if (g.userData.tail) g.userData.tail.rotation.x = Math.sin(t * 2.2) * (moving ? 0.25 : 0.12);
  if (g.userData.trunk) g.userData.trunk.rotation.z = Math.sin(t * 0.6) * 0.06;
  if (g.userData.head) g.userData.head.rotation.z = Math.sin(t * 0.5) * 0.03;
  g.traverse((o) => { if (o.userData.spin) o.rotation.y = t * 0.6; if (o.userData.wave) o.rotation.x = Math.sin(t * 1.4) * 0.35 * o.userData.wave; });
}
void mergeGeometries;
