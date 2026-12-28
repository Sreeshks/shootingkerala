/* What you see at the Thrissur Pooram: the umbrellas on the elephants (changing in the kudamattam),
   chenda and elathalam players, the crowd, dancers, the lit pandal and the fireworks.
   Umbrellas are always there; the rest is made when the festival starts and you are near. */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { crowd } from "./crowd3d.js";
import { loadModel, Human } from "./human3d.js";
import { buildPerson, animatePerson } from "./person3d.js";

const SK = window.SK, P = SK.PEOPLE, TAU = Math.PI * 2;
const gold = new THREE.MeshStandardMaterial({ color: "#e0a92c", metalness: 0.85, roughness: 0.3, envMapIntensity: 1.6, side: THREE.DoubleSide }); gold.userData.shared = true;
const lam = (c) => { const m = new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }); m.userData.shared = true; return m; };
const canvas = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
export const pulse = { i: -1, since: 9, gap: 0.8 };      // the beat everybody drums to

// ---- a chenda player: the drum hangs from the shoulder, two sticks fall in turn ----
let drumG = null, drumM = null;
function chenda() {
  if (!drumG) {
    drumG = new THREE.CylinderGeometry(0.15, 0.15, 0.6, 20, 1); drumM = [new THREE.MeshLambertMaterial({ map: canvas(256, 64, (g) => { g.fillStyle = "#6a3314"; g.fillRect(0, 0, 256, 64); g.strokeStyle = "#f3ead0"; g.lineWidth = 2.5; for (let x = -8; x < 264; x += 16) { g.beginPath(); g.moveTo(x, 6); g.lineTo(x + 8, 58); g.lineTo(x + 16, 6); g.stroke(); } g.fillStyle = "#c99a3a"; g.fillRect(0, 0, 256, 6); g.fillRect(0, 58, 256, 6); }) }), lam("#efe4c8"), lam("#e2d3ae")]; drumM.forEach((m) => (m.userData.shared = true));
  }
  const g = new THREE.Group(), d = new THREE.Mesh(drumG, drumM); d.position.set(0.31, 0.86, 0.02); d.rotation.set(0.05, 0, -0.08); g.add(d); const belt = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.016, 5, 20, Math.PI * 1.1), lam("#c21f1a")); belt.position.set(0.1, 1.2, 0); belt.rotation.set(0, 0.2, 0.9); g.add(belt);
  g.traverse((o) => { o.userData.keep = true; }); return g;
}
const stickG = new THREE.CylinderGeometry(0.009, 0.013, 0.34, 6);
export function drummer(H, on, lag = 0) {
  if (!H) return; if (!on) { if (H.drum) { H.root.remove(H.drum); for (const s of H.sticks) s.parent && s.parent.remove(s); H.drum = null; H.extra = null; } return; } if (H.drum) return;
  H.drum = chenda(); H.root.add(H.drum); H.sticks = [9, 17].map((b) => { const s = new THREE.Mesh(stickG, gold); s.position.set(0.12, 0, 0); s.rotation.z = Math.PI / 2; s.userData.keep = true; H.bones[b].add(s); return s; });
  H.extra = (h) => {
    const u = Math.min(1, Math.max(0, (pulse.since - lag) / Math.max(0.2, pulse.gap))), hit = (x) => Math.pow(Math.abs(Math.cos(x * Math.PI)), 0.8), r = hit(u), l = hit((u + 0.5) % 1); h.twist(0, -0.07 - 0.05 * r); h.fk(21);
    h.reach("R", 0.33, 1.62 - 0.4 * r, 0.16, [0.8, 0.55 - 1.3 * r, -0.25]); h.reach("L", 0.33, 1.5 - 0.29 * l, -0.14, [0.8, 0.45 - 1.1 * l, 0.25]);
  };
}
// ---- dancers keep the same beat ----
function dance(kind, ph) {
  return (h) => {
    const t = (pulse.i + Math.min(1, pulse.since / Math.max(0.2, pulse.gap))) * Math.PI + ph, s = Math.sin(t), c = Math.sin(t * 0.5);
    if (kind === "kathakali") { h.leg("L", 0.55, 0.95); h.leg("R", 0.55, 0.95); h.root.position.y = -5 + Math.abs(s) * 1.5; h.twist(c * 0.35, -0.05); h.fk(21); h.reach("R", 0.42, 1.32 + 0.22 * s, 0.34 + 0.12 * c, [0.5, 0.8, 0]); h.reach("L", 0.42, 1.3 - 0.2 * s, -0.36 + 0.1 * c, [0.5, 0.8, 0]); }
    else if (kind === "theyyam") { h.root.position.y = Math.abs(s) * 2; h.twist(c * 0.5, -0.12 * Math.abs(s)); h.fk(21); h.reach("R", 0.36, 1.25 + 0.4 * Math.max(0, s), 0.42, [0.4, 0.9, 0.2]); h.reach("L", 0.36, 1.25 + 0.4 * Math.max(0, -s), -0.42, [0.4, 0.9, -0.2]); }
    else { h.leg("L", 0.3 + 0.75 * Math.max(0, s), 0.5 + 0.8 * Math.max(0, s)); h.leg("R", 0.3 + 0.75 * Math.max(0, -s), 0.5 + 0.8 * Math.max(0, -s)); h.root.position.y = -3 + Math.abs(s) * 4; h.twist(c * 0.3, -0.18 + 0.2 * Math.abs(s)); h.fk(21); h.reach("R", 0.38, 1.3 + 0.25 * s, 0.4, [0.9, -0.3, 0]); h.reach("L", 0.38, 1.3 - 0.25 * s, -0.4, [0.9, -0.3, 0]); }
  };
}

