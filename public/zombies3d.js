// Zombies drawn with instanced meshes: every zombie shares the same few draw calls
// (legs, body, head, arms, glowing eyes), so 50 zombies cost about as much as one.
import * as THREE from "three";

const MAX = 90;
const SKIN = { walker: "#7f9f6a", runner: "#a3b26a", big: "#6b8a5a" };
const SHIRTS = ["#6b5a4a", "#4a5a6b", "#7a3a32", "#5a6b3a", "#8a7a5a", "#3a3a4a"];
const SCALE = { walker: [1, 1, 1], runner: [0.85, 0.95, 0.85], big: [1.55, 1.55, 1.55] };

export function createZombies(scene, heightAt) {
  const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
  const make = (geo, mat, count) => { const m = new THREE.InstancedMesh(geo, mat, count); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.castShadow = true; m.frustumCulled = false; m.count = 0; scene.add(m); return m; };
  const legGeo = new THREE.BoxGeometry(8, 32, 9); legGeo.translate(0, -16, 0);           // pivot at the hip
  const armGeo = new THREE.BoxGeometry(30, 7, 7); armGeo.translate(13, 0, 0);            // pivot at the shoulder, reaching forward
  const torsoGeo = new THREE.BoxGeometry(15, 30, 24);
  const headGeo = new THREE.SphereGeometry(10, 10, 8);
  const eyeGeo = new THREE.BoxGeometry(2, 2.6, 2.6);
  const legs = make(legGeo, lam("#3d3a34"), MAX * 2);
  const arms = make(armGeo, lam("#ffffff"), MAX * 2);
  const torso = make(torsoGeo, lam("#ffffff"), MAX);
  const head = make(headGeo, lam("#ffffff"), MAX);
  const eyes = make(eyeGeo, new THREE.MeshBasicMaterial({ color: "#ff3b2f" }), MAX * 2);
  eyes.castShadow = false;
  const state = new Map(); // id -> { walk, lastX, lastY, shirt, flash, dying }
  const dying = [];
  const m4 = new THREE.Matrix4(), base = new THREE.Matrix4(), part = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  let seed = 1;

  function info(z) {
    let st = state.get(z.id);
    if (!st) { st = { walk: Math.random() * 6, lastX: z.x, lastY: z.y, shirt: SHIRTS[(seed++ * 7) % SHIRTS.length], flash: 0, wob: Math.random() * 6 }; state.set(z.id, st); }
    return st;
  }

  function put(i, z, st, now, fall = 0) {
    const sc = SCALE[z.kind] || SCALE.walker;
    const y = heightAt(z.x, z.y) - fall * 10;
    e.set(fall * 1.45, -z.a, 0, "YXZ");
    // lean forward a little, sway side to side
    const lean = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(now / 300 + st.wob) * 0.08, 0, -0.18));
    q.setFromEuler(e).multiply(lean);
    base.compose(v.set(z.x, y, z.y), q, s.set(sc[0], sc[1], sc[2]));
    const sw = Math.sin(st.walk) * 0.6;
    // legs
    for (let k = 0; k < 2; k++) {
      part.compose(v.set(0, 36, k ? 6 : -6), q.setFromEuler(e.set(0, 0, k ? sw : -sw)), s.set(1, 1, 1));
      legs.setMatrixAt(i * 2 + k, m4.multiplyMatrices(base, part));
    }
    // body and head
    part.compose(v.set(0, 52, 0), q.identity(), s.set(1, 1, 1)); torso.setMatrixAt(i, m4.multiplyMatrices(base, part));
    part.compose(v.set(2, 76, 0), q.setFromEuler(e.set(0.25 * Math.sin(now / 500 + st.wob), 0, 0.15)), s.set(1, 1, 1)); head.setMatrixAt(i, m4.multiplyMatrices(base, part));
    // arms reaching out, bobbing
    for (let k = 0; k < 2; k++) {
      part.compose(v.set(2, 62, k ? 15 : -15), q.setFromEuler(e.set(0, k ? -0.1 : 0.1, Math.sin(st.walk + k * 2) * 0.12 - 0.05)), s.set(1, 1, 1));
      arms.setMatrixAt(i * 2 + k, m4.multiplyMatrices(base, part));
      part.compose(v.set(10.5, 79, k ? 4 : -4), q.identity(), s.set(1, 1, 1));
      eyes.setMatrixAt(i * 2 + k, m4.multiplyMatrices(base, part));
    }
    const skin = c.set(SKIN[z.kind] || SKIN.walker);
    if (now < st.flash) skin.lerp(new THREE.Color("#ffffff"), 0.6);
    head.setColorAt(i, skin);
    arms.setColorAt(i * 2, skin); arms.setColorAt(i * 2 + 1, skin);
    const shirt = c.set(z.kind === "big" ? "#2f2a26" : st.shirt);
    if (now < st.flash) shirt.lerp(new THREE.Color("#ff6a5a"), 0.7);
    torso.setColorAt(i, shirt);
  }

  return {
    hit(id) { const st = state.get(id); if (st) st.flash = performance.now() + 130; },
    // remember where a zombie died so it can fall over
    die(z) { if (z) dying.push({ z: { ...z }, st: info(z), t0: performance.now() }); },
    update(list, dt, nearX, nearY, range) {
      const now = performance.now();
      let i = 0;
      const live = new Set();
      for (const z of list) {
        if (i >= MAX) break;
        live.add(z.id);
        if (Math.abs(z.x - nearX) > range || Math.abs(z.y - nearY) > range) continue;
        const st = info(z);
        const moved = Math.hypot(z.x - st.lastX, z.y - st.lastY);
        st.walk += moved * (z.kind === "runner" ? 0.16 : 0.1);
        st.lastX = z.x; st.lastY = z.y;
        put(i++, z, st, now);
      }
      for (let k = dying.length - 1; k >= 0; k--) {
        const d = dying[k], u = (now - d.t0) / 900;
        if (u >= 1 || i >= MAX) { dying.splice(k, 1); continue; }
        put(i++, d.z, d.st, now, Math.min(1, u * 1.6));
      }
      for (const id of state.keys()) if (!live.has(id) && !dying.some((d) => d.z.id === id)) state.delete(id);
      for (const [m, per] of [[legs, 2], [arms, 2], [torso, 1], [head, 1], [eyes, 2]]) {
        m.count = i * per;
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    },
    clear() { state.clear(); dying.length = 0; for (const m of [legs, arms, torso, head, eyes]) m.count = 0; },
  };
}
