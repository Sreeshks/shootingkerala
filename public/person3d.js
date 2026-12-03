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
    const lower = shade(new THREE.Mesh(new THREE.CylinderGeometry(11, 15, 38, 12), lowerMat)); lower.position.y = 19;
    const border = new THREE.Mesh(new THREE.CylinderGeometry(15.2, 15.6, outfitId === "kasavu" ? 8 : 4, 12), mat(o.border)); border.position.y = outfitId === "kasavu" ? 5 : 3;
    g.add(lower, border);
  }
  const feet = new THREE.Mesh(new THREE.BoxGeometry(10, 4, 16), black); feet.position.set(4, 1, 0);
  // upper body
  const torso = shade(new THREE.Mesh(new THREE.CylinderGeometry(13, 11, 30, 12), mat(o.top))); torso.position.y = 53;
  g.add(feet, torso);
  if (o.stripes) {
    // the cartoon kallan's striped banian
    for (const y of [44, 52, 60, 68]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(12.9 - (y - 44) * 0.0, 12.9, 3.2, 12), mat(o.stripes)); st.position.y = y; st.scale.set(1.0 + (y - 44) * 0.004, 1, 1.0 + (y - 44) * 0.004); g.add(st); }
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
  if (o.mask) { const mk = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 10.5, 4.5, 14), mat("#111111")); mk.position.y = 80; g.add(mk); }
  if (o.headband) { const hb = new THREE.Mesh(new THREE.CylinderGeometry(11.2, 11.2, 5, 14), mat(color)); hb.position.y = 83; g.add(hb); }
  if (glasses) {
    const gl = new THREE.Mesh(new THREE.BoxGeometry(2, 4, 16), mat("#111")); gl.position.set(9.4, 80, 0);
    g.add(gl);
  }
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
