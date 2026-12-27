/* Street life around you in Adventure: people walking on the town footpaths and along the
   roadside, and autos, buses, bikes, scooties and jeeps driving the highway by themselves
   (on the left, like in Kerala). Local to each player's screen; they slow down and stop for
   anyone in front of them and honk. */
import * as THREE from "three";
import { buildPerson, animatePerson, STREET_LOOKS } from "./person3d.js";
import { buildVehicle } from "./vehicles3d.js";

const TOWEL = ["#d6362b", "#2f7fd0", "#3fae4a", "#f2c12e", "#9b59b6", "#e67e22", "#1abc9c", "#ffffff"];
const VEH = [["auto", 0.34, 300], ["auto", 0.2, 300], ["bus", 0.14, 250], ["bike", 0.14, 380], ["scooty", 0.1, 320], ["jeep", 0.08, 340]];
const VCOL = ["#d6362b", "#2f7fd0", "#3fae4a", "#f2c12e", "#222222", "#e67e22"];

export function createStreetLife(scene, opts) {
  const { isTouch, getMap, groundY, sfx } = opts;
  const root = new THREE.Group(); scene.add(root);
  const NPED = isTouch ? 12 : 26, NVEH = isTouch ? 6 : 11, PED_SEE = isTouch ? 850 : 1600, CAR_SEE = isTouch ? 1700 : 3000;
  let rnd = 12345; const rr = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);
  let mapId = null, nh = null, cum = null, fronts = [];
  const peds = [], cars = [];

  function prepare(map) {
    mapId = map.id;
    for (const p of peds) root.remove(p.mesh);
    for (const c of cars) root.remove(c.mesh);
    peds.length = 0; cars.length = 0;
    nh = map.paths && map.paths[0] ? map.paths[0].pts : null;
    cum = null;
    if (nh) { cum = [0]; for (let i = 1; i < nh.length; i++) cum.push(cum[i - 1] + Math.hypot(nh[i][0] - nh[i - 1][0], nh[i][1] - nh[i - 1][1])); }
    // footpath lines in front of each shop: [x, y0, y1]
    fronts = (map.rects || []).filter((r) => r.kind === "bldg").map((r) => [r.face > 0 ? r.x + r.w + 18 : r.x - 18, r.y - 8, r.y + r.h + 8]);
  }

  // ---- the highway as a curve: point, heading and left side at distance s ----
  const at = (s, out) => {
    let lo = 0, hi = cum.length - 1;
    s = Math.max(0, Math.min(cum[hi], s));
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
    const a = nh[lo], b = nh[hi], L = cum[hi] - cum[lo] || 1, t = (s - cum[lo]) / L;
    out.x = a[0] + (b[0] - a[0]) * t; out.z = a[1] + (b[1] - a[1]) * t;
    out.tx = (b[0] - a[0]) / L; out.tz = (b[1] - a[1]) / L;
    return out;
  };
  let lastIdx = 0;
  const project = (x, z) => {
    // nearest highway point, searching around the last answer (the player moves smoothly)
    let best = lastIdx, bd = Infinity;
    const from = Math.max(0, lastIdx - 60), to = Math.min(nh.length - 1, lastIdx + 60);
    const scan = (i0, i1) => { for (let i = i0; i <= i1; i++) { const d = (nh[i][0] - x) ** 2 + (nh[i][1] - z) ** 2; if (d < bd) { bd = d; best = i; } } };
    scan(from, to);
    if (bd > 1500 * 1500) scan(0, nh.length - 1);
    lastIdx = best;
    return { s: cum[best], d: Math.sqrt(bd) };
  };

  // ---------------- people ----------------
  function newPed() {
    const look = STREET_LOOKS[Math.floor(rr() * STREET_LOOKS.length)];
    const towel = TOWEL[Math.floor(rr() * TOWEL.length)];
    const mesh = buildPerson(look, towel, "");
    mesh.scale.setScalar(0.94 + rr() * 0.1);
    root.add(mesh);
    return { mesh, phase: rr() * 6, x: 0, z: 0, dir: 1, axis: "y", speed: 55 + rr() * 30, idle: 0, live: false, until: 0 };
  }
  function placePed(p, me) {
    // a shop footpath near you, or the roadside
    const near = fronts.filter((f) => Math.abs(f[0] - me.x) < 1500 && Math.abs((f[1] + f[2]) / 2 - me.y) < 1500 && Math.hypot(f[0] - me.x, (f[1] + f[2]) / 2 - me.y) > 350);
    if (near.length && rr() < 0.8) {
      const f = near[Math.floor(rr() * near.length)];
      p.x = f[0] + (rr() - 0.5) * 8; p.z = f[1] + rr() * (f[2] - f[1]); p.lane = f[0];
    } else if (nh) {
      const { s } = project(me.x, me.y), q = at(s + (rr() < 0.5 ? -1 : 1) * (500 + rr() * 900), {});
      const side = rr() < 0.5 ? -1 : 1;
      p.x = q.x + q.tz * side * -58; p.z = q.z + q.tx * side * 58; p.lane = p.x;
    } else return false;
    p.dir = rr() < 0.5 ? -1 : 1; p.live = true; p.idle = 0; p.until = 0;
    p.mesh.visible = true;
    return true;
  }

  // ---------------- traffic ----------------
  function newCar() {
    let k = rr(), pick = VEH[0];
    for (const v of VEH) { if (k < v[1]) { pick = v; break; } k -= v[1]; }
    const mesh = buildVehicle(pick[0], VCOL[Math.floor(rr() * VCOL.length)]);
    root.add(mesh);
    return { mesh, kind: pick[0], max: pick[2] * (0.85 + rr() * 0.3), v: 0, s: 0, dir: 1, live: false, honkAt: 0 };
  }
  function placeCar(c, meS, others) {
    for (let tries = 0; tries < 6; tries++) {
      const dir = rr() < 0.5 ? -1 : 1, ahead = rr() < 0.5 ? -1 : 1;
      const s = meS + ahead * (1400 + rr() * 1300);
      if (s < 50 || s > cum[cum.length - 1] - 50) continue;
      if (others.some((o) => o !== c && o.live && o.dir === dir && Math.abs(o.s - s) < 260)) continue;
      c.s = s; c.dir = dir; c.v = c.max * 0.8; c.live = true; c.mesh.visible = true;
      return true;
    }
    return false;
  }

  const P = {}, tmpBlock = [];
  function update(dt, me, people, active) {
    const map = getMap();
    root.visible = !!active && !!map.adventure;
    if (!root.visible) return;
    if (map.id !== mapId) prepare(map);
    if (!nh) return;
    const { s: meS, d: meD } = project(me.x, me.y);
    const nearRoad = meD < 2200;
    // ---- people ----
    while (peds.length < NPED) peds.push(newPed());
    for (const p of peds) {
      if (!p.live || Math.hypot(p.x - me.x, p.z - me.y) > 1900) { if (!placePed(p, me)) { p.mesh.visible = false; continue; } }
      let moving = true;
      if (p.idle > 0) { p.idle -= dt; moving = false; }
      else if (rr() < dt * 0.05) p.idle = 1.5 + rr() * 3;
      // step aside for anyone right in front
      const nx = p.x, nz = p.z + p.dir * p.speed * dt;
      const blocked = people.some((q) => Math.abs(q.x - nx) < 26 && (q.y - p.z) * p.dir > 0 && (q.y - p.z) * p.dir < 60);
      if (blocked) { p.x += (p.x > p.lane ? 1 : -1) * 30 * dt + 18 * dt; moving = true; }
      else p.x += (p.lane - p.x) * Math.min(1, dt * 0.6);
      if (moving) { p.z += p.dir * p.speed * dt * (blocked ? 0.4 : 1); p.phase += p.speed * dt * 0.085; }
      if (rr() < dt * 0.02) p.dir *= -1;
      p.mesh.visible = Math.hypot(p.x - me.x, p.z - me.y) < PED_SEE;
      if (!p.mesh.visible) continue;
      p.mesh.position.set(p.x, groundY(p.x, p.z), p.z);
      p.mesh.rotation.y = p.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      animatePerson(p.mesh, p.phase, moving, false, dt);
    }
    // ---- traffic ----
    while (cars.length < NVEH) cars.push(newCar());
    tmpBlock.length = 0;
    for (const q of people) tmpBlock.push(q);
    for (const p of peds) if (p.live) tmpBlock.push({ x: p.x, y: p.z });
    for (const c of cars) {
      if (!nearRoad) { c.mesh.visible = false; c.live = false; continue; }
      if (!c.live || Math.abs(c.s - meS) > 3200) { if (!placeCar(c, meS, cars)) { c.mesh.visible = false; continue; } }
      at(c.s, P);
      const hx = P.tx * c.dir, hz = P.tz * c.dir, lx = hz, lz = -hx;   // heading and its left side
      const lane = c.kind === "bus" ? 22 : 19;
      const x = P.x + lx * lane, z = P.z + lz * lane;
      // anything in our lane ahead? (people, players, the car in front)
      let gap = Infinity;
      for (const q of tmpBlock) {
        const dx = q.x - x, dz = q.y - z, fwd = dx * hx + dz * hz, side = Math.abs(dx * lx + dz * lz);
        if (fwd > 0 && fwd < 260 && side < 34) gap = Math.min(gap, fwd);
      }
      for (const o of cars) if (o !== c && o.live && o.dir === c.dir) { const f = (o.s - c.s) * c.dir; if (f > 0 && f < 300) gap = Math.min(gap, f - (o.kind === "bus" ? 70 : 40)); }
      const want = gap < 70 ? 0 : gap < 220 ? c.max * (gap - 70) / 150 : c.max;
      c.v += Math.max(-520 * dt, Math.min(260 * dt, want - c.v));
      if (gap < 160 && gap < Infinity && performance.now() > c.honkAt && Math.hypot(x - me.x, z - me.y) < 700) { c.honkAt = performance.now() + 2500 + rr() * 2000; sfx && sfx("horn", x, z); }
      c.s += c.v * dt * c.dir;
      c.mesh.visible = Math.hypot(x - me.x, z - me.y) < CAR_SEE;
      c.mesh.position.set(x, groundY(x, z), z);
      c.mesh.rotation.y = -Math.atan2(hz, hx);
      for (const w of c.mesh.userData.wheels || []) w.rotation.z -= c.v * dt / 10;
    }
  }
  return { update, root };
}
