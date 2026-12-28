/* Player characters (with shop outfits) and the weapon models. Everything faces +x. */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { lookFor, attachHuman, ready, humanSeat, humanStep } from "./human3d.js";

const SK = window.SK;
const mats = new Map();
const mat = (c = "#c9c2b4") => { if (!mats.has(c)) mats.set(c, new THREE.MeshLambertMaterial({ color: c })); return mats.get(c); };
const SKIN = "#8d5a3b";
const shade = (m) => { m.castShadow = true; return m; };

// checked cloth texture for lungi
const texCache = new Map();
function checkMat(base, line) {
  const key = base + line;
  if (!texCache.has(key)) {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const g = c.getContext("2d");
    g.fillStyle = base; g.fillRect(0, 0, 64, 64);
    g.fillStyle = line; for (let i = 0; i < 64; i += 16) { g.fillRect(i, 0, 4, 64); g.fillRect(0, i, 64, 4); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2);
    texCache.set(key, new THREE.MeshLambertMaterial({ map: t }));
  }
  return texCache.get(key);
}

// ---------------------------------------------------------------------------------------------
// The character: real human proportions with a jointed skeleton (hips, knees, shoulders, elbows,
// neck) so they walk, swing their arms and hold a gun properly. ~92 units tall, faces +x.
// Head extras (hats, glasses, crowns...) are written in the old head space (centre y=78,
// radius 10) and placed inside `headSpace`, which maps that onto the new, smaller head.
// ---------------------------------------------------------------------------------------------
const HIP_Y = 47, HEAD_Y = 84.5, HEAD_S = 0.72;
const geoCache = new Map();
const geo = (key, make) => { if (!geoCache.has(key)) { const g = make(); g.userData.shared = true; geoCache.set(key, g); } return geoCache.get(key); };
// lathe profiles must run bottom-to-top for the faces to point outwards
const lathe = (pts, seg = 20, ps = 0, pl = Math.PI * 2) => { const p = pts[0][1] > pts[pts.length - 1][1] ? [...pts].reverse() : pts; return new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), seg, ps, pl); };
const tint = (hex, f) => { const c = new THREE.Color(hex); c.multiplyScalar(f); return "#" + c.getHexString(); };
function stripeMat(base, line) {
  const key = "st" + base + line;
  if (!texCache.has(key)) {
    const c = document.createElement("canvas"); c.width = 16; c.height = 64;
    const g = c.getContext("2d"); g.fillStyle = base; g.fillRect(0, 0, 16, 64); g.fillStyle = line; for (let y = 0; y < 64; y += 16) g.fillRect(0, y, 16, 7);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 2);
    texCache.set(key, new THREE.MeshLambertMaterial({ map: t }));
  }
  return texCache.get(key);
}
// a thin cloth band that follows a 3D path (towel on the shoulder, saree pallu, banian straps).
// Its width runs across the path, flat against the body (outward = away from the spine line).
function ribbon(pts, width, m, axis = [0, 22, 0]) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const N = 18, pos = [], idx = [], t = new THREE.Vector3(), n = new THREE.Vector3(), w = new THREE.Vector3();
  for (let i = 0; i <= N; i++) {
    const p = curve.getPoint(i / N); curve.getTangent(i / N, t);
    n.set(p.x - axis[0], Math.max(0, p.y - 26) * 1.4, 0); if (n.lengthSq() < 0.01) n.set(1, 0, 0); n.normalize();
    w.crossVectors(t, n).normalize().multiplyScalar(width / 2);
    pos.push(p.x - w.x, p.y - w.y, p.z - w.z, p.x + w.x, p.y + w.y, p.z + w.z);
    if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const mm = m.clone ? m : m; const mesh = new THREE.Mesh(g, dbl(m)); return mesh;
}
const dblCache = new Map();
const dbl = (m) => { if (!dblCache.has(m)) { const d = m.clone(); d.side = THREE.DoubleSide; dblCache.set(m, d); } return dblCache.get(m); };
const SKINS = ["#8d5a3b", "#9c6644", "#7a4b2f", "#a8714c", "#6e4329"];
const SLEEVES = { mundu: 0, lungi: 0, kallan: 0, chumattu: 0, pulikali: 0, chef: 2, santa: 2, kathakali: 2, theyyam: 2, yakshi: 2, kasavu: 1 };
const TROUSERS = new Set(["police", "chef", "kallan", "santa"]);
const SHIRTS = new Set(["police", "gulf", "groom", "fisher", "kasavu", "chef", "santa"]);
// street looks for people who walk the towns (not in the shop): men in shirt & mundu, trousers,
// women in saree or churidar
export const STREET_LOOKS = [
  { id: "s1", model: "m_mundu", top: "#7fa7d6", bottom: "#f4f1e6" }, { id: "s2", model: "m_mundu", top: "#e6d3a8", bottom: "#f4f1e6" },
  { id: "s3", model: "m_mundu2", top: "#9fc3a5", bottom: "#2f5f8a" }, { id: "s4", model: "m_mundu2", top: "#f2efe6", bottom: "#2f7a5a" },
  { id: "s5", model: "m_shirt" }, { id: "s6", model: "m_shirt", top: "#f2f2f0" }, { id: "s7", model: "m_shirt", top: "#8c3b3b", bottom: "#33363f" },
  { id: "s8", model: "m_casual" }, { id: "s9", model: "m_polo" }, { id: "s10", model: "m_kurta" },
  { id: "w1", female: true, model: "f_saree", top: "#8c1f2c", bottom: "#c98a2a" }, { id: "w2", female: true, model: "f_saree", top: "#1f4a86", bottom: "#4f8fc0" },
  { id: "w3", female: true, model: "f_saree", top: "#b8892e", bottom: "#fbf6e6" }, { id: "w4", female: true, model: "f_saree", top: "#2f6b45", bottom: "#d9b84a" },
  { id: "w5", female: true, model: "f_churidar" }, { id: "w6", female: true, model: "f_churidar", top: "#3a8f86", bottom: "#3a8f86" },
  { id: "w7", female: true, model: "f_kurti" }, { id: "w8", female: true, model: "f_kurti", top: "#c8692a" }, { id: "w9", female: true, model: "f_tee" },
];

// A realistic body where there is one for the outfit; costumes (Theyyam, Kathakali, Pulikali...)
// keep their hand-built look. Until the files arrive the hand-built person stands in.
export function buildPerson(outfitId, color, glasses, opts = {}) {
  const o = typeof outfitId === "object" ? outfitId : (SK.OUTFITS[outfitId] || SK.OUTFITS.mundu);
  let h = 7; for (const ch of String(color) + (o.id || "") + (opts.seed || "")) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const look = opts.plain ? null : lookFor(o, h % 97);
  if (!look) return buildFigure(outfitId, color, glasses, opts);
  const own = SK.parseExtras(glasses).length || o.headload || o.toque;
  const g = ready(look.model, opts.hi) && !own ? new THREE.Group() : buildFigure(outfitId, color, glasses, opts);
  if (own) {
    const hx = new THREE.Group(), tx = new THREE.Group();
    for (const m of g.userData.headExtras || []) hx.add(m.clone()); for (const m of g.userData.bodyExtras || []) tx.add(m.clone());
    g.userData.extras = hx; g.userData.torsoExtras = tx;
  }
  g.userData.look = look;
  // the band that marks the seeker or your team
  const band = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.6, 2, 18), mat("#d6362b")); band.visible = false; band.position.set(0.8, look.model[0] === "f" ? 84 : 88, 0);