export function createPooram(scene, o) {
  const { isTouch, boom, drum, onFlash } = o; let map = null, T = null, root = null, base = 0, set = null, shown = null, making = false;
  // ---------------- umbrellas: one draw for all the cloth, one for all the gold ----------------
  const COL = SK.POORAM.KUDA_COLS.map((c) => new THREE.Color(c)), dummy = new THREE.Object3D(), col = new THREE.Color(); let cloth, trim, K = [], els = [];
  function makeKudas() {
    const R = 33, dome = new THREE.LatheGeometry([[0.4, 13], [8, 12], [18, 9], [27, 4.5], [R, 0]].map(([r, y]) => new THREE.Vector2(r, y)), 26), fr = new THREE.CylinderGeometry(R, R * 0.985, 9, 26, 1, true); fr.translate(0, -4.5, 0); { const u = dome.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, 0.3 + u.getY(i) * 0.7); const v = fr.attributes.uv; for (let i = 0; i < v.count; i++) v.setY(i, v.getY(i) * 0.26); }
    const tx = canvas(512, 256, (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 512, 256); g.fillStyle = "#e6e6e6"; for (let x = 0; x < 512; x += 32) g.fillRect(x, 0, 3, 188); for (const y of [22, 92, 150]) { g.fillStyle = "#fff"; g.fillRect(0, y, 512, 9); g.fillStyle = "#bdbdbd"; for (let x = 6; x < 512; x += 16) { g.beginPath(); g.arc(x, y + 4.5, 3.4, 0, 7); g.fill(); } } g.fillStyle = "#c9c9c9"; g.fillRect(0, 190, 512, 5); for (let x = 0; x < 512; x += 16) { g.beginPath(); g.moveTo(x, 236); g.lineTo(x + 8, 206); g.lineTo(x + 16, 236); g.fill(); } });
    cloth = new THREE.InstancedMesh(mergeGeometries([dome.toNonIndexed(), fr.toNonIndexed()]), new THREE.MeshLambertMaterial({ map: tx, side: THREE.DoubleSide, emissive: "#ffffff", emissiveMap: tx, emissiveIntensity: 0 }), 42); cloth.material.emissive.set("#000");
    const bits = [new THREE.CylinderGeometry(1.1, 1.1, 62, 6).translate(0, -24, 0), new THREE.SphereGeometry(3.2, 10, 8).translate(0, 15, 0), new THREE.TorusGeometry(R, 0.7, 5, 26).rotateX(Math.PI / 2), new THREE.TorusGeometry(R * 0.985, 0.6, 5, 26).rotateX(Math.PI / 2).translate(0, -9, 0)]; for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; bits.push(new THREE.ConeGeometry(1.5, 6, 5).rotateX(Math.PI).translate(Math.cos(a) * R * 0.98, -12, Math.sin(a) * R * 0.98)); }
    trim = new THREE.InstancedMesh(mergeGeometries(bits.map((b) => b.toNonIndexed())), gold, 14);
    for (const m of [cloth, trim]) { m.frustumCulled = false; m.castShadow = !isTouch; m.userData.keep = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); root.add(m); }
    K = T.elephants.map((e, i) => ({ x: e.x + Math.cos(e.a) * 22, z: e.y + Math.sin(e.a) * 22, c: i < 7 ? 0 : 1, from: i < 7 ? 0 : 1, t: 9, tiers: 1, show: !(isTouch && Math.abs(i % 7 - 3) > 2) })); K.forEach((_, i) => putKuda(i, 0));
  }
  function putKuda(i, now) {
    const k = K[i], u = Math.min(1, k.t / 0.55), dn = u < 0.45, w = !k.show ? 0 : dn ? 1 - u / 0.45 : Math.min(1, (u - 0.45) / 0.55), open = 0.12 + 0.88 * w, c = COL[dn ? k.from : k.c], bob = Math.sin(now * 1.7 + i) * 0.7 + (1 - w) * -9, y = base + 146 + bob;
    for (let j = 0; j < 3; j++) { const s = j < k.tiers ? [1, 0.68, 0.42][j] * P * 1.02 : 0; dummy.position.set(k.x, y + [0, 17, 30][j] * P * 1.5, k.z); dummy.rotation.set(0, now * 0.25 + i, 0); dummy.scale.set(k.show ? s * open + 1e-4 : 1e-4, k.show ? s * (0.8 + 0.4 * w) + 1e-4 : 1e-4, k.show ? s * open + 1e-4 : 1e-4); dummy.updateMatrix(); cloth.setMatrixAt(i * 3 + j, dummy.matrix); cloth.setColorAt(i * 3 + j, j ? col.copy(c).lerp(COL[2], 0.25 * j) : c); }
    dummy.position.set(k.x, y, k.z); const q = k.show ? P * 1.02 : 1e-4; dummy.scale.set(q * open, q, q * open); dummy.updateMatrix(); trim.setMatrixAt(i, dummy.matrix);
  }
  // ---------------- the festival itself ----------------
  const MEN = { k: "mela", model: "m_mundu", top: "#a5714d", bottom: "#f6f1e2" };
  function build() {
    making = true; set = new THREE.Group(); root.add(set); const S = set, cx = T.cx, cz = T.cy + 930, list = [[], []]; let sd = 77; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    // spectators on both sides, most of them filming or waving
    const N = isTouch ? 38 : 150; for (let i = 0; i < N; i++) { const s = i % 2 ? 1 : -1, x = cx + s * (318 + r() * 150), z = cz - 165 + r() * 330, sd1 = Math.floor(r() * (isTouch ? 9 : 14)), q = (sd1 * 0.31) % 1; if (Math.abs(x - cx + 380) < 34 && Math.abs(z - cz) < 60) continue; list[i % 3 ? 0 : 1].push({ x, y: base, z, a: Math.atan2(cz + (r() - 0.5) * 120 - z, cx - x), pose: q < 0.3 ? "phone" : q < 0.62 ? "wave" : q < 0.8 ? "talk" : "idle", seed: sd1, s: 0.94 + r() * 0.1 }); }
    // elathalam and kombu players stand still in the back row of the melam
    const band = [], back = isTouch ? 6 : 14; for (let i = 0; i < back; i++) { const a = Math.PI * (0.2 + 0.6 * (i + 0.5) / back) + (i % 2 ? Math.PI : 0); band.push({ x: cx + Math.cos(a) * 124, y: base, z: cz + Math.sin(a) * 82, a: Math.atan2(-Math.sin(a), -Math.cos(a)), pose: "talk", seed: i, look: MEN }); }
    S.crowds = list.map((l) => { const m = crowd(l, { cell: isTouch ? 1.7 : 1.4 }); S.add(m); return m; }); S.add(crowd(band, { cell: isTouch ? 0.9 : 0.5 }));
    // chenda players in a ring
    S.men = []; const nd = isTouch ? 4 : 10; loadModel("m_mundu", false).then((m) => { if (set !== S) return; for (let i = 0; i < nd; i++) { const a = (i / nd) * TAU + 0.3, H = new Human(m, { ...MEN, seed: i * 5 + 2, skin: ["#8f6040", "#7d5236", "#9b6b48"][i % 3], top: ["#a5714d", "#925f40", "#b27d57"][i % 3] }), g = new THREE.Group(); g.position.set(cx + Math.cos(a) * 92, base, cz + Math.sin(a) * 58); g.rotation.y = -Math.atan2(-Math.sin(a), -Math.cos(a)); g.scale.setScalar(P); g.add(H.root); S.add(g); drummer(H, true, (i % 3) * 0.02); S.men.push(H); } });
    // tiger dancers, a theyyam, kathakali
    S.dancers = []; for (const [k, x, z] of [["pulikali", -215, -40], ["pulikali", -200, 45], ["theyyam", 205, 0], ["kathakali", 250, -75], ["pulikali", -262, 5], ["kathakali", 250, 75]].slice(0, isTouch ? 3 : 6)) { const g = buildPerson(k, "#c22", "", {}); g.scale.setScalar(P); g.position.set(cx + x, base, cz + z); g.rotation.y = x < 0 ? 0 : Math.PI; g.traverse((q) => { q.userData.keep = true; }); S.add(g); S.dancers.push({ g, k, ph: S.dancers.length * 1.3, a: g.rotation.y }); }
    pandal(S); making = false;
  }
  // the pandal: a tall arch full of little lamps on the road to the south
  function pandal(S) {
    const W = 230, H = 330, t = canvas(512, 768, (g) => { g.clearRect(0, 0, 512, 768); const lay = [[0, 768, 512, 470], [56, 470, 400, 160], [120, 310, 272, 140], [176, 170, 160, 100]]; g.fillStyle = "#2a1140"; for (const [x, b, w, h] of lay) { g.fillRect(x, b - h, w, h); g.beginPath(); g.moveTo(x - 12, b - h); g.lineTo(x + w / 2, b - h - 60); g.lineTo(x + w + 12, b - h); g.fill(); } g.globalCompositeOperation = "destination-out"; g.beginPath(); g.moveTo(128, 768); g.lineTo(128, 520); g.arc(256, 520, 128, Math.PI, 0); g.lineTo(384, 768); g.fill(); g.globalCompositeOperation = "source-atop"; const cs = ["#ffdf5a", "#ff4f6d", "#4be3ff", "#7dff6a", "#ff9a2e", "#ffffff"]; for (let y = 6; y < 768; y += 9) for (let x = 6; x < 512; x += 9) { const v = Math.floor((Math.abs(x - 256) + y * 0.7) / 34); g.fillStyle = cs[v % cs.length]; g.globalAlpha = 0.95; g.beginPath(); g.arc(x, y, 2.5, 0, 7); g.fill(); } g.globalAlpha = 1; g.strokeStyle = "#fff3b0"; g.lineWidth = 9; g.beginPath(); g.moveTo(133, 768); g.lineTo(133, 520); g.arc(256, 520, 123, Math.PI, 0); g.lineTo(379, 768); g.stroke(); });
    const m = new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, color: "#999" }), a = new THREE.Mesh(new THREE.PlaneGeometry(W, H), m), b = a.clone(); a.position.set(T.cx, base + H / 2, T.cy + 1290); b.position.set(T.cx, base + H / 2, T.cy + 1306); S.add(a, b); S.lights = m;
  }
  function clear() { if (!set) return; root.remove(set); const S = set; set = null; for (const m of S.crowds || []) m.geometry.dispose(); for (const H of S.men || []) H.dispose(); if (S.lights) { S.lights.map.dispose(); S.lights.dispose(); } }

  // ---------------- fireworks: one small shader, a handful of shells ----------------
  const NP = isTouch ? 180 : 390, shells = [], CP = ["#ffd45a", "#ff4a5e", "#59e07a", "#58b4ff", "#ff8adf", "#ffffff", "#ff9b3d"].map((c) => new THREE.Color(c)); let fg = null;
  function shell() {
    if (!fg) { fg = new THREE.BufferGeometry(); const d = new Float32Array(NP * 3), q = new Float32Array(NP * 2); for (let i = 0; i < NP; i++) { const y = 1 - 2 * (i + 0.5) / NP, r = Math.sqrt(1 - y * y), a = i * 2.39996; d.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3); q[i * 2] = Math.random(); q[i * 2 + 1] = Math.random(); }
      for (let i = 0; i + 2 < NP; i += 3) for (let j = 1; j < 3; j++) { for (let n = 0; n < 3; n++) d[(i + j) * 3 + n] = d[i * 3 + n]; q[(i + j) * 2] = q[i * 2]; q[(i + j) * 2 + 1] = q[i * 2 + 1]; }      // three sparks on one line make a streak
      const lg = new Float32Array(NP); for (let i = 0; i < NP; i++) lg[i] = i % 3; fg.setAttribute("aL", new THREE.BufferAttribute(lg, 1)); fg.setAttribute("position", new THREE.BufferAttribute(d, 3)); fg.setAttribute("aR", new THREE.BufferAttribute(q, 2)); }
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, k: { value: 0 }, h: { value: 900 }, c: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, px: { value: 1 } },
      vertexShader: `attribute vec2 aR; attribute float aL; uniform float t, k, h, px; varying float vA; varying float vM;
        void main() { vec3 p; float a, s = 1.0; vM = 0.0;
          if (t < 0.0) { float u = clamp(1.0 + t / 1.1 - aR.x * 0.09, 0.0, 1.0); p = vec3(sin(aR.y * 40.0) * 3.0, h * (1.0 - (1.0 - u) * (1.0 - u)) - h, cos(aR.y * 30.0) * 3.0); a = (aR.y < 0.25 && u > 0.0) ? 1.0 - aR.x : 0.0; s = 0.8; }
          else { vec3 d = position; float life = k > 0.5 && k < 1.5 ? 3.0 : 2.1, R = k > 0.5 && k < 1.5 ? 230.0 : 300.0;
            if (k > 1.5 && k < 2.5) { if (aR.x < 0.55) { d = normalize(vec3(d.x, d.x * 0.35 + d.y * 0.02, d.z)); R = 340.0; vM = 1.0; } else R = 130.0; }
            if (k > 2.5) { vM = step(0.5, aR.x); R *= vM > 0.5 ? 0.6 : 1.0; }
            R *= 0.86 + 0.14 * aR.y; float q = max(0.0, t - aL * 0.07); p = d * R * (1.0 - exp(-2.6 * q)); p.y -= (k > 0.5 && k < 1.5 ? 46.0 : 34.0) * q * q; a = 1.0 - smoothstep(0.55, 1.0, t / life); if (t > life * 0.5) a *= 0.55 + 0.45 * sin(t * 34.0 + aR.x * 60.0); s = (1.0 + 1.6 * exp(-t * 6.0)) * (1.0 - aL * 0.25); a *= 1.0 - aL * 0.28; }
          vA = a; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = a <= 0.0 ? 0.0 : clamp(px * s * 7000.0 / -mv.z, 1.8, 18.0 * px); }`,
      fragmentShader: `uniform vec3 c, c2; varying float vA, vM; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; float g = pow(1.0 - d, 1.6); vec3 q = mix(c, c2, vM); gl_FragColor = vec4(mix(q, vec3(1.0), g * g * g * 0.5) * 1.35, g * vA);
#include <colorspace_fragment>
}` });
    const p = new THREE.Points(fg, m); p.frustumCulled = false; p.visible = false; p.renderOrder = 6; p.userData.keep = true; scene.add(p); return { p, m, on: false };
  }
  function fire(x, z, h, c, k, late, small) {
    let s = shells.find((q) => !q.on); if (!s) { if (shells.length >= (isTouch ? 9 : 16)) return; s = shell(); shells.push(s); } s.on = true; s.t = -1.1 + late; s.burst = false; s.x = x; s.z = z; s.h = h; s.life = k === 1 ? 3 : 2.1; const u = s.m.uniforms; u.k.value = k; u.h.value = h; u.c.value.copy(CP[c % 7]); u.c2.value.copy(CP[(c + 3) % 7]); u.px.value = (o.ratio ? o.ratio() : 1) * (small ? 0.8 : 1); s.p.position.set(x, base + h, z); s.p.scale.setScalar(small ? 0.7 : 1);
  }
  let show = null, flash = 0; const booms = [];
  // one light press of the button at the firing post
  const launch = (seed) => { const r = (n) => ((seed * (n * 7919 + 13)) % 9973) / 9973; fire(T.cx - 380 + (r(1) - 0.5) * 60, T.cy + 990, 520 + r(2) * 380, Math.floor(r(3) * 7), Math.floor(r(4) * 4), 0); };

  // ---------------- every frame ----------------
  let last = 0, beats = null, beatFor = 0, bi = 0;
  function tick(dt, me, pm, now, nowP) {
    if (!T) return; const d = Math.hypot(me.x - T.cx, me.y - T.cy - 930), near = d < 3600; root.visible = near; const ph = pm && pm.p;
    if (pm && near && !set && !making) build(); if ((!pm || d > 4600) && set) clear();
    // the beat
    if (pm && beatFor !== pm.sd) { beatFor = pm.sd; beats = ph === "melam" ? SK.melamBeats(pm.t[1] - pm.t[0]) : null; bi = 0; const e = now - pm.t[0]; if (beats) while (bi < beats.length && beats[bi] < e - 80) bi++; show = ph === "vedi" ? { L: SK.vediShow(pm.sd, pm.t[1] - pm.t[0]), i: 0 } : null; if (show) while (show.i < show.L.length && show.L[show.i].t < e - 300) show.i++; }
    pulse.since += dt; const play = ph && ph !== "gather" && ph !== "dusk";
    if (beats && pm) { const e = now - pm.t[0]; if (bi < beats.length && beats[bi] <= e) { pulse.i++; pulse.since = Math.min(0.05, (e - beats[bi]) / 1000); pulse.gap = ((beats[bi + 1] || beats[bi] + 430) - beats[bi]) / 1000; bi++; if (near) drum(d, 1, pulse.i); pulse.half = false; } else if (!pulse.half && pulse.since > pulse.gap * 0.5) { pulse.half = true; if (near) drum(d, 0.4, pulse.i); } }
    else if (play && pulse.since > 0.62) { pulse.i++; pulse.since = 0; pulse.gap = 0.62; if (near && d < 1500 && ph === "kuda") drum(d, 0.5, pulse.i); }
    if (near) {
      const t = nowP / 1000; if (pm && pm.k) for (let i = 0; i < 14; i++) { const c = +pm.k[i]; if (c !== K[i].c && K[i].t > 0.05) { K[i].from = K[i].t < 0.3 ? K[i].from : K[i].c; K[i].c = c; K[i].t = 0; } K[i].tiers = ph === "kuda" && pm.c && pm.c[1].length > 1 ? pm.c[1].length : ph === "kuda" ? K[i].tiers : 1; } else for (let i = 0; i < 14; i++) if (K[i].c !== (i < 7 ? 0 : 1)) { K[i].from = K[i].c; K[i].c = i < 7 ? 0 : 1; K[i].t = 0; K[i].tiers = 1; }
      const busy = d < 2400; if (busy || nowP - last > 400) { last = nowP; for (let i = 0; i < 14; i++) { K[i].t += dt; putKuda(i, t); } cloth.instanceMatrix.needsUpdate = trim.instanceMatrix.needsUpdate = true; if (cloth.instanceColor) cloth.instanceColor.needsUpdate = true; }
      if (set) {
        const heat = 0.35 + 0.65 * Math.min(1, (pm ? pm.h : 0) / 7), hop = play ? heat * 7 : 0; set.crowds.forEach((m, i) => { m.position.y = hop * Math.abs(Math.sin((pulse.i + pulse.since / Math.max(0.2, pulse.gap) + i * 0.5) * Math.PI)); });
        set.crowds.forEach((m) => { m.receiveShadow = false; }); const see = d < (isTouch ? 1100 : 1900);
        for (const H of set.men) { H.root.parent.visible = see; if (see) H.update(dt, 0, {}); }
        for (const q of set.dancers) { q.g.visible = see; const H = q.g.userData.human; if (!see || !H) continue; if (!H.extra) H.extra = dance(q.k, q.ph); q.g.rotation.y = q.a + Math.sin(t * 0.5 + q.ph) * 1.3; animatePerson(q.g, 0, false, false, dt); }
        if (set.lights) set.lights.color.setHSL(0.12, 0.15, (o.night() ? 0.92 : 0.5) + Math.sin(t * 5) * 0.06);
      }
    }
    // fireworks: seen from far away
    if (show && pm) { const e = now - pm.t[0]; while (show.i < show.L.length && show.L[show.i].t <= e) { const f = show.L[show.i++]; if (d < 5200) fire(T.cx + f.x, T.cy + 1420 + f.z, f.h, f.c, f.k, Math.min(1, (e - f.t) / 1000)); } }
    flash = Math.max(0, flash - dt * 3.2);
    for (const s of shells) { if (!s.on) continue; s.t += dt; s.p.visible = true; s.m.uniforms.t.value = s.t; if (!s.burst && s.t >= 0) { s.burst = true; const q = Math.hypot(me.x - s.x, me.y - s.z, s.h); flash = Math.max(flash, 0.9 * Math.max(0, 1 - q / 4200)); booms.push([nowP + q / 11, q]); } if (s.t > s.life) { s.on = false; s.p.visible = false; } }
    while (booms.length && booms[0][0] <= nowP) boom(booms.shift()[1]); onFlash(flash + (near && set && o.night() ? 0.32 * Math.max(0, 1 - d / 1500) : 0));
  }
  return {
    pulse, launch, tick,
    setMap(m) { clear(); if (root) scene.remove(root); root = null; for (const s of shells) { s.on = false; s.p.visible = false; } show = beats = null; beatFor = 0; map = m; T = m && m.thrissur; if (!T) return; base = SK.heightAt(map, T.cx, T.cy + 930); root = new THREE.Group(); scene.add(root); makeKudas(); },
    get beats() { return beats; }, get root() { return root; }, get near() { return !!(root && root.visible); },
  };
}
