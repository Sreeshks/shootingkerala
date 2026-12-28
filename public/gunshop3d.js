/* The town gun shop: an open-fronted shop with a glass counter, a wall rack of guns and the
   shop chettan behind the counter. When you buy something he walks to the rack, takes the gun
   down, carries it back and lays it on the counter in front of you; you then pick it up. */
import * as THREE from "three";
import { buildPerson, animatePerson, buildGun, compactModel } from "./person3d.js";

const mats = new Map();
const lam = (c) => { if (!mats.has(c)) { const m = new THREE.MeshLambertMaterial({ color: c }); m.userData.shared = true; mats.set(c, m); } return mats.get(c); };
const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
const SH = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

// s: { x, y (shop centre), w, h, rackGuns } — open side faces -y (north)
export function buildGunShop(s, ctx) {
  const g = new THREE.Group();
  const W = s.w, D = s.h, H = 150;
  const wall = lam("#e9dcc0"), dark = lam("#3a2a1e"), glass = new THREE.MeshPhongMaterial({ color: "#bfe3ee", transparent: true, opacity: 0.35, shininess: 90 });
  g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(W, 4, D), lam("#8a6a4a"))), 0, 2, 0));                 // wooden floor
  g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(W, H, 14), wall)), 0, H / 2, D / 2 - 7));               // back wall
  for (const sx of [-1, 1]) g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(14, H, D), wall)), sx * (W / 2 - 7), H / 2, 0));
  g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(W + 20, 8, D + 20), lam("#8b2f24"))), 0, H + 4, 0));     // roof slab
  // sign board over the front
  const c = document.createElement("canvas"); c.width = 512; c.height = 96;
  const x2 = c.getContext("2d"); x2.fillStyle = "#1d2a38"; x2.fillRect(0, 0, 512, 96); x2.fillStyle = "#f2c12e";
  x2.font = "bold 40px 'Noto Sans Malayalam', sans-serif"; x2.textAlign = "center"; x2.fillText("🔫 തോക്ക് കട · GUN SHOP", 256, 62);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(W - 10, 22), new THREE.MeshBasicMaterial({ map: tex }));
  sign.position.set(0, H - 6, -D / 2 - 1); sign.rotation.y = Math.PI; g.add(sign);
  // the glass-topped counter across the shop
  const cz = -D / 2 + 58;
  g.add(at(SH(new THREE.Mesh(new THREE.BoxGeometry(W - 50, 34, 16), dark)), 0, 17, cz));
  g.add(at(new THREE.Mesh(new THREE.BoxGeometry(W - 46, 2, 20), glass), 0, 35, cz));
  // the rack on the back wall with guns on pegs
  const rack = new THREE.Group();
  rack.add(at(new THREE.Mesh(new THREE.BoxGeometry(W - 40, 56, 3), lam("#6b4a2a")), 0, 62, 0));
  const slots = [];
  (s.rackGuns || []).forEach((id, i) => {
    const n = s.rackGuns.length, x = -((W - 70) / 2) + (i * (W - 70)) / Math.max(1, n - 1);
    const gun = buildGun(id, 0); compactModel(gun); gun.position.set(x - 20, 62 + (i % 2 ? -12 : 12), -4); gun.rotation.y = Math.PI / 2; gun.scale.setScalar(0.9);
    rack.add(gun); slots.push({ id, x, gun });
  });
  rack.position.set(0, 0, D / 2 - 16); g.add(rack);
  // the shop chettan
  const keeper = buildPerson("mundu", "#2f7fd0", "");
  keeper.scale.setScalar(window.SK.PEOPLE); keeper.position.set(0, 0, cz + 24); keeper.rotation.y = Math.PI / 2;   // faces the front (-z)
  g.add(keeper);
  g.position.set(s.x, ctx.gy, s.y);
  const state = { mode: "idle", t: 0, item: null, gunHand: null, onCounter: null, slots, cz, D, keeper, phase: 0, g };
  return { group: g, state };
}

// walk the chettan to the rack, back to the counter, and lay the gun down. Returns true while busy.
export function serveGun(st, id) {
  if (st.mode !== "idle" && st.mode !== "waiting") return false;
  if (st.onCounter) { st.g.remove(st.onCounter); st.onCounter = null; }
  st.item = id; st.mode = "toRack"; st.t = 0;
  return true;
}
export function takeGun(st) {
  if (!st.onCounter) return null;
  const id = st.item; st.g.remove(st.onCounter); st.onCounter = null; st.mode = "idle"; st.item = null;
  return id;
}
export function tickGunShop(st, dt) {
  const k = st.keeper, slot = st.slots.find((q) => q.id === st.item) || st.slots[0];
  const rackZ = st.D / 2 - 40, counterZ = st.cz + 30;
  const walkTo = (x, z) => {
    const dx = x - k.position.x, dz = z - k.position.z, d = Math.hypot(dx, dz);
    if (d < 4) return true;
    const sp = Math.min(d, 70 * dt); k.position.x += (dx / d) * sp; k.position.z += (dz / d) * sp;
    k.rotation.y = -Math.atan2(dz, dx);
    st.phase += dt * 6; animatePerson(k, st.phase, true, false, dt);
    return false;
  };
  if (st.mode === "toRack") { if (walkTo(slot ? slot.x : 0, rackZ)) { st.mode = "take"; st.t = 0; } }
  else if (st.mode === "take") {
    st.t += dt; k.rotation.y = -Math.PI / 2; animatePerson(k, st.phase, false, false, dt);
    if (st.t > 0.7) { st.gunHand = buildGun(st.item, 0); st.gunHand.scale.setScalar(0.9); k.add(st.gunHand); st.gunHand.position.set(14, 52, 8); st.mode = "back"; }
  } else if (st.mode === "back") {
    if (walkTo(0, counterZ)) { st.mode = "lay"; st.t = 0; }
    if (st.gunHand) st.gunHand.position.set(14, 52, 8);
  } else if (st.mode === "lay") {
    st.t += dt; k.rotation.y = Math.PI / 2; animatePerson(k, st.phase, false, false, dt);
    if (st.t > 0.5 && st.gunHand) {
      k.remove(st.gunHand); st.gunHand = null;
      const gun = buildGun(st.item, 0); gun.scale.setScalar(1.0); gun.position.set(-20, 38, st.cz); gun.rotation.y = 0.3;
      st.g.add(gun); st.onCounter = gun; st.mode = "waiting";
    }
  } else { k.rotation.y = Math.PI / 2; animatePerson(k, st.phase, false, false, dt); }
  return st.mode !== "idle" && st.mode !== "waiting";
}