g.add(band); g.userData.band = band; g.userData.humanKeep = [band];
  attachHuman(g, look, opts);
  return g;
}
function buildFigure(outfitId, color, glasses, opts = {}) {
  const o = typeof outfitId === "object" ? outfitId : (SK.OUTFITS[outfitId] || SK.OUTFITS.mundu);
  const female = !!(o.female || opts.female);
  const g = new THREE.Group();
  let hsh = 0; for (const ch of String(color) + (o.id || "")) hsh = (hsh * 31 + ch.charCodeAt(0)) | 0;
  const skinHex = opts.skin || SKINS[Math.abs(hsh) % SKINS.length];
  const skin = mat(skinHex), black = mat("#17110c");
  const paint = o.id === "pulikali" ? mat(o.top) : skin;
  const topMat = o.stripes ? stripeMat(o.top, o.stripes) : mat(o.top);
  const lowMat = o.check ? checkMat(o.bottom, o.check) : mat(o.bottom);
  const saree = !!o.saree, churidar = !!o.churidar;
  const sleeves = saree ? 1 : churidar ? 1 : o.shirt ? 1 : (SLEEVES[o.id] ?? 1);   // 0 banian, 1 short, 2 long
  const trousers = TROUSERS.has(o.id) || !!o.pants || churidar, shorts = !!o.shorts, bigSkirt = !!o.skirt, gown = !!o.long || saree;
  const wrap = !trousers && !shorts && !bigSkirt && !gown;
  const shirt = !female && (o.shirt || SHIRTS.has(o.id));
  const banian = !female && sleeves === 0 && o.id !== "pulikali";
  const S = (m) => { m.castShadow = true; return m; };
  const shW = female ? 10.9 : 12.8;                 // shoulder half-width

  // ---------------- hips & legs ----------------
  const hips = new THREE.Group(); hips.position.y = HIP_Y; g.add(hips);
  const legTop = trousers ? lowMat : shorts ? lowMat : skin, legLow = trousers ? lowMat : skin;
  const cloth = trousers ? 1.08 : 1;
  const thighG = geo("thigh" + cloth + female, () => { const c = new THREE.CylinderGeometry(5.6 * cloth * (female ? 0.96 : 1), 4.1 * cloth, 21.5, 12); c.translate(0, -10.75, 0); return c; });
  const kneeG = geo("knee" + cloth, () => new THREE.SphereGeometry(4.05 * cloth, 12, 8));
  const calfG = geo("calf" + cloth, () => lathe([[4.0, 0], [4.35, -4], [4.0, -9], [3.1, -14], [2.55, -18.5], [2.6, -21.2]].map(([r, y]) => [r * cloth, y]), 12));
  const footG = geo("foot", () => { const c = new THREE.SphereGeometry(1, 12, 8); c.scale(5.7, 1.9, 2.55); c.translate(2.9, -22.6, 0); return c; });
  const soleG = geo("sole", () => { const c = new THREE.BoxGeometry(12.6, 1.2, 5.8); c.translate(2.7, -23.9, 0); return c; });
  const shoeish = trousers && !churidar;
  const bare = o.id === "theyyam" || o.id === "kathakali" || o.id === "pulikali";
  const footMat = bare ? skin : shoeish ? mat("#151515") : skin;
  const soleMat = bare ? skin : shoeish ? mat("#0e0e0e") : mat(female ? "#8a3a2a" : "#4a3020");
  const mkLeg = (z) => {
    const leg = new THREE.Group(); leg.position.set(0, -1, z); hips.add(leg);
    const thigh = S(new THREE.Mesh(thighG, legTop)); leg.add(thigh);
    if (shorts) { const sh = S(new THREE.Mesh(geo("shortleg", () => { const c = new THREE.CylinderGeometry(6.3, 5.8, 12, 12); c.translate(0, -6, 0); return c; }), lowMat)); leg.add(sh); }
    const knee = new THREE.Group(); knee.position.y = -21.5; leg.add(knee);
    knee.add(new THREE.Mesh(kneeG, legLow));
    const shin = S(new THREE.Mesh(calfG, legLow)); knee.add(shin);
    knee.add(S(new THREE.Mesh(footG, shoeish ? footMat : skin)));
    knee.add(new THREE.Mesh(soleG, soleMat));
    if (!bare && !shoeish) { const strap = new THREE.Mesh(geo("strap", () => { const c = new THREE.TorusGeometry(2.6, 0.55, 5, 10, Math.PI); c.rotateY(Math.PI / 2); c.translate(4.2, -22.8, 0); return c; }), soleMat); knee.add(strap); }
    return { leg, knee, thigh, shin };
  };
  const L = mkLeg(-5.3), R = mkLeg(5.3);
  const pelvisG = geo("pelvis" + female, () => { const c = lathe([[0.1, -6], [6.4, -5.6], [female ? 10.6 : 9.6, -2.5], [female ? 11.4 : 10.6, 0], [female ? 10.8 : 10.5, 2]], 18); c.scale(female ? 0.74 : 0.7, 1, 1); return c; });
  hips.add(S(new THREE.Mesh(pelvisG, wrap || gown || bigSkirt ? lowMat : trousers || shorts ? lowMat : topMat)));

  // ---------------- lower garment ----------------
  let skirt = null;
  if (wrap || gown || bigSkirt) {
    skirt = new THREE.Group(); skirt.position.y = 2; hips.add(skirt);
    const prof = bigSkirt ? [[11, 0], [15, -10], [21, -24], [27, -40], [27.5, -44], [0.1, -44]]
      : gown ? [[10.6, 0], [11.4, -9], [12.6, -20], [14.6, -32], [15.8, -42], [16, -44.6], [0.1, -44.8]]
      : [[11.1, 0], [11.7, -7], [12.3, -18], [13.0, -30], [13.6, -40], [13.8, -42.4], [0.1, -42.6]];
    const key = bigSkirt ? "skirtBig" : gown ? "gown" : "mundu", xs = bigSkirt ? 1 : 0.9;
    skirt.add(S(new THREE.Mesh(geo(key, () => { const c = lathe(prof, 18); c.scale(xs, 1, 1); return c; }), lowMat)));
    const bottom = prof[prof.length - 2][1], rr = prof[prof.length - 2][0];
    if (wrap) {
      // the overlapping front fold of the mundu and the rolled waist
      const fold = new THREE.Mesh(geo("fold", () => { const c = lathe(prof.slice(0, -1).map(([r, y]) => [r + 0.3, y]), 3, Math.PI / 2 - 0.62, 0.2); c.scale(xs, 1, 1); return c; }), o.check ? lowMat : mat(tint(o.bottom, 0.9)));
      skirt.add(fold);
      const roll = new THREE.Mesh(geo("roll", () => { const c = new THREE.TorusGeometry(11.05, 0.7, 6, 24); c.rotateX(Math.PI / 2); c.scale(xs, 1, 1); c.translate(0, -0.6, 0); return c; }), lowMat); skirt.add(roll);
    }
    if (o.border) {
      const bh = o.id === "kasavu" || o.id === "groom" || saree ? 6 : 3;
      skirt.add(new THREE.Mesh(geo("band" + key + bh, () => { const c = lathe([[rr - 0.4, bottom + bh], [rr + 0.3, bottom + bh], [rr + 0.3, bottom + 0.2]], 18); c.scale(xs, 1, 1); return c; }), mat(o.border)));
      if (bigSkirt) skirt.add(new THREE.Mesh(geo("band2", () => lathe([[18.5, -18], [19.5, -18], [20.2, -24], [19.2, -24]], 22)), mat("#c8302a")));
      if (saree) {
        // front pleats: a fan of narrow folds below the navel
        for (let k = -2; k <= 2; k++) { const pl = new THREE.Mesh(geo("pleat", () => { const c = new THREE.BoxGeometry(0.8, 38, 2.2); c.translate(0, -21, 0); return c; }), mat(tint(o.bottom, 0.92))); pl.position.set(9.4 + Math.abs(k) * -0.4, 0, k * 2.3); pl.rotation.z = 0.07; skirt.add(pl); }
      }
    }
  }
  if (churidar) {
    // knee-length kurta over the leggings
    const kurta = new THREE.Group(); kurta.position.y = 2; hips.add(kurta); skirt = kurta;
    kurta.add(S(new THREE.Mesh(geo("kurta", () => { const c = lathe([[10.6, 0], [11.6, -8], [12.8, -18], [13.6, -24], [0.1, -24.2]], 22); c.scale(0.8, 1, 1); return c; }), topMat)));
    kurta.add(new THREE.Mesh(geo("kurtahem", () => { const c = lathe([[13.3, -21.5], [13.9, -21.5], [13.9, -24]], 22); c.scale(0.8, 1, 1); return c; }), mat(tint(o.top, 0.75))));
  }

  // ---------------- torso ----------------
  const torso = new THREE.Group(); torso.position.y = HIP_Y; g.add(torso);
  const torsoProf = female
    ? [[10.4, 0], [9.0, 6], [9.2, 11], [11.0, 17], [11.4, 21], [11.2, 24], [10.2, 27.2], [8.2, 29.4], [4.4, 30.8], [0.1, 31.1]]
    : [[10.5, 0], [10.0, 5], [10.3, 10], [11.6, 16], [12.8, 21], [13.1, 24.5], [12.2, 27.6], [9.6, 29.7], [5.0, 31], [0.1, 31.3]];
  const torsoG = geo("torso" + female, () => { const c = lathe(torsoProf, 16); c.scale(female ? 0.6 : 0.62, 1, 1); return c; });
  const upperBare = banian;               // banian: skin shows above the chest
  torso.add(S(new THREE.Mesh(torsoG, upperBare ? paint : o.id === "pulikali" ? topMat : topMat)));
  if (banian) {
    // the banian: covers belly and chest, two straps over the shoulders
    const bm = topMat;
    torso.add(S(new THREE.Mesh(geo("banian", () => { const c = lathe(torsoProf.filter(([, y]) => y <= 27.6).map(([r, y]) => [r + 0.25, y]), 16); c.scale(0.62, 1, 1); return c; }), bm)));
    for (const z of [-6.6, 6.6]) torso.add(ribbon([[7.4, 26.5, z], [5.2, 29.6, z * 1.04], [0, 31.4, z * 1.07], [-5.2, 29.6, z * 1.04], [-7.4, 26.5, z]], 2.4, bm));
  }
  if (female) for (const z of [-3.7, 3.7]) { const b = S(new THREE.Mesh(geo("bust", () => new THREE.SphereGeometry(4.3, 12, 10)), topMat)); b.scale.set(0.62, 0.78, 0.92); b.position.set(4.2, 19.6, z); torso.add(b); }
  if (shirt) {
    // collar, button line and a pocket
    const collar = new THREE.Mesh(geo("collar", () => { const c = new THREE.TorusGeometry(4.6, 1.1, 6, 16, Math.PI * 1.55); c.rotateX(Math.PI / 2); c.rotateY(Math.PI * 0.27 + Math.PI / 2); c.translate(0, 30.4, 0); return c; }), topMat);
    torso.add(collar);
    torso.add(new THREE.Mesh(geo("placket", () => { const c = lathe(torsoProf.filter(([, y]) => y >= 1 && y <= 29).map(([r, y]) => [r + 0.22, y]), 2, Math.PI / 2 - 0.05, 0.1); c.scale(0.62, 1, 1); return c; }), mat(tint(o.top, 0.85))));
    for (let y = 6; y <= 26; y += 5) { const b = new THREE.Mesh(geo("button", () => new THREE.SphereGeometry(0.45, 6, 4)), mat("#f2efe6")); const r = torsoProf.reduce((a, [rr, yy]) => (Math.abs(yy - y) < Math.abs(a[1] - y) ? [rr, yy] : a), [0, 0])[0]; b.position.set(r * 0.62 + 0.45, y, 0); torso.add(b); }
    torso.add(new THREE.Mesh(geo("pocket", () => { const c = lathe(torsoProf.filter(([, y]) => y >= 16 && y <= 23).map(([r, y]) => [r + 0.2, y]), 2, Math.PI / 2 - 0.62, 0.3); c.scale(0.62, 1, 1); return c; }), mat(tint(o.top, 0.88))));
  }
  if (o.belly) { const b = S(new THREE.Mesh(new THREE.SphereGeometry(10, 14, 12), topMat)); b.scale.set(0.75, 0.85, 1); b.position.set(4.5, 9, 0); torso.add(b); const nav = new THREE.Mesh(new THREE.SphereGeometry(1.4, 8, 6), mat("#1b1b1b")); nav.position.set(12, 9, 0); torso.add(nav); }
  if (o.belt) { const belt = new THREE.Mesh(geo("belt", () => { const c = new THREE.CylinderGeometry(10.9, 10.9, 3.2, 20); c.scale(0.68, 1, 1); return c; }), mat("#3a2a1a")); belt.position.y = 1.6; torso.add(belt); const buckle = new THREE.Mesh(new THREE.BoxGeometry(1, 2.6, 3.4), mat("#d9b34a")); buckle.position.set(7.5, 1.6, 0); torso.add(buckle); }
  if (o.id === "police") for (const z of [-9.5, 9.5]) { const ep = new THREE.Mesh(new THREE.BoxGeometry(6, 0.9, 3), mat("#5b4a24")); ep.position.set(0, 29.6, z); ep.rotation.x = z > 0 ? -0.35 : 0.35; torso.add(ep); }
  if (o.shawl) torso.add(ribbon([[7.4, 6, 8], [8.2, 14, 4], [7.6, 22, -2], [5, 28.6, -7.5], [0, 31, -9.6], [-5, 28.6, -8.2], [-7.8, 20, -6], [-7.6, 10, -2]], 6, mat(o.shawl)));
  else if (saree) torso.add(ribbon([[8.4, 1, 8.5], [9.2, 9, 5.5], [8.4, 18, 0], [6.4, 26, -6.5], [0, 31.2, -9.4], [-6.4, 26, -9], [-8.6, 12, -8.5], [-9.2, -4, -8], [-9.6, -18, -7.5]], 9, mat(o.top)));
  else if (churidar) torso.add(ribbon([[6.5, 27, 7.6], [8.6, 22, 6], [9.2, 17, 0], [8.6, 22, -6], [6.5, 27, -7.6], [0, 30.8, -9.2], [-6.5, 27, -7.8], [-8.6, 12, -7.2], [-8.8, -2, -6.8]], 7, mat(o.dupatta || "#ffffff")));
  else if (!o.crown && !female) {
    // the player's colour: a thorthu draped over the left shoulder, front and back
    torso.add(ribbon([[8.2, 8, -8.2], [8.6, 18, -8.8], [7.4, 26, -9.4], [3.4, 30.9, -9.8], [-3.4, 30.9, -9.8], [-7.4, 26, -9.4], [-8.6, 18, -8.8], [-8.2, 10, -8.2]], 7.2, mat(color)));
  }
  if (outfitId === "jersey") { const num = new THREE.Mesh(new THREE.BoxGeometry(0.6, 9, 7), mat("#1f4fa3")); num.position.set(-8.2, 18, 0); torso.add(num); }
  if (o.chain) { const ch = new THREE.Mesh(new THREE.TorusGeometry(6, 0.8, 6, 18), mat("#e0b23a")); ch.rotation.x = Math.PI / 2; ch.rotation.y = 0.45; ch.scale.set(0.9, 1.25, 1); ch.position.set(3.4, 25.5, 0); torso.add(ch); }
  if (o.garland) { for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; const f = new THREE.Mesh(new THREE.SphereGeometry(1.9, 6, 5), mat(i % 2 ? "#ffffff" : "#f08a24")); f.position.set(Math.cos(a) * 8.5 + 1, 26 + Math.sin(a) * 1.5 - (Math.cos(a) > 0 ? Math.cos(a) * 9 : 0), Math.sin(a) * 11); torso.add(f); } }
  if (o.tail) { const t = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.4, 30, 6), topMat); t.position.set(-13, 0, 0); t.rotation.z = -0.9; torso.add(t); const tip = new THREE.Mesh(new THREE.SphereGeometry(2.6, 6, 6), mat("#1b1b1b")); tip.position.set(-25, 9, 0); torso.add(tip); }
  if (o.longHair) { const hr = S(new THREE.Mesh(new THREE.BoxGeometry(5, 40, 17), mat("#111111"))); hr.position.set(-8, 16, 0); torso.add(hr); }
  if (female) {
    // a long plait down the back with jasmine at the top
    for (let k = 0; k < 7; k++) { const pb = new THREE.Mesh(geo("plait", () => { const c = new THREE.SphereGeometry(2.3, 8, 6); c.scale(0.9, 1.3, 0.9); return c; }), black); pb.position.set(-8.2 - k * 0.15, 31 - k * 4.2, 0); pb.scale.setScalar(1 - k * 0.07); torso.add(pb); }
    for (let k = 0; k < 6; k++) { const fl = new THREE.Mesh(geo("jas", () => new THREE.SphereGeometry(1, 6, 4)), mat("#fffdf2")); fl.position.set(-8.6, 33 - k * 1.2, -3 + k * 1.2); torso.add(fl); }
  }

  // ---------------- arms ----------------
  const fs = female ? 0.9 : 1;
  const upG = geo("uparm" + female, () => { const c = new THREE.CylinderGeometry(3.5 * fs, 3.0 * fs, 14.4, 10); c.translate(0, -7.3, 0); return c; });
  const deltG = geo("delt" + female, () => { const c = new THREE.SphereGeometry(4.3 * fs, 10, 6); c.scale(1, 1.05, 0.95); return c; });
  const sleeveG = geo("sleeve" + female, () => { const c = new THREE.CylinderGeometry(4.5 * fs, 4.1 * fs, 8, 12); c.translate(0, -3.4, 0); return c; });
  const elbowG = geo("elbow" + female, () => new THREE.SphereGeometry(2.98 * fs, 10, 8));
  const foreG = geo("fore" + female, () => { const c = new THREE.CylinderGeometry(2.95 * fs, 2.15 * fs, 12.6, 10); c.translate(0, -6.3, 0); return c; });
  const handG = geo("hand" + female, () => { const c = new THREE.SphereGeometry(2.6 * fs, 10, 8); c.scale(0.85, 1.3, 0.48); c.translate(0.2, -14.6, 0); return c; });
  const thumbG = geo("thumb" + female, () => { const c = new THREE.CapsuleGeometry(0.62 * fs, 2.2, 3, 6); c.rotateZ(0.5); c.translate(1.8, -13.6, 0); return c; });
  const armUp = sleeves === 2 ? topMat : paint, armLow = sleeves === 2 ? topMat : paint;
  const mkArm = (z) => {
    const arm = new THREE.Group(); arm.position.set(0, HIP_Y + 26.2, z); g.add(arm);
    arm.add(S(new THREE.Mesh(deltG, sleeves >= 1 ? topMat : banian ? paint : paint)));
    arm.add(S(new THREE.Mesh(upG, armUp)));
    if (sleeves === 1) arm.add(S(new THREE.Mesh(sleeveG, topMat)));
    const elbow = new THREE.Group(); elbow.position.y = -14.6; arm.add(elbow);
    elbow.add(new THREE.Mesh(elbowG, armUp));
    elbow.add(S(new THREE.Mesh(foreG, armLow)));
    if (sleeves === 2) elbow.add(new THREE.Mesh(geo("cuff", () => { const c = new THREE.CylinderGeometry(2.5, 2.5, 1.6, 10); c.translate(0, -12, 0); return c; }), mat(tint(o.top, 0.8))));
    elbow.add(S(new THREE.Mesh(handG, paint)));
    const th = new THREE.Mesh(thumbG, paint); th.position.z = z > 0 ? -0.9 : 0.9; elbow.add(th);
    if (female) { const bang = new THREE.Mesh(geo("bangle", () => { const c = new THREE.TorusGeometry(2.5, 0.42, 5, 12); c.rotateX(Math.PI / 2); c.translate(0, -11.8, 0); return c; }), mat("#e0b23a")); elbow.add(bang); }
    return { arm, elbow };
  };
  const AL = mkArm(-shW), AR = mkArm(shW);

  // ---------------- neck & head ----------------
  const neck = S(new THREE.Mesh(geo("neck", () => new THREE.CylinderGeometry(3.0, 3.6, 7.5, 12)), paint)); neck.position.y = HIP_Y + 31.6; g.add(neck);
  const headSpace = new THREE.Group(); headSpace.position.set(0.6, HEAD_Y, 0); headSpace.scale.setScalar(HEAD_S); g.add(headSpace);
  const hs = (mesh, x, y, z = 0) => { mesh.position.set(x, y - 78, z); headSpace.add(mesh); return mesh; };
  const faceMat = o.face ? mat(o.face) : skin;
  hs(S(new THREE.Mesh(geo("head", () => { const c = new THREE.SphereGeometry(10, 18, 12); c.scale(0.94, 1.1, 0.86); return c; }), faceMat)), 0, 78);
  hs(new THREE.Mesh(geo("jaw" + female, () => { const c = new THREE.SphereGeometry(6.6, 12, 8); c.scale(0.9, female ? 0.7 : 0.78, female ? 0.95 : 1.06); return c; }), faceMat), 3.4, 72.6);
  for (const z of [-8.3, 8.3]) hs(new THREE.Mesh(geo("ear", () => { const c = new THREE.SphereGeometry(2.4, 8, 6); c.scale(0.5, 1, 0.42); return c; }), faceMat), 0, 77.3, z);
  // nose: bridge, tip and the two nostril wings
  hs(new THREE.Mesh(geo("nosebr", () => { const c = new THREE.BoxGeometry(1.6, 4.6, 1.6); c.rotateZ(-0.32); return c; }), faceMat), 8.9, 77.6);
  hs(new THREE.Mesh(geo("nosetip", () => new THREE.SphereGeometry(1.35, 6, 5)), faceMat), 9.9, 75.8);
  for (const z of [-1.25, 1.25]) hs(new THREE.Mesh(geo("nostril", () => { const c = new THREE.SphereGeometry(1, 8, 6); c.scale(0.8, 0.75, 0.9); return c; }), faceMat), 9.3, 75.4, z);
  if (!o.mask) {
    for (const z of [-3.25, 3.25]) {
      hs(new THREE.Mesh(geo("eyeW", () => { const c = new THREE.SphereGeometry(1.55, 8, 6); c.scale(0.55, 0.78, 1); return c; }), mat("#f3eee4")), 8.05, 79.5, z);
      hs(new THREE.Mesh(geo("iris", () => { const c = new THREE.SphereGeometry(0.98, 6, 4); c.scale(0.45, 1, 1); return c; }), mat("#24160d")), 8.68, 79.45, z);
      hs(new THREE.Mesh(geo("glint", () => new THREE.SphereGeometry(0.24, 6, 4)), mat("#ffffff")), 9.05, 79.85, z - 0.25);
      // upper eyelid: a skin cap over the top of the eye so it looks calm, not goggly
      const lid = hs(new THREE.Mesh(geo("lid", () => { const c = new THREE.SphereGeometry(1.72, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.4); c.scale(0.62, 0.8, 1.06); return c; }), faceMat), 8.0, 79.55, z); lid.rotation.z = -0.35;
      if (female) hs(new THREE.Mesh(geo("lash", () => { const c = new THREE.CapsuleGeometry(0.28, 2.6, 3, 5); c.rotateX(Math.PI / 2); return c; }), black), 8.6, 80.5, z);
      const brow = hs(new THREE.Mesh(geo("brow" + female, () => { const c = new THREE.CapsuleGeometry(female ? 0.35 : 0.55, 3.2, 3, 6); c.rotateX(Math.PI / 2); return c; }), black), 8.55, 82.4, z);
      brow.rotation.x = z > 0 ? -0.16 : 0.16;
    }
    hs(new THREE.Mesh(geo("lipU", () => { const c = new THREE.CapsuleGeometry(0.5, 3.0, 3, 6); c.rotateX(Math.PI / 2); return c; }), mat(female ? "#9a3a3a" : "#5e2c22")), 8.85, 73.5);
    hs(new THREE.Mesh(geo("lipL", () => { const c = new THREE.CapsuleGeometry(0.62, 2.6, 3, 6); c.rotateX(Math.PI / 2); return c; }), mat(female ? "#a84444" : "#6e3428")), 8.6, 72.6);
  }
  if (female) {
    hs(new THREE.Mesh(geo("bindi", () => new THREE.SphereGeometry(0.5, 6, 4)), mat("#c8202a")), 9.15, 82.2);
    for (const z of [-8.4, 8.4]) hs(new THREE.Mesh(geo("ering", () => new THREE.SphereGeometry(0.85, 6, 4)), mat("#e0b23a")), 0.6, 74.2, z);
  }
  if (o.crown) {
    const halo = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 3, 24), mat("#e0b23a")); halo.rotation.z = Math.PI / 2; hs(halo, -6, 86);
    const halo2 = new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 3.4, 24), mat("#c8302a")); halo2.rotation.z = Math.PI / 2; hs(halo2, -6.3, 86);
    hs(new THREE.Mesh(new THREE.CylinderGeometry(7, 11, 14, 12), mat("#e0b23a")), 0, 92);
    hs(new THREE.Mesh(new THREE.ConeGeometry(5, 10, 10), mat("#c8302a")), 0, 104);
    const chutti = new THREE.Mesh(new THREE.TorusGeometry(9, 2, 6, 16, Math.PI), mat("#ffffff")); chutti.rotation.set(0, Math.PI / 2, Math.PI); hs(chutti, 5, 75);
  } else if (female) {
    // hair parted in the middle, smooth over the head and tied back
    const hair = new THREE.Mesh(geo("fhair", () => new THREE.SphereGeometry(10.55, 14, 8, 0, Math.PI * 2, 0, Math.PI / 1.9)), black);
    hair.scale.set(0.97, 1.08, 0.92); hair.rotation.z = 0.42; hs(hair, -0.8, 79);
    hs(new THREE.Mesh(geo("fback", () => { const c = new THREE.SphereGeometry(9.8, 14, 10); c.scale(0.72, 1.0, 0.9); return c; }), black), -3.4, 76.4);
    hs(new THREE.Mesh(geo("part", () => new THREE.BoxGeometry(5, 0.4, 0.5)), mat("#c8202a")), 6, 88.8);
  } else {
    // short hair with a little volume at the front, sideburns; the Kerala moustache
    const hair = new THREE.Mesh(geo("hair", () => new THREE.SphereGeometry(10.55, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2.05)), black);
    hair.scale.set(0.96, 1.06, 0.9); hair.rotation.z = 0.3; hs(hair, -1.1, 79.4);
    hs(new THREE.Mesh(geo("quiff", () => { const c = new THREE.SphereGeometry(6, 12, 8); c.scale(0.75, 0.42, 1.25); return c; }), black), 4.6, 87.6);
    hs(new THREE.Mesh(geo("hairback", () => { const c = new THREE.SphereGeometry(9.6, 14, 10); c.scale(0.7, 0.95, 0.88); return c; }), black), -3.6, 76.8);
    for (const z of [-8.35, 8.35]) hs(new THREE.Mesh(geo("burn", () => new THREE.BoxGeometry(2.2, 4.2, 0.8)), black), 2.6, 78, z);
    if (!o.beard && !o.mask && !o.longHair) {
      const st = hs(new THREE.Mesh(geo("stache2", () => { const c = new THREE.TorusGeometry(2.3, 0.78, 6, 12, Math.PI); c.rotateY(Math.PI / 2); c.scale(1, 0.55, 1.05); return c; }), black), 9.3, 73.2);
      void st;
    }
  }
  if (o.cap) { hs(new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 6, 16), mat(o.cap)), 0, 88); hs(new THREE.Mesh(new THREE.BoxGeometry(8, 1.5, 16), mat("#1b1b1b")), 10, 85.5); }
  if (o.mask) hs(new THREE.Mesh(new THREE.CylinderGeometry(10.6, 10.6, 4.5, 16), mat("#111111")), 0, 79.5);
  if (o.beard) { const bd = new THREE.Mesh(new THREE.SphereGeometry(9, 12, 10), mat("#ffffff")); bd.scale.set(0.7, 1, 1); hs(bd, 6, 70); }
  if (o.pompom) { hs(new THREE.Mesh(new THREE.SphereGeometry(4, 8, 6), mat("#ffffff")), -4, 94); hs(new THREE.Mesh(new THREE.CylinderGeometry(11.6, 11.6, 3, 16), mat("#ffffff")), 0, 85.5); }
  if (o.toque) { hs(new THREE.Mesh(new THREE.CylinderGeometry(11, 9, 22, 14), mat("#ffffff")), 0, 96); hs(new THREE.Mesh(new THREE.SphereGeometry(12, 12, 8), mat("#ffffff")), 0, 108); }
  if (o.headload) { const sack = S(new THREE.Mesh(new THREE.SphereGeometry(15, 12, 10), mat("#b89a62"))); sack.scale.set(1.4, 0.7, 1.1); hs(sack, 0, 96); hs(new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 4, 8), mat("#6b4426")), 0, 104); }
  if (o.headband) hs(new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 5, 16), mat(color)), 0, 84);
  // accessories from the Extras tab
  const ex = new Set(SK.parseExtras(glasses));
  const hx0 = headSpace.children.length;
  const hatY = o.toque ? 118 : o.crown ? 110 : o.headload ? 104 : o.cap ? 92 : 87;
  const put = (gm, c, x, y, z = 0) => hs(new THREE.Mesh(gm, mat(c)), x, y, z);
  if (ex.has("glasses")) { put(new THREE.BoxGeometry(1.6, 3.6, 15), "#111", 9.4, 80); put(new THREE.BoxGeometry(1, 0.8, 18), "#111", 8.8, 81.4); }
  if (ex.has("mesha")) { for (const s2 of [-1, 1]) { const m = put(new THREE.CapsuleGeometry(1.8, 9, 4, 8), "#1b1410", 9.8, 74.5, s2 * 5.5); m.rotation.x = s2 * 1.25; put(new THREE.SphereGeometry(1.9, 6, 5), "#1b1410", 9.4, 77, s2 * 11); } }
  if (ex.has("thorthu")) { put(new THREE.CylinderGeometry(11.3, 11.3, 5, 16), "#f4f1e6", 0, 84); put(new THREE.CylinderGeometry(11.5, 11.5, 1.4, 16), "#d62839", 0, 82); const k = put(new THREE.BoxGeometry(5, 8, 6), "#f4f1e6", -12, 84); k.rotation.z = 0.5; }
  if (ex.has("panayola")) { put(new THREE.ConeGeometry(24, 14, 16), "#d8b56a", 0, hatY + 6); put(new THREE.CylinderGeometry(24.5, 24.5, 1.2, 16), "#a8853a", 0, hatY - 0.5); }
  if (ex.has("chiratta")) { put(new THREE.SphereGeometry(11.6, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), "#6b4a1f", -0.5, hatY - 4); for (const z of [-3, 3]) put(new THREE.SphereGeometry(1.3, 6, 5), "#2b1d12", 6, hatY + 4, z); }
  if (ex.has("kuda")) { put(new THREE.SphereGeometry(26, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2.6), "#d62839", 0, hatY + 6); put(new THREE.SphereGeometry(26.3, 16, 6, 0, Math.PI * 2, Math.PI / 4, Math.PI / 30), "#f2c12e", 0, hatY + 6); put(new THREE.CylinderGeometry(1, 1, 16, 6), "#2b2b2b", 0, hatY + 2); put(new THREE.CylinderGeometry(11.3, 11.3, 2, 14), "#2b2b2b", 0, hatY - 4); }
  if (ex.has("mullappoo")) { for (let i = 0; i < 9; i++) { const a = -1.2 + (i / 8) * 2.4; put(new THREE.SphereGeometry(2.1, 6, 5), "#fffdf2", -10.5 + Math.abs(a) * 1.5, 82 - Math.abs(a) * 4, Math.sin(a) * 9); } }
  if (ex.has("rudraksham")) { for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; const b = new THREE.Mesh(new THREE.SphereGeometry(1.5, 6, 5), mat("#5a2a12")); b.position.set(Math.cos(a) * 8 + 1, 25.5 - (Math.cos(a) > 0 ? Math.cos(a) * 8 : 0), Math.sin(a) * 10.5); torso.add(b); } }
  g.userData.headExtras = headSpace.children.slice(hx0);
  if (o.headload || o.toque) g.userData.headExtras.push(...headSpace.children.slice(0, hx0).filter((m) => m.position.y > 13));
  const bird = (z, body, headC, beak, extra) => {
    const bg = new THREE.Group(); bg.position.set(-1, HIP_Y + 30, z); g.add(bg);
    const add2 = (gm, c, x, y) => { const m = new THREE.Mesh(gm, mat(c)); m.position.set(x, y, 0); bg.add(m); return m; };
    add2(new THREE.SphereGeometry(4.6, 10, 8), body, 0, 3.5).scale.set(1.25, 1, 1);
    add2(new THREE.SphereGeometry(3, 10, 8), headC, 4.4, 8.2);
    const bk = add2(new THREE.ConeGeometry(1.2, 3.2, 6), beak, 7.8, 7.9); bk.rotation.z = -Math.PI / 2;
    const tail = add2(new THREE.ConeGeometry(2, 8, 6), extra || body, -7, 5); tail.rotation.z = Math.PI / 2 + 0.5;
  };
  if (ex.has("kozhi")) bird(shW, "#f4f1e6", "#f4f1e6", "#f08a24", "#3a2a1a");
  if (ex.has("thatha")) bird(-shW, "#3fae4a", "#3fae4a", "#d62839", "#2f7fd0");
  const band = new THREE.Mesh(new THREE.CylinderGeometry(10.8, 10.8, 3.5, 16), mat("#d6362b")); band.visible = false; hs(band, 0, 82);
  g.userData.band = band;
  band.userData.keep = true;
  if (opts.seat) L.thigh.userData.keep = R.thigh.userData.keep = L.shin.userData.keep = R.shin.userData.keep = true;
  g.userData.rig = { hips, torso, legL: L.leg, legR: R.leg, kneeL: L.knee, kneeR: R.knee, armL: AL.arm, armR: AR.arm, elbowL: AL.elbow, elbowR: AR.elbow, head: headSpace, neck, skirt, phase: 0, amt: 0, thighs: [L.thigh, R.thigh], shins: [L.shin, R.shin], lowMat, wrap: wrap || gown || bigSkirt, female };
  poseRig(g.userData.rig, 0, 0, false);
  if (!opts.noCompact) compactModel(g);
  return g;
}

