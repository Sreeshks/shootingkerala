/* Birds on the ground and ducks on the water, around you in Adventure. Crows and mynas hop and
   peck by the roadside and fly off when you come close; white ducks paddle about in the lakes,
   ponds and paddy water. Local to your screen and cheap: a small pool that follows you. */
import * as THREE from "three";
import { stillBeast } from "./beast3d.js";


// a feathered wing, root at the body, spread along z
const wingGeo = (() => { let g = null; return () => { if (g) return g; const N = 9, P = [], I = [], lead = (u) => 3.2 + 1.6 * Math.sin(u * 2.4) - u * u * 5, trail = (u) => -5.2 - 1.2 * Math.sin(u * 3.1) + (u > 0.75 ? (u - 0.75) * 12 : 0); for (let i = 0; i <= N; i++) { const u = i / N, notch = i % 2 && u > 0.35 ? 0.9 : 0; P.push(lead(u), 0.5 * Math.sin(u * 3), u * 23, trail(u) + notch, 0, u * 22); } for (let i = 0; i < N; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); g.userData.shared = true; return g; }; })();
const wingMat = new Map(); const wm = (c) => { if (!wingMat.has(c)) { const m = new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }); m.userData.shared = true; wingMat.set(c, m); } return wingMat.get(c); };
const SIZE = { crow: 0.85, egret: 0.72, myna: 0.6 };
export function bird(kind) {
  const g = new THREE.Group(), egret = kind === "egret", body = stillBeast(egret ? "egret" : "crow", SIZE[kind] || 1.2); g.add(body);
  const k = SIZE[kind] || 1.2, y = (egret ? 21 : 9.5) * k, wings = [-1, 1].map((sd) => { const w = new THREE.Mesh(wingGeo(), wm(egret ? "#eeeeea" : "#17181b")); w.scale.set(k * (egret ? 1.35 : 0.85), k, sd * k * (egret ? 1.5 : 0.85)); w.position.set(1, y, sd * 1.6 * k); w.visible = false; w.userData.keep = true; g.add(w); return w; });
  g.userData = { body, wings, k: 1, keep: true }; return g;
}
function duck() { return stillBeast("duck", 0.62); }

