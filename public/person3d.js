/* Player characters (with shop outfits) and the weapon models. Everything faces +x. */
import * as THREE from "three";

const SK = window.SK;
const mats = new Map();
const mat = (c) => { if (!mats.has(c)) mats.set(c, new THREE.MeshLambertMaterial({ color: c })); return mats.get(c); };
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
const lathe = (pts, seg = 20) => { const p = pts[0][1] > pts[pts.length - 1][1] ? [...pts].reverse() : pts; return new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), seg); };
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
const SLEEVES = { mundu: 0, lungi: 0, kallan: 0, chumattu: 0, pulikali: 0, chef: 2, santa: 2, kathakali: 2, theyyam: 2, yakshi: 2, kasavu: 1 };
const TROUSERS = new Set(["police", "chef", "kallan", "santa"]);

export function buildPerson(outfitId, color, glasses) {
  const o = SK.OUTFITS[outfitId] || SK.OUTFITS.mundu;
  const g = new THREE.Group();
  const skin = mat(SKIN), black = mat("#1b1410");
  const paint = o.face && o.id === "pulikali" ? mat(o.top) : skin;          // pulikali paints the whole body
  const topMat = o.stripes ? stripeMat(o.top, o.stripes) : mat(o.top);
  const lowMat = o.check ? checkMat(o.bottom, o.check) : mat(o.bottom);
  const sleeves = SLEEVES[o.id] ?? 1;                                        // 0 banian, 1 short, 2 long
  const trousers = TROUSERS.has(o.id), shorts = !!o.shorts, bigSkirt = !!o.skirt, gown = !!o.long;
  const wrap = !trousers && !shorts && !bigSkirt && !gown;                    // mundu / lungi style
  const S = (m) => { m.castShadow = true; return m; };

  // ---- hips & legs ----
  const hips = new THREE.Group(); hips.position.y = HIP_Y; g.add(hips);
  const thighG = geo("thigh", () => { const c = new THREE.CapsuleGeometry(4.9, 13, 4, 10); c.translate(0, -10, 0); return c; });
  const shinG = geo("shin", () => { const c = new THREE.CapsuleGeometry(3.7, 13.5, 4, 10); c.translate(0, -9.5, 0); return c; });
  const footG = geo("foot", () => { const c = new THREE.BoxGeometry(12, 3.6, 5.4); c.translate(2.6, -20.6, 0); return c; });
  const legMatTop = trousers ? lowMat : shorts ? lowMat : skin, legMatLow = trousers ? lowMat : skin;
  const footMat = (o.id === "theyyam" || o.id === "kathakali" || o.id === "pulikali") ? skin : trousers ? mat("#141414") : mat("#5a3a22");
  const mkLeg = (z) => {
    const leg = new THREE.Group(); leg.position.set(0, -1, z); hips.add(leg);
    const thigh = S(new THREE.Mesh(thighG, legMatTop)); leg.add(thigh);
    const knee = new THREE.Group(); knee.position.y = -21; leg.add(knee);
    const shin = S(new THREE.Mesh(shinG, legMatLow)); knee.add(shin);
    knee.add(S(new THREE.Mesh(footG, footMat)));
    return { leg, knee, thigh, shin };
  };
  const L = mkLeg(-5.4), R = mkLeg(5.4);
  // pelvis
  hips.add(S(new THREE.Mesh(geo("pelvis", () => { const c = lathe([[0, -6], [9.5, -5], [10.8, 0], [10.6, 3]]); c.scale(0.72, 1, 1); return c; }), trousers || shorts ? lowMat : wrap ? lowMat : topMat)));

  // ---- lower garment ----
  let skirt = null;
  if (wrap || gown || bigSkirt) {
    skirt = new THREE.Group(); skirt.position.y = 2; hips.add(skirt);
    const prof = bigSkirt ? [[11, 0], [15, -10], [21, -24], [27, -40], [27.5, -44], [0.1, -44]]
      : gown ? [[11, 0], [11.5, -12], [13.5, -26], [16, -40], [16.4, -44], [0.1, -44]]
      : [[11.2, 0], [11.8, -10], [12.6, -22], [13.4, -34], [13.8, -41], [0.1, -41.2]];
    const key = bigSkirt ? "skirtBig" : gown ? "gown" : "mundu";
    skirt.add(S(new THREE.Mesh(geo(key, () => { const c = lathe(prof, 22); c.scale(bigSkirt ? 1 : 0.8, 1, 1); return c; }), lowMat)));
    if (o.border) {
      const bh = o.id === "kasavu" || o.id === "groom" ? 6 : 3;
      const bottom = bigSkirt ? -44 : gown ? -44 : -41.2, rr = bigSkirt ? 27.6 : gown ? 16.5 : 13.9;
      const band = new THREE.Mesh(geo("band" + key + bh, () => { const c = lathe([[rr - 0.4, bottom + bh], [rr + 0.25, bottom + bh], [rr + 0.25, bottom + 0.2]], 22); c.scale(bigSkirt ? 1 : 0.8, 1, 1); return c; }), mat(o.border));
      skirt.add(band);
      if (bigSkirt) { const b2 = new THREE.Mesh(geo("band2", () => lathe([[18.5, -18], [19.5, -18], [20.2, -24], [19.2, -24]], 22)), mat("#c8302a")); skirt.add(b2); }
    }
  }

  // ---- torso ----
  const torso = new THREE.Group(); torso.position.y = HIP_Y; g.add(torso);
  const chest = S(new THREE.Mesh(geo("torso", () => { const c = lathe([[10.6, 0], [10.1, 5], [10.6, 11], [12.4, 19], [13.2, 24], [12.6, 27.5], [9, 29.5], [3.6, 30.6], [0.1, 30.8]], 22); c.scale(0.64, 1, 1); return c; }), o.face && o.id === "pulikali" ? topMat : topMat));
  torso.add(chest);
  if (o.belly) { const b = S(new THREE.Mesh(new THREE.SphereGeometry(10, 14, 12), topMat)); b.scale.set(0.75, 0.85, 1); b.position.set(4.5, 9, 0); torso.add(b); const nav = new THREE.Mesh(new THREE.SphereGeometry(1.4, 8, 6), mat("#1b1b1b")); nav.position.set(12, 9, 0); torso.add(nav); }
  if (o.belt) { const belt = new THREE.Mesh(geo("belt", () => { const c = new THREE.CylinderGeometry(11, 11, 3.2, 20); c.scale(0.68, 1, 1); return c; }), mat("#3a2a1a")); belt.position.y = 2.2; torso.add(belt); const buckle = new THREE.Mesh(new THREE.BoxGeometry(1, 2.6, 3.4), mat("#d9b34a")); buckle.position.set(7.6, 2.2, 0); torso.add(buckle); }
  if (o.shawl) { for (const side of [1, -1]) { const sh = new THREE.Mesh(new THREE.BoxGeometry(1.2, 30, 5.5), mat(o.shawl)); sh.position.set(side * 7.4, 16, -1); sh.rotation.x = -0.62 * side; g.add(sh); sh.position.y += HIP_Y; } }
  else if (!o.crown) {
    // the player's colour: a thorthu (towel) over the left shoulder
    const tw = mat(color);
    const top = new THREE.Mesh(new THREE.BoxGeometry(12, 1.8, 6.5), tw); top.position.set(0, 28.6, -8.6); top.rotation.x = 0.35;
    const fr = new THREE.Mesh(new THREE.BoxGeometry(1.4, 18, 6), tw); fr.position.set(7.4, 19.5, -8.4); fr.rotation.z = -0.08;
    const bk = new THREE.Mesh(new THREE.BoxGeometry(1.4, 16, 6), tw); bk.position.set(-7.4, 20.5, -8.4);
    torso.add(top, fr, bk);
  }
  if (outfitId === "jersey") { const num = new THREE.Mesh(new THREE.BoxGeometry(0.6, 9, 7), mat("#1f4fa3")); num.position.set(-8.3, 18, 0); torso.add(num); }
  if (o.chain) { const ch = new THREE.Mesh(new THREE.TorusGeometry(6, 0.8, 6, 18), mat("#e0b23a")); ch.rotation.x = Math.PI / 2; ch.rotation.y = 0.45; ch.scale.set(0.9, 1.25, 1); ch.position.set(3.4, 25.5, 0); torso.add(ch); }
  if (o.garland) { for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; const f = new THREE.Mesh(new THREE.SphereGeometry(1.9, 6, 5), mat(i % 2 ? "#ffffff" : "#f08a24")); f.position.set(Math.cos(a) * 8.5 + 1, 26 + Math.sin(a) * 1.5 - (Math.cos(a) > 0 ? Math.cos(a) * 9 : 0), Math.sin(a) * 11); torso.add(f); } }
  if (o.tail) { const t = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.4, 30, 6), topMat); t.position.set(-13, 0, 0); t.rotation.z = -0.9; torso.add(t); const tip = new THREE.Mesh(new THREE.SphereGeometry(2.6, 6, 6), mat("#1b1b1b")); tip.position.set(-25, 9, 0); torso.add(tip); }
  if (o.longHair) { const hr = S(new THREE.Mesh(new THREE.BoxGeometry(5, 40, 17), mat("#111111"))); hr.position.set(-8, 16, 0); torso.add(hr); }

  // ---- arms ----
  const upG = geo("uparm", () => { const c = new THREE.CapsuleGeometry(3.3, 10, 4, 10); c.translate(0, -7.2, 0); return c; });
  const sleeveG = geo("sleeve", () => { const c = new THREE.CylinderGeometry(4.1, 3.9, 8, 12); c.translate(0, -3.6, 0); return c; });
  const foreG = geo("forearm", () => { const c = new THREE.CapsuleGeometry(2.8, 9.5, 4, 10); c.translate(0, -6.4, 0); return c; });
  const handG = geo("hand", () => { const c = new THREE.SphereGeometry(2.7, 10, 8); c.scale(0.8, 1.15, 0.6); c.translate(0.4, -14.6, 0); return c; });
  const armSkin = paint;
  const mkArm = (z) => {
    const arm = new THREE.Group(); arm.position.set(0, HIP_Y + 26.2, z); g.add(arm);
    arm.add(S(new THREE.Mesh(upG, sleeves === 2 ? topMat : armSkin)));
    if (sleeves === 1) arm.add(S(new THREE.Mesh(sleeveG, topMat)));
    const elbow = new THREE.Group(); elbow.position.y = -14.6; arm.add(elbow);
    elbow.add(S(new THREE.Mesh(foreG, sleeves === 2 ? topMat : armSkin)));
    elbow.add(S(new THREE.Mesh(handG, armSkin)));
    return { arm, elbow };
  };
  const AL = mkArm(-13.4), AR = mkArm(13.4);

  // ---- neck & head ----
  const neck = S(new THREE.Mesh(geo("neck", () => new THREE.CylinderGeometry(3.1, 3.5, 7, 10)), paint)); neck.position.y = HIP_Y + 31.5; g.add(neck);
  const headSpace = new THREE.Group(); headSpace.position.set(0.6, HEAD_Y, 0); headSpace.scale.setScalar(HEAD_S); g.add(headSpace);
  const hs = (mesh, x, y, z = 0) => { mesh.position.set(x, y - 78, z); headSpace.add(mesh); return mesh; };
  const faceMat = o.face ? mat(o.face) : skin;
  const head = S(new THREE.Mesh(geo("head", () => { const c = new THREE.SphereGeometry(10, 22, 16); c.scale(0.94, 1.1, 0.86); return c; }), faceMat));
  hs(head, 0, 78);
  const jaw = new THREE.Mesh(geo("jaw", () => { const c = new THREE.SphereGeometry(6.6, 14, 10); c.scale(0.9, 0.75, 1.05); return c; }), faceMat); hs(jaw, 3.4, 72.5);
  for (const z of [-8.4, 8.4]) { const ear = new THREE.Mesh(geo("ear", () => { const c = new THREE.SphereGeometry(2.4, 8, 6); c.scale(0.55, 1, 0.45); return c; }), faceMat); hs(ear, 0, 77.5, z); }
  const nose = new THREE.Mesh(geo("nose", () => { const c = new THREE.ConeGeometry(1.6, 4.6, 6); c.rotateZ(-Math.PI / 2 + 0.25); return c; }), faceMat); hs(nose, 9.6, 77);
  if (!o.mask) {
    for (const z of [-3.3, 3.3]) {
      hs(new THREE.Mesh(geo("eyeW", () => new THREE.SphereGeometry(1.7, 10, 8)), mat("#f6f1e8")), 7.6, 79.6, z);
      hs(new THREE.Mesh(geo("iris", () => new THREE.SphereGeometry(1.05, 8, 6)), mat("#2a1a10")), 8.95, 79.6, z);
      const brow = hs(new THREE.Mesh(geo("brow", () => new THREE.BoxGeometry(1.2, 1, 4.2)), black), 8.4, 82.6, z); brow.rotation.x = z > 0 ? -0.12 : 0.12;
    }
    hs(new THREE.Mesh(geo("mouth", () => new THREE.BoxGeometry(1, 0.9, 4.4)), mat("#5a2a20")), 8.7, 72.6);
  }
  if (o.crown) {
    const halo = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 3, 24), mat("#e0b23a")); halo.rotation.z = Math.PI / 2; hs(halo, -6, 86);
    const halo2 = new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 3.4, 24), mat("#c8302a")); halo2.rotation.z = Math.PI / 2; hs(halo2, -6.3, 86);
    hs(new THREE.Mesh(new THREE.CylinderGeometry(7, 11, 14, 12), mat("#e0b23a")), 0, 92);
    hs(new THREE.Mesh(new THREE.ConeGeometry(5, 10, 10), mat("#c8302a")), 0, 104);
    const chutti = new THREE.Mesh(new THREE.TorusGeometry(9, 2, 6, 16, Math.PI), mat("#ffffff")); chutti.rotation.set(0, Math.PI / 2, Math.PI); hs(chutti, 5, 75);
    hs(new THREE.Mesh(new THREE.BoxGeometry(1.5, 2, 5), mat("#c8302a")), 9.8, 73);
  } else {
    // short black hair, a little longer at the back; Kerala moustache
    const hair = new THREE.Mesh(geo("hair", () => new THREE.SphereGeometry(10.5, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2.05)), black);
    hair.scale.set(0.95, 1.05, 0.9); hair.rotation.z = 0.32; hs(hair, -1.2, 79.3);
    const back = new THREE.Mesh(geo("hairback", () => { const c = new THREE.SphereGeometry(9.6, 14, 10); c.scale(0.7, 0.95, 0.88); return c; }), black); hs(back, -3.6, 76.8);
    if (!o.beard && !o.mask && !o.longHair) hs(new THREE.Mesh(geo("stache", () => { const c = new THREE.CapsuleGeometry(0.9, 4.6, 3, 6); c.rotateX(Math.PI / 2); return c; }), black), 9.1, 74.6);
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
  const hatY = o.toque ? 118 : o.crown ? 110 : o.headload ? 104 : o.cap ? 92 : 87;
  const put = (gm, c, x, y, z = 0) => hs(new THREE.Mesh(gm, mat(c)), x, y, z);
  if (ex.has("glasses")) { put(new THREE.BoxGeometry(1.6, 3.6, 15), "#111", 9.2, 80); put(new THREE.BoxGeometry(1, 0.8, 18), "#111", 8.6, 81.4); }
  if (ex.has("mesha")) { for (const s2 of [-1, 1]) { const m = put(new THREE.CapsuleGeometry(1.8, 9, 4, 8), "#1b1410", 9.8, 74.5, s2 * 5.5); m.rotation.x = s2 * 1.25; put(new THREE.SphereGeometry(1.9, 6, 5), "#1b1410", 9.4, 77, s2 * 11); } }
  if (ex.has("thorthu")) { put(new THREE.CylinderGeometry(11.3, 11.3, 5, 16), "#f4f1e6", 0, 84); put(new THREE.CylinderGeometry(11.5, 11.5, 1.4, 16), "#d62839", 0, 82); const k = put(new THREE.BoxGeometry(5, 8, 6), "#f4f1e6", -12, 84); k.rotation.z = 0.5; }
  if (ex.has("panayola")) { put(new THREE.ConeGeometry(24, 14, 16), "#d8b56a", 0, hatY + 6); put(new THREE.CylinderGeometry(24.5, 24.5, 1.2, 16), "#a8853a", 0, hatY - 0.5); }
  if (ex.has("chiratta")) { put(new THREE.SphereGeometry(11.6, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), "#6b4a1f", -0.5, hatY - 4); for (const z of [-3, 3]) put(new THREE.SphereGeometry(1.3, 6, 5), "#2b1d12", 6, hatY + 4, z); }
  if (ex.has("kuda")) { put(new THREE.SphereGeometry(26, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2.6), "#d62839", 0, hatY + 6); put(new THREE.SphereGeometry(26.3, 16, 6, 0, Math.PI * 2, Math.PI / 4, Math.PI / 30), "#f2c12e", 0, hatY + 6); put(new THREE.CylinderGeometry(1, 1, 16, 6), "#2b2b2b", 0, hatY + 2); put(new THREE.CylinderGeometry(11.3, 11.3, 2, 14), "#2b2b2b", 0, hatY - 4); }
  if (ex.has("mullappoo")) { for (let i = 0; i < 9; i++) { const a = -1.2 + (i / 8) * 2.4; put(new THREE.SphereGeometry(2.1, 6, 5), "#fffdf2", -10.5 + Math.abs(a) * 1.5, 82 - Math.abs(a) * 4, Math.sin(a) * 9); } }
  if (ex.has("rudraksham")) { for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; const b = new THREE.Mesh(new THREE.SphereGeometry(1.5, 6, 5), mat("#5a2a12")); b.position.set(Math.cos(a) * 8 + 1, 25.5 - (Math.cos(a) > 0 ? Math.cos(a) * 8 : 0), Math.sin(a) * 10.5); torso.add(b); } }
  // birds sit on the shoulders (body space)
  const bird = (z, body, headC, beak, extra) => {
    const bg = new THREE.Group(); bg.position.set(-1, HIP_Y + 30, z); g.add(bg);
    const add2 = (gm, c, x, y) => { const m = new THREE.Mesh(gm, mat(c)); m.position.set(x, y, 0); bg.add(m); return m; };
    add2(new THREE.SphereGeometry(4.6, 10, 8), body, 0, 3.5).scale.set(1.25, 1, 1);
    add2(new THREE.SphereGeometry(3, 10, 8), headC, 4.4, 8.2);
    const bk = add2(new THREE.ConeGeometry(1.2, 3.2, 6), beak, 7.8, 7.9); bk.rotation.z = -Math.PI / 2;
    const tail = add2(new THREE.ConeGeometry(2, 8, 6), extra || body, -7, 5); tail.rotation.z = Math.PI / 2 + 0.5;
  };
  if (ex.has("kozhi")) { bird(13, "#f4f1e6", "#f4f1e6", "#f08a24", "#3a2a1a"); }
  if (ex.has("thatha")) bird(-13, "#3fae4a", "#3fae4a", "#d62839", "#2f7fd0");
  // seeker headband (hide & seek)
  const band = new THREE.Mesh(new THREE.CylinderGeometry(10.8, 10.8, 3.5, 16), mat("#d6362b")); band.visible = false; hs(band, 0, 82);
  g.userData.band = band;
  g.userData.rig = { hips, torso, legL: L.leg, legR: R.leg, kneeL: L.knee, kneeR: R.knee, armL: AL.arm, armR: AR.arm, elbowL: AL.elbow, elbowR: AR.elbow, head: headSpace, neck, skirt, phase: 0, amt: 0, thighs: [L.thigh, R.thigh], shins: [L.shin, R.shin], lowMat, wrap: wrap || gown || bigSkirt };
  poseRig(g.userData.rig, 0, 0, false);
  return g;
}

// Walk cycle: `phase` advances with distance walked, `amt` 0..1 is how much we're walking
// (ease it for smooth starts and stops). `armed`: hands forward on the gun instead of swinging.
function poseRig(r, phase, amt, armed) {
  const s = Math.sin(phase), c = Math.cos(phase);
  // shorter steps inside a mundu or a long skirt, so knees don't poke through the cloth
  const la = r.skirt ? 0.26 : 0.52, ka = r.skirt ? 0.35 : 0.85;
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
export function seatPerson(person) {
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
export function animatePerson(person, phase, moving, armed, dt) {
  const r = person && person.userData.rig;
  if (!r || r.seated) return;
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