// ---- fewer draw calls: inside every joint, all the plain-coloured parts become one mesh ----
// (a person goes from ~70 meshes to ~14). Textured cloth, the seeker band and the leg parts
// that change colour when sitting stay separate.
const vcMats = {};
const vcMat = (side) => vcMats[side] || (vcMats[side] = Object.assign(new THREE.MeshLambertMaterial({ vertexColors: true, side }), { userData: { shared: true } }));
export function compactModel(root, skip = () => false) {
  const groups = [];
  root.traverse((o) => { if (!o.isMesh || o === root) groups.push(o); });
  for (const parent of groups) {
    const kids = parent.children.filter((c) => c.isMesh && !c.children.length && !c.userData.keep && !skip(c) && c.material && c.material.isMeshLambertMaterial && !c.material.map && !c.material.transparent && !c.material.vertexColors && c.material.emissive.getHex() === 0);
    const bySide = new Map();
    for (const c of kids) { const k = c.material.side; if (!bySide.has(k)) bySide.set(k, []); bySide.get(k).push(c); }
    for (const [side, list] of bySide) {
      if (list.length < 2) continue;
      const geos = [];
      let cast = false;
      for (const c of list) {
        c.updateMatrix();
        let gm = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
        for (const k of Object.keys(gm.attributes)) if (k !== "position" && k !== "normal") gm.deleteAttribute(k);
        if (!gm.attributes.normal) gm.computeVertexNormals();
        gm.applyMatrix4(c.matrix);
        const n = gm.attributes.position.count, col = new Float32Array(n * 3), cc = c.material.color;
        for (let i = 0; i < n; i++) { col[i * 3] = cc.r; col[i * 3 + 1] = cc.g; col[i * 3 + 2] = cc.b; }
        gm.setAttribute("color", new THREE.BufferAttribute(col, 3));
        geos.push(gm); cast = cast || c.castShadow;
        parent.remove(c);
      }
      const merged = mergeGeometries(geos, false); geos.forEach((x) => x.dispose());
      const m = new THREE.Mesh(merged, vcMat(side)); m.castShadow = cast; m.userData.compact = true;
      parent.add(m);
    }
  }
  // painted panels, glass and the like: every part of one material in a joint becomes one mesh
  for (const parent of groups) {
    const by = new Map();
    for (const c of parent.children) if (c.isMesh && !c.isSkinnedMesh && !c.children.length && !c.userData.keep && !skip(c) && c.material && (c.material.isMeshStandardMaterial || c.material.isMeshPhongMaterial) && !c.material.map) { const k = c.material.uuid; if (!by.has(k)) by.set(k, []); by.get(k).push(c); }
    for (const list of by.values()) {
      if (list.length < 2) continue;
      const geos = list.map((c) => { c.updateMatrix(); const gm = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone(); for (const k of Object.keys(gm.attributes)) if (k !== "position" && k !== "normal") gm.deleteAttribute(k); if (!gm.attributes.normal) gm.computeVertexNormals(); return gm.applyMatrix4(c.matrix); });
      const m = new THREE.Mesh(mergeGeometries(geos, false), list[0].material); geos.forEach((x) => x.dispose()); m.castShadow = list.some((c) => c.castShadow); m.receiveShadow = true; m.userData.compact = true;
      for (const c of list) parent.remove(c); parent.add(m);
    }
  }
  return root;
}