export function createBirds(scene, opts) {
  const { isTouch, getMap, groundY } = opts;
  const root = new THREE.Group(); scene.add(root);
  const N = isTouch ? 8 : 16, ND = isTouch ? 6 : 12;
  const flock = [], ducks = [];
  let rnd = 777; const rr = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < N; i++) { const m = bird(i % 4 === 0 ? "egret" : i % 4 === 1 ? "myna" : "crow"); root.add(m); flock.push({ m, x: 0, z: 0, y: 0, a: 0, st: "off", t: 0, vx: 0, vz: 0, vy: 0, ph: rr() * 6 }); }
  for (let i = 0; i < ND; i++) { const m = duck(); root.add(m); ducks.push({ m, x: 0, z: 0, a: rr() * 6, live: false, cx: 0, cz: 0, r: 0, sp: 0.2 + rr() * 0.2 }); }
  let pondsAt = null, ponds = [];
  const okGround = (map, x, z) => { if (map.onRoad && map.onRoad(x, z)) return false; const zn = window.SK.zoneAt(map, x, z); return !zn || zn.type === "land" || zn.type === "paddy" || zn.type === "tea"; };
  function place(b, me, map) {
    for (let k = 0; k < 6; k++) {
      const a = rr() * Math.PI * 2, d = 300 + rr() * 900, x = me.x + Math.cos(a) * d, z = me.y + Math.sin(a) * d;
      if (window.SK.inWater(map, x, z) || !okGround(map, x, z)) continue;
      // a few together
      const lead = flock.find((o) => o !== b && o.st === "ground" && Math.hypot(o.x - me.x, o.z - me.y) < 1300 && rr() < 0.6);
      b.x = lead ? lead.x + (rr() - 0.5) * 60 : x; b.z = lead ? lead.z + (rr() - 0.5) * 60 : z;
      b.y = 0; b.a = rr() * Math.PI * 2; b.st = "ground"; b.t = rr() * 2; b.m.visible = true; return;
    }
    b.st = "off"; b.m.visible = false;
  }
  function update(dt, me, active, people) {
    const map = getMap();
    root.visible = !!active && !!map.adventure;
    if (!root.visible) return;
    const SK = window.SK;
    for (const b of flock) {
      if (b.st === "off" || Math.hypot(b.x - me.x, b.z - me.y) > 1600) { place(b, me, map); if (b.st === "off") continue; }
      b.t -= dt; b.ph += dt;
      const gy = groundY(b.x, b.z);
      if (b.st === "ground") {
        // peck, hop, look about
        const near = Math.hypot(b.x - me.x, b.z - me.y) < 170 || (people || []).some((p) => Math.hypot(b.x - p.x, b.z - p.y) < 120);
        if (near) { b.st = "fly"; b.t = 4; const a = Math.atan2(b.z - me.y, b.x - me.x) + (rr() - 0.5); b.vx = Math.cos(a) * 260; b.vz = Math.sin(a) * 260; b.vy = 180; b.a = a; }
        else {
          if (b.t <= 0) { b.t = 0.4 + rr() * 1.6; if (rr() < 0.5) { b.a += (rr() - 0.5) * 2; b.hop = 0.25; } }
          if (b.hop > 0) { b.hop -= dt; b.x += Math.cos(b.a) * 40 * dt; b.z += Math.sin(b.a) * 40 * dt; b.y = Math.sin((0.25 - b.hop) / 0.25 * Math.PI) * 4; } else b.y = 0;
          b.m.userData.body.rotation.z = -Math.max(0, Math.sin(b.ph * 5)) * Math.max(0, Math.sin(b.ph * 0.9)) * 0.55;      // pecking
          for (const w of b.m.userData.wings) w.visible = false;
        }
      } else {
        b.vy -= 20 * dt; b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt;
        b.m.userData.wings.forEach((w, k) => { w.visible = true; w.rotation.x = Math.sin(b.ph * 22) * 0.95 * (k ? -1 : 1); }); b.m.userData.body.rotation.z = 0.12;
        if (b.t <= 0 || b.y > 900) { b.st = "off"; b.m.visible = false; continue; }
      }
      b.m.position.set(b.x, gy + b.y, b.z);
      b.m.rotation.y = -b.a;
    }
    // ducks: find water near you now and then
    if (!pondsAt || Math.hypot(pondsAt.x - me.x, pondsAt.y - me.y) > 1500) {
      pondsAt = { x: me.x, y: me.y };
      ponds = (map.zones || []).filter((z) => z.type === "water" && z.shape !== "poly" && z.shape !== "river").map((z) => z.shape === "ellipse" ? { x: z.cx, y: z.cy, r: Math.min(z.rx, z.ry) * 0.6 } : { x: z.x + z.w / 2, y: z.y + z.h / 2, r: Math.min(z.w, z.h) * 0.35 })
        .concat((map.zones || []).filter((z) => z.type === "paddy").map((z) => ({ x: z.x + z.w / 2, y: z.y + z.h / 2, r: Math.min(z.w, z.h) * 0.3 })))
        .map((p) => { if (p.r > 900) { const a = Math.atan2(me.y - p.y, me.x - p.x), d = Math.min(Math.hypot(me.x - p.x, me.y - p.y), p.r * 1.4); return { x: p.x + Math.cos(a) * Math.max(0, d - 300), y: p.y + Math.sin(a) * Math.max(0, d - 300), r: 220 }; } return p; })
        .filter((p) => Math.hypot(p.x - me.x, p.y - me.y) < 2600);
      ducks.forEach((d, i) => { const p = ponds[i % Math.max(1, ponds.length)]; d.live = !!p; d.m.visible = !!p; if (p) { d.cx = p.x + (rr() - 0.5) * 60; d.cz = p.y + (rr() - 0.5) * 60; d.r = Math.max(30, Math.min(p.r, 160)) * (0.4 + rr() * 0.6); } });
    }
    for (const d of ducks) {
      if (!d.live) continue;
      d.a += d.sp * dt;
      const x = d.cx + Math.cos(d.a) * d.r, z = d.cz + Math.sin(d.a) * d.r;
      const water = SK.inWater(map, x, z);
      d.m.position.set(x, water ? 2 + Math.sin(d.a * 9) * 0.6 : groundY(x, z), z);
      d.m.rotation.y = -(d.a + Math.PI / 2);
      d.m.visible = Math.hypot(x - me.x, z - me.y) < 2200;
    }
  }
  return { update, root };
}
