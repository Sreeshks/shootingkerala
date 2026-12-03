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

export function buildPerson(outfitId, color, glasses) {
  const o = SK.OUTFITS[outfitId] || SK.OUTFITS.mundu;
  const g = new THREE.Group();
  const skin = mat(SKIN), black = mat("#1b1410");
  const lowerMat = o.check ? checkMat(o.bottom, o.check) : mat(o.bottom);
  // lower body: mundu / lungi / shorts / trousers / kathakali skirt
  if (o.shorts) {
    const shorts = shade(new THREE.Mesh(new THREE.CylinderGeometry(12, 13, 16, 12), lowerMat)); shorts.position.y = 30;
    const legs = shade(new THREE.Mesh(new THREE.CylinderGeometry(9, 8, 22, 10), skin)); legs.position.y = 12;
    g.add(shorts, legs);
  } else if (o.skirt) {
    const skirt = shade(new THREE.Mesh(new THREE.CylinderGeometry(12, 26, 40, 16), lowerMat)); skirt.position.y = 20;
    const band1 = new THREE.Mesh(new THREE.CylinderGeometry(19, 22, 5, 16), mat("#c8302a")); band1.position.y = 12;
    const band2 = new THREE.Mesh(new THREE.CylinderGeometry(25.5, 26.5, 4, 16), mat("#e0b23a")); band2.position.y = 2;
    g.add(skirt, band1, band2);
  } else {
    const lower = shade(new THREE.Mesh(new THREE.CylinderGeometry(o.long ? 12 : 11, o.long ? 17 : 15, 38, 12), lowerMat)); lower.position.y = 19;
    const border = new THREE.Mesh(new THREE.CylinderGeometry(15.2, 15.6, outfitId === "kasavu" ? 8 : 4, 12), mat(o.border)); border.position.y = outfitId === "kasavu" ? 5 : 3;
    g.add(lower, border);
  }
  const feet = new THREE.Mesh(new THREE.BoxGeometry(10, 4, 16), black); feet.position.set(4, 1, 0);
  // upper body
  const torso = shade(new THREE.Mesh(new THREE.CylinderGeometry(13, 11, 30, 12), mat(o.top))); torso.position.y = 53;
  g.add(feet, torso);
  if (o.stripes) {
    // the cartoon kallan's striped banian
    for (const y of [43, 50, 57, 64]) { const rr = 11 + ((y - 38) / 30) * 2 + 0.35; const st = new THREE.Mesh(new THREE.CylinderGeometry(rr + 0.2, rr, 3, 14), mat(o.stripes)); st.position.y = y; g.add(st); }
  }
  if (o.belt) { const belt = new THREE.Mesh(new THREE.CylinderGeometry(11.4, 11.4, 4, 12), mat("#3a2a1a")); belt.position.y = 39; g.add(belt); }
  if (o.shawl) { const sh = new THREE.Mesh(new THREE.BoxGeometry(6, 36, 27), mat(o.shawl)); sh.position.set(0, 55, 0); sh.rotation.x = 0.55; g.add(sh); }
  else if (!o.crown) { const towel = new THREE.Mesh(new THREE.BoxGeometry(6, 34, 26.5), mat(color)); towel.position.set(0, 55, 0); towel.rotation.x = 0.55; g.add(towel); }
  if (outfitId === "jersey") { const num = new THREE.Mesh(new THREE.BoxGeometry(1, 10, 8), mat("#1f4fa3")); num.position.set(-13, 55, 0); g.add(num); }
  // head
  const head = shade(new THREE.Mesh(new THREE.SphereGeometry(10, 14, 12), o.face ? mat(o.face) : skin)); head.position.y = 78;
  g.add(head);
  if (o.crown) {
    // kathakali kireedam: big round crown with a halo disc
    const halo = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 3, 24), mat("#e0b23a")); halo.rotation.z = Math.PI / 2; halo.position.set(-6, 86, 0);
    const halo2 = new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 3.4, 24), mat("#c8302a")); halo2.rotation.z = Math.PI / 2; halo2.position.set(-6.3, 86, 0);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(7, 11, 14, 12), mat("#e0b23a")); crown.position.y = 92;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(5, 10, 10), mat("#c8302a")); tip.position.y = 104;
    const chutti = new THREE.Mesh(new THREE.TorusGeometry(9, 2, 6, 16, Math.PI), mat("#ffffff")); chutti.rotation.set(0, Math.PI / 2, Math.PI); chutti.position.set(5, 75, 0);
    const lips = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2, 5), mat("#c8302a")); lips.position.set(9.8, 74, 0);
    g.add(halo, halo2, crown, tip, chutti, lips);
  } else {
    const hair = new THREE.Mesh(new THREE.SphereGeometry(10.6, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2.2), black); hair.position.set(-1.5, 79, 0); hair.rotation.z = 0.35;
    const stache = new THREE.Mesh(new THREE.BoxGeometry(2, 2.2, 9), black); stache.position.set(9.6, 75.5, 0);
    g.add(hair, stache);
  }
  if (o.cap) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 6, 14), mat(o.cap)); cap.position.y = 88;
    const peak = new THREE.Mesh(new THREE.BoxGeometry(8, 1.5, 16), mat("#1b1b1b")); peak.position.set(10, 85.5, 0);
    g.add(cap, peak);
  }
  if (o.belly) { const b = shade(new THREE.Mesh(new THREE.SphereGeometry(13, 14, 12), mat(o.top))); b.scale.set(0.9, 0.85, 1); b.position.set(8, 46, 0); g.add(b); const nav = new THREE.Mesh(new THREE.SphereGeometry(2, 8, 6), mat("#1b1b1b")); nav.position.set(19.5, 46, 0); g.add(nav); }
  if (o.tail) { const t = new THREE.Mesh(new THREE.CylinderGeometry(2, 3, 34, 6), mat(o.top)); t.position.set(-16, 34, 0); t.rotation.z = -0.9; g.add(t); const tip = new THREE.Mesh(new THREE.SphereGeometry(3.2, 6, 6), mat("#1b1b1b")); tip.position.set(-30, 45, 0); g.add(tip); }
  if (o.chain) { const ch = new THREE.Mesh(new THREE.TorusGeometry(9, 1.3, 6, 18), mat("#e0b23a")); ch.rotation.x = Math.PI / 2; ch.rotation.y = 0.5; ch.position.set(3, 64, 0); g.add(ch); }
  if (o.garland) { for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; const f = new THREE.Mesh(new THREE.SphereGeometry(2.6, 6, 5), mat(i % 2 ? "#ffffff" : "#f08a24")); f.position.set(Math.cos(a) * 12 + 2, 58 + Math.sin(a) * 3 - (Math.cos(a) > 0 ? Math.cos(a) * 8 : 0), Math.sin(a) * 12); g.add(f); } }
  if (o.mask) { const mk = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 10.5, 4.5, 14), mat("#111111")); mk.position.y = 80; g.add(mk); }
  if (o.beard) { const bd = new THREE.Mesh(new THREE.SphereGeometry(9, 12, 10), mat("#ffffff")); bd.scale.set(0.7, 1, 1); bd.position.set(6, 70, 0); g.add(bd); }
  if (o.pompom) { const pp = new THREE.Mesh(new THREE.SphereGeometry(4, 8, 6), mat("#ffffff")); pp.position.set(-4, 94, 0); g.add(pp); const rim = new THREE.Mesh(new THREE.CylinderGeometry(11.6, 11.6, 3, 14), mat("#ffffff")); rim.position.y = 85.5; g.add(rim); }
  if (o.toque) { const tq = new THREE.Mesh(new THREE.CylinderGeometry(11, 9, 22, 14), mat("#ffffff")); tq.position.y = 96; const puff = new THREE.Mesh(new THREE.SphereGeometry(12, 12, 8), mat("#ffffff")); puff.position.y = 108; g.add(tq, puff); }
  if (o.headload) { const sack = shade(new THREE.Mesh(new THREE.SphereGeometry(15, 12, 10), mat("#b89a62"))); sack.scale.set(1.4, 0.7, 1.1); sack.position.y = 96; const tie = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 4, 8), mat("#6b4426")); tie.position.set(0, 104, 0); g.add(sack, tie); }
  if (o.longHair) { const hr = shade(new THREE.Mesh(new THREE.BoxGeometry(8, 52, 22), mat("#111111"))); hr.position.set(-9, 58, 0); g.add(hr); }
  if (o.headband) { const hb = new THREE.Mesh(new THREE.CylinderGeometry(11.2, 11.2, 5, 14), mat(color)); hb.position.y = 83; g.add(hb); }
  // accessories from the Extras tab (the old glasses flag may be true, or a list like "glasses,kozhi")
  const ex = new Set(SK.parseExtras(glasses));
  const hatY = o.toque ? 118 : o.crown ? 110 : o.headload ? 104 : o.cap ? 92 : 86;
  const put = (geo, c, x, y, z = 0) => { const m = new THREE.Mesh(geo, mat(c)); m.position.set(x, y, z); g.add(m); return m; };
  if (ex.has("glasses")) { put(new THREE.BoxGeometry(2, 4, 16), "#111", 9.4, 80); }
  if (ex.has("mesha")) { for (const s of [-1, 1]) { const m = put(new THREE.CapsuleGeometry(1.8, 9, 4, 8), "#1b1410", 10.2, 74.5, s * 5.5); m.rotation.x = s * 1.25; const tip = put(new THREE.SphereGeometry(1.9, 6, 5), "#1b1410", 9.8, 77, s * 11); void tip; } }
  if (ex.has("thorthu")) { put(new THREE.CylinderGeometry(11.3, 11.3, 5, 14), "#f4f1e6", 0, 84); put(new THREE.CylinderGeometry(11.5, 11.5, 1.4, 14), "#d62839", 0, 82); const k = put(new THREE.BoxGeometry(5, 8, 6), "#f4f1e6", -12, 84); k.rotation.z = 0.5; }
  if (ex.has("panayola")) { put(new THREE.ConeGeometry(24, 14, 14), "#d8b56a", 0, hatY + 6); put(new THREE.CylinderGeometry(24.5, 24.5, 1.2, 14), "#a8853a", 0, hatY - 0.5); }
  if (ex.has("chiratta")) { put(new THREE.SphereGeometry(11.6, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), "#6b4a1f", -0.5, hatY - 4); for (const z of [-3, 3]) put(new THREE.SphereGeometry(1.3, 6, 5), "#2b1d12", 6, hatY + 4, z); }
  if (ex.has("kuda")) { put(new THREE.SphereGeometry(26, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2.6), "#d62839", 0, hatY + 6); put(new THREE.SphereGeometry(26.3, 16, 6, 0, Math.PI * 2, Math.PI / 4, Math.PI / 30), "#f2c12e", 0, hatY + 6); put(new THREE.CylinderGeometry(1, 1, 16, 6), "#2b2b2b", 0, hatY + 2); put(new THREE.CylinderGeometry(11.3, 11.3, 2, 14), "#2b2b2b", 0, hatY - 4); }
  if (ex.has("mullappoo")) { for (let i = 0; i < 9; i++) { const a = -1.2 + (i / 8) * 2.4; put(new THREE.SphereGeometry(2.1, 6, 5), "#fffdf2", -10.5 + Math.abs(a) * 1.5, 82 - Math.abs(a) * 4, Math.sin(a) * 9); } }
  if (ex.has("rudraksham")) { for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; put(new THREE.SphereGeometry(2.2, 6, 5), "#5a2a12", Math.cos(a) * 11 + 2, 64 - (Math.cos(a) > 0 ? Math.cos(a) * 9 : 0), Math.sin(a) * 11); } }
  const bird = (z, body, head, beak, extra) => {
    put(new THREE.SphereGeometry(6, 10, 8), body, -1, 74, z).scale.set(1.25, 1, 1);
    put(new THREE.SphereGeometry(3.8, 10, 8), head, 5, 80, z);
    const bk = put(new THREE.ConeGeometry(1.6, 4, 6), beak, 9.5, 79.5, z); bk.rotation.z = -Math.PI / 2;
    const tail = put(new THREE.ConeGeometry(2.6, 10, 6), extra || body, -9, 76, z); tail.rotation.z = Math.PI / 2 + 0.5;
  };
  if (ex.has("kozhi")) { bird(16, "#f4f1e6", "#f4f1e6", "#f08a24", "#3a2a1a"); put(new THREE.BoxGeometry(4, 4, 1.5), "#d62839", 5, 84.5, 16); }
  if (ex.has("thatha")) bird(-16, "#3fae4a", "#3fae4a", "#d62839", "#2f7fd0");
  // arms reaching forward
  const armGeo = new THREE.CylinderGeometry(3.6, 3.2, 26, 8); armGeo.rotateZ(Math.PI / 2); armGeo.translate(13, 0, 0);
  const armMat = o.id === "police" ? mat(o.top) : skin;
  const armL = new THREE.Mesh(armGeo, armMat); armL.position.set(0, 60, -9); armL.rotation.y = 0.35;
  const armR = new THREE.Mesh(armGeo, armMat); armR.position.set(0, 60, 9); armR.rotation.y = -0.35;
  g.add(armL, armR);
  // seeker headband (hide & seek)
  const band = new THREE.Mesh(new THREE.CylinderGeometry(10.8, 10.8, 3.5, 14), mat("#d6362b")); band.position.y = 81; band.visible = false;
  g.add(band);
  g.userData.band = band;
  return g;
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