// Walk cycle: `phase` advances with distance walked, `amt` 0..1 is how much we're walking
// (ease it for smooth starts and stops). `armed`: hands forward on the gun instead of swinging.
function poseRig(r, phase, amt, armed) {
  const s = Math.sin(phase), c = Math.cos(phase);
  // shorter steps inside a mundu or a long skirt, so knees don't poke through the cloth
  const la = r.skirt ? 0.19 : 0.52, ka = r.skirt ? 0.22 : 0.85;
  r.legL.rotation.z = s * la * amt;
  r.legR.rotation.z = -s * la * amt;
  r.kneeL.rotation.z = -(0.06 + Math.max(0, c) * ka * amt);
  r.kneeR.rotation.z = -(0.06 + Math.max(0, -c) * ka * amt);
  r.torso.rotation.y = s * 0.07 * amt;
  r.hips.rotation.y = -s * 0.05 * amt;
  if (r.skirt) { r.skirt.rotation.z = Math.sin(phase * 2) * 0.03 * amt; r.skirt.rotation.x = s * 0.035 * amt; }
  if (armed) {
    // both hands forward on the gun, a small sway while walking
    // right hand on the grip, left hand cupping it (worked out from the shoulder to the gun)
    r.armR.rotation.set(0.66, 0, 0.83 + s * 0.03 * amt);
    r.armL.rotation.set(-0.69, 0, 0.85 + s * 0.03 * amt);
    r.elbowR.rotation.set(0, 0, 0.06);
    r.elbowL.rotation.set(0, 0, 0.14);
  } else {
    r.armL.rotation.set(-0.07, 0, -s * 0.48 * amt);
    r.armR.rotation.set(0.07, 0, s * 0.48 * amt);
    r.elbowL.rotation.set(0, 0, 0.18 + Math.max(0, -s) * 0.45 * amt);
    r.elbowR.rotation.set(0, 0, 0.18 + Math.max(0, s) * 0.45 * amt);
  }
}
// sitting on a seat with hands forward on handlebars/steering; the mundu now covers the thighs
export function seatPerson(person, opts = {}) {
  if (person && person.userData.look) humanSeat(person, opts);
  const r = person && person.userData.rig;
  if (!r) return;
  r.seated = true;
  if (r.skirt) r.skirt.visible = false;
  if (r.wrap) { for (const m of r.thighs) m.material = r.lowMat; for (const m of r.shins) m.material = r.lowMat; }
  r.legL.rotation.set(0.12, 0, 1.5); r.legR.rotation.set(-0.12, 0, 1.5);
  r.kneeL.rotation.set(0, 0, -1.45); r.kneeR.rotation.set(0, 0, -1.45);
  r.armL.rotation.set(-0.25, 0, 1.05); r.armR.rotation.set(0.25, 0, 1.05);
  r.elbowL.rotation.set(0, 0, 0.45); r.elbowR.rotation.set(0, 0, 0.45);
  r.torso.rotation.set(0, 0, 0); r.hips.rotation.set(0, 0, 0);
}
// palms joined at the chest, head a little bowed (thozhal)
export function prayPose(person) {
  if (person && person.userData.human) { person.userData.praying = true; return; }
  const r = person && person.userData.rig;
  if (!r) return;
  r.armR.rotation.set(0.55, 0, 0.42); r.armL.rotation.set(-0.55, 0, 0.42);
  r.elbowR.rotation.set(0.25, 0, 1.95); r.elbowL.rotation.set(-0.25, 0, 1.95);
  r.legL.rotation.set(0, 0, 0); r.legR.rotation.set(0, 0, 0); r.kneeL.rotation.set(0, 0, -0.04); r.kneeR.rotation.set(0, 0, -0.04);
  r.head.rotation.z = -0.22; r.torso.rotation.set(0, 0, -0.05);
}
export function animatePerson(person, phase, moving, armed, dt, act) {
  if (person && person.userData.human) { humanStep(person, phase, moving, armed, dt, act); return; }
  const r = person && person.userData.rig;
  if (!r || r.seated) return;
  r.head.rotation.z = 0; r.torso.rotation.z = 0;
  r.amt += ((moving ? 1 : 0) - r.amt) * Math.min(1, dt * 8);
  poseRig(r, phase, r.amt, armed);
}

export function buildGun(id, gunY = 58) {
  const g = new THREE.Group();
  const dark = mat("#2a2a2a"), metal = mat("#555"), wood = mat("#7a4a2a");
  const add = (geo, m, x, y, z = 0) => { const o = shade(new THREE.Mesh(geo, m)); o.position.set(x, y, z); g.add(o); return o; };
  switch (id) {
    case "chappal": {
      const sole = add(new THREE.BoxGeometry(22, 2, 9), mat("#3d6bd6"), 28, gunY);
      add(new THREE.BoxGeometry(3, 4, 8), mat("#f4f1e6"), 24, gunY + 2);
      sole.rotation.z = 0.4; break;
    }
    case "smg": add(new THREE.BoxGeometry(26, 7, 5), dark, 32, gunY + 2); add(new THREE.BoxGeometry(5, 12, 4), metal, 32, gunY - 6); add(new THREE.BoxGeometry(5, 9, 4), dark, 24, gunY - 4); break;
    case "shotgun": add(new THREE.BoxGeometry(40, 5, 5), metal, 36, gunY + 3); add(new THREE.BoxGeometry(16, 7, 6), wood, 16, gunY); add(new THREE.BoxGeometry(12, 4, 5), wood, 40, gunY - 1); break;
    case "rifle": add(new THREE.BoxGeometry(42, 6, 5), dark, 34, gunY + 2); add(new THREE.BoxGeometry(14, 8, 5), wood, 14, gunY); add(new THREE.BoxGeometry(5, 11, 4), metal, 32, gunY - 6); break;
    case "sniper": {
      add(new THREE.BoxGeometry(54, 5, 5), dark, 40, gunY + 2); add(new THREE.BoxGeometry(16, 8, 5), wood, 14, gunY);
      const sc = add(new THREE.CylinderGeometry(2.6, 2.6, 16, 10), metal, 32, gunY + 8); sc.rotation.z = Math.PI / 2; break;
    }
    case "thenga": { add(new THREE.SphereGeometry(8, 12, 10), mat("#6b4a1f"), 26, gunY + 2); break; }
    case "manga": { const m = add(new THREE.SphereGeometry(6, 10, 8), mat("#8fbf3a"), 26, gunY + 2); m.scale.set(1.3, 1, 1); break; }
    case "mutta": { const m = add(new THREE.SphereGeometry(5, 10, 8), mat("#fbf6ea"), 26, gunY + 2); m.scale.set(1, 1.3, 1); break; }
    case "pazham": { const m = add(new THREE.CapsuleGeometry(3, 14, 4, 8), mat("#f2d43a"), 28, gunY + 2); m.rotation.z = 1.2; break; }
    case "unakka": { const m = add(new THREE.BoxGeometry(22, 7, 2), mat("#a98552"), 30, gunY + 2); add(new THREE.ConeGeometry(5, 7, 4), mat("#8a6a3a"), 18, gunY + 2).rotation.z = Math.PI / 2; void m; break; }
    case "choolu": { const st = add(new THREE.CylinderGeometry(1.4, 1.4, 44, 6), mat("#c9a86a"), 30, gunY + 6); st.rotation.z = -1.0; const br = add(new THREE.ConeGeometry(7, 22, 8), mat("#d8c27a"), 48, gunY - 6); br.rotation.z = -1.0 + Math.PI; break; }
    case "chatti": { const pan = add(new THREE.CylinderGeometry(13, 9, 6, 16), mat("#1f1f1f"), 34, gunY + 6); pan.rotation.z = -0.5; add(new THREE.BoxGeometry(14, 3, 3), mat("#3a2a1a"), 20, gunY); break; }
    case "vellam": { add(new THREE.BoxGeometry(20, 7, 5), mat("#2f9ae0"), 30, gunY + 2); add(new THREE.BoxGeometry(6, 9, 4), mat("#f08a24"), 24, gunY - 4); add(new THREE.CylinderGeometry(4, 4, 8, 10), mat("#f2c12e"), 31, gunY + 8); break; }
    case "unniyappam": { add(new THREE.BoxGeometry(24, 9, 9), mat("#5a3a20"), 30, gunY + 2); for (let i = 0; i < 3; i++) add(new THREE.SphereGeometry(3.4, 8, 6), mat("#7a4a20"), 22 + i * 7, gunY + 8); break; }
    case "padakkam": { for (let i = 0; i < 5; i++) add(new THREE.CylinderGeometry(1.8, 1.8, 7, 6), mat(i % 2 ? "#d62839" : "#2f9e5b"), 22 + i * 4, gunY + 2 - i * 1.5).rotation.z = 0.3; break; }
    case "kanthari": { const c = add(new THREE.ConeGeometry(4, 14, 8), mat("#d62839"), 28, gunY + 2); c.rotation.z = -Math.PI / 2; add(new THREE.CylinderGeometry(1, 1, 4, 5), mat("#2f9e5b"), 20, gunY + 2).rotation.z = Math.PI / 2; break; }
    case "ammikkallu": { const k = add(new THREE.CylinderGeometry(7, 7, 22, 10), mat("#7b746b"), 30, gunY + 2); k.rotation.z = Math.PI / 2; break; }
    case "chakka": {
      const j = add(new THREE.IcosahedronGeometry(11, 1), mat("#8fae3a"), 28, gunY + 2); j.scale.set(1.3, 1, 1);
      break;
    }
    default: add(new THREE.BoxGeometry(18, 6, 4), dark, 30, gunY + 2); add(new THREE.BoxGeometry(5, 9, 4), mat("#3a3a3a"), 24, gunY - 3);
  }
  return g;
}

// projectile looks for bullets in flight
export function projectileMesh(kind) {
  if (kind === "chappal") { const m = new THREE.Mesh(new THREE.BoxGeometry(22, 2, 9), mat("#3d6bd6")); m.userData.spin = true; return m; }
  if (kind === "thenga") { const m = new THREE.Mesh(new THREE.SphereGeometry(8, 10, 8), mat("#6b4a1f")); m.userData.spin = true; return m; }
  if (kind === "chakka") { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(12, 1), mat("#8fae3a")); m.userData.spin = true; return m; }
  const P = {
    manga: () => { const m = new THREE.Mesh(new THREE.SphereGeometry(6, 10, 8), mat("#8fbf3a")); m.scale.set(1.3, 1, 1); return m; },
    mutta: () => { const m = new THREE.Mesh(new THREE.SphereGeometry(5, 10, 8), mat("#fbf6ea")); m.scale.set(1, 1.3, 1); return m; },
    pazham: () => new THREE.Mesh(new THREE.CapsuleGeometry(3, 14, 4, 8), mat("#f2d43a")),
    unakka: () => new THREE.Mesh(new THREE.BoxGeometry(22, 7, 2), mat("#a98552")),
    choolu: () => new THREE.Mesh(new THREE.ConeGeometry(8, 22, 8), mat("#d8c27a")),
    chatti: () => new THREE.Mesh(new THREE.CylinderGeometry(13, 9, 6, 16), mat("#1f1f1f")),
    vellam: () => new THREE.Mesh(new THREE.SphereGeometry(3.5, 8, 6), new THREE.MeshLambertMaterial({ color: "#6ec8ff", transparent: true, opacity: 0.8 })),
    unniyappam: () => new THREE.Mesh(new THREE.SphereGeometry(4.5, 8, 6), mat("#7a4a20")),
    padakkam: () => new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 9, 6), mat("#d62839")),
    kanthari: () => new THREE.Mesh(new THREE.ConeGeometry(4.5, 15, 8), mat("#d62839")),
    ammikkallu: () => new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 24, 10), mat("#7b746b")),
  }[kind];
  if (P) { const m = P(); m.userData.spin = kind !== "vellam"; return m; }
  return null;
}

// ---------- Hide & Seek objects (real ones on the map, and what hiders turn into) ----------
const CHAKKA_MAT = new THREE.MeshLambertMaterial({ color: "#8fae3a", flatShading: true });
export function buildProp(kind) {
  const g = new THREE.Group();
  const add = (geo, m, x = 0, y = 0, z = 0) => { const o = shade(new THREE.Mesh(geo, m)); o.position.set(x, y, z); g.add(o); return o; };
  switch (kind) {
    case "kudam": {
      const pts = [[0, 0], [10, 1], [17, 8], [19, 18], [16, 28], [9, 33], [8, 38], [11, 41], [0, 41]].map(([x, y]) => new THREE.Vector2(x, y));
      add(new THREE.LatheGeometry(pts, 16), mat("#c8902e"));
      add(new THREE.TorusGeometry(17.5, 1.2, 6, 20), mat("#e0b23a"), 0, 18).rotation.x = Math.PI / 2;
      break;
    }
    case "vaikol": {
      add(new THREE.CylinderGeometry(14, 38, 52, 14), mat("#d6b04a"), 0, 26);
      add(new THREE.SphereGeometry(15, 12, 8), mat("#c9a23e"), 0, 52);
      add(new THREE.CylinderGeometry(2, 2, 22, 6), mat("#6b4426"), 0, 66);
      break;
    }
    case "chakka": {
      const j = add(new THREE.IcosahedronGeometry(22, 1), CHAKKA_MAT, 0, 26);
      j.scale.set(1, 1.3, 1);
      add(new THREE.CylinderGeometry(2.5, 3, 10, 6), mat("#5a3b22"), 0, 56);
      break;
    }
    case "thenga": {
      for (const [x, y, z] of [[-10, 9, -8], [10, 9, -7], [0, 9, 10], [-9, 9, 9], [9, 9, 8], [0, 24, 0]]) add(new THREE.SphereGeometry(10, 10, 8), mat("#6b4a1f"), x, y, z).scale.set(1, 1.15, 1);
      break;
    }
    case "bench": {
      add(new THREE.BoxGeometry(70, 6, 22), mat("#7a4a2a"), 0, 26);
      for (const [x, z] of [[-30, -8], [30, -8], [-30, 8], [30, 8]]) add(new THREE.BoxGeometry(5, 24, 5), mat("#5b3420"), x, 12, z);
      break;
    }
    case "cycle": {
      for (const x of [-22, 22]) add(new THREE.TorusGeometry(15, 2, 6, 18), mat("#1e1e1e"), x, 16, 0);
      const f1 = add(new THREE.BoxGeometry(46, 3, 3), mat("#b4472e"), 0, 26); f1.rotation.z = 0.1;
      const f2 = add(new THREE.BoxGeometry(3, 24, 3), mat("#b4472e"), -8, 24); f2.rotation.z = 0.3;
      add(new THREE.BoxGeometry(14, 4, 8), mat("#222"), -10, 37);
      add(new THREE.BoxGeometry(3, 3, 22), mat("#9a9a9a"), 20, 38);
      break;
    }
    case "paal": {
      add(new THREE.CylinderGeometry(14, 14, 32, 16), mat("#c9ccd1"), 0, 16);
      add(new THREE.CylinderGeometry(8, 14, 8, 16), mat("#b7bbc1"), 0, 36);
      add(new THREE.CylinderGeometry(9, 9, 5, 16), mat("#9ea3aa"), 0, 42);
      break;
    }
  }
  return g;
}
