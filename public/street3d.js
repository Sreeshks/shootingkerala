/* Street life around you in Adventure: people walking on the shop footpaths and along the
   roadside, and autos, buses, bikes, scooties and jeeps driving the highway by themselves
   (on the left, like in Kerala). Local to each player's screen.
   They have bodies: walk into someone and you shove them (nobody passes through you), drive
   into them and they go flying and get up angry, bump a car and its driver shouts at you.
   Shoot one and they fall; everyone around runs away screaming. */
import * as THREE from "three";
import { buildPerson, animatePerson, STREET_LOOKS } from "./person3d.js";
import { buildVehicle, TOWN_SIZE } from "./vehicles3d.js";
const PSZ = window.SK.PEOPLE;

const TOWEL = ["#d6362b", "#2f7fd0", "#3fae4a", "#f2c12e", "#9b59b6", "#e67e22", "#1abc9c", "#ffffff"];
const VEH = [["auto", 0.3, 300], ["car", 0.22, 360], ["bus", 0.14, 250], ["bike", 0.14, 380], ["scooty", 0.1, 320], ["jeep", 0.1, 340]];
const VCOL = ["#a81c22", "#d9dde0", "#24486e", "#6d747a", "#e7e3da", "#1f5f56", "#8a2f1c", "#23262a"];

// what people shout
export const LINES = {
  bump: ["നോക്കി നടക്കെടാ!", "കണ്ണില്ലേ നിനക്ക്?", "ഒന്ന് മാറി നടക്ക്!", "ഇടിച്ചിട്ട് ഒരു സോറി പോലുമില്ല!", "എന്താ ഇത്ര ധൃതി?", "ഹലോ… ശ്രദ്ധിച്ച്!"],
  hit: ["എടാ! വണ്ടി ഓടിക്കാൻ പഠിച്ചിട്ട് വാ!", "ലൈസൻസ് എവിടുന്ന് കിട്ടി?!", "അയ്യോ എന്റെ കാല്!", "പോലീസിനെ വിളിക്കും ഞാൻ!", "നിർത്തെടാ വണ്ടി!", "നിന്റെ വീട്ടിൽ ആരുമില്ലേ ചോദിക്കാൻ?"],
  car: ["കണ്ണ് പൊട്ടിയോ?!", "വണ്ടിക്ക് ഇൻഷുറൻസ് ഉണ്ടോടാ?", "ഇറങ്ങി വാടാ ഇങ്ങോട്ട്!", "ഹോൺ കേട്ടില്ലേ?!", "എന്റെ പുതിയ വണ്ടി!", "ഇവനൊക്കെ ആരാ ലൈസൻസ് കൊടുത്തേ?"],
  panic: ["അയ്യോ! വെടി!", "ഓടിക്കോ!", "രക്ഷിക്കണേ!", "പോലീസിനെ വിളിക്ക്!", "അമ്മേ!"],
  punch: ["എന്നെ തല്ലുന്നോടാ?", "നിന്നെ ഞാൻ കാണിച്ചു തരാം!", "ധൈര്യമുണ്ടെങ്കിൽ ഒന്നുകൂടി അടിക്ക്!"],
  chap: ["ചെരുപ്പ് കൊണ്ടോ?!"],
  beg: ["അയ്യോ, തല്ലല്ലേ!"],
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// a speech bubble sprite (canvas text), reused
function makeBubble() {
  const c = document.createElement("canvas"); c.width = 512; c.height = 128;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sp.scale.set(150, 37, 1); sp.renderOrder = 20; sp.visible = false;
  return { sp, c, tex, until: 0, follow: null, dy: 120 };
}
function drawBubble(b, text, angry) {
  const g = b.c.getContext("2d");
  g.clearRect(0, 0, 512, 128);
  g.font = "bold 38px 'Noto Sans Malayalam', sans-serif";
  const w = Math.min(500, g.measureText(text).width + 40);
  g.fillStyle = angry ? "rgba(255,245,235,0.96)" : "rgba(255,255,255,0.95)"; g.strokeStyle = angry ? "#c0392b" : "#333"; g.lineWidth = 5;
  const x = 256 - w / 2;
  g.beginPath(); g.roundRect(x, 8, w, 84, 26); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(240, 90); g.lineTo(256, 120); g.lineTo(272, 90); g.fill();
  g.fillStyle = angry ? "#a3201a" : "#222"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 256, 52, 480);
  b.tex.needsUpdate = true;
}

export function createStreetLife(scene, opts) {
  const { isTouch, getMap, groundY, sfx, getDrive, onCarHit, onCivKill, speak, flyAt, onCivPunch } = opts;
  const root = new THREE.Group(); scene.add(root);
  const NPED = isTouch ? 10 : 18, NVEH = isTouch ? 8 : 16, PED_SEE = isTouch ? 850 : 1600, CAR_SEE = isTouch ? 1700 : 3000;
  let rnd = 12345; const rr = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);
  let roadW = 124, theMap = null, mapId = null, nh = null, cum = null, fronts = [];
  const peds = [], cars = [], bubbles = [];
  for (let i = 0; i < 4; i++) { const b = makeBubble(); bubbles.push(b); root.add(b.sp); }
  let lastLineAt = 0;
  const say = (obj, kind, dy = 120) => {
    const now = performance.now();
    if (obj.saidAt && now - obj.saidAt < 3500) return;
    obj.saidAt = now;
    const b = bubbles.find((q) => q.until < now) || bubbles[0];
    const text = pick(LINES[kind]);
    drawBubble(b, text, kind !== "panic");
    b.until = now + 2600; b.follow = obj; b.dy = dy; b.sp.visible = true;
    if (now - lastLineAt > 1200 && speak) { lastLineAt = now; speak(text, { x: obj.x, y: obj.z, female: !!obj.female }); }
  };

  function prepare(map) {
    mapId = map.id; theMap = map; roadW = map.paths && map.paths[0] ? map.paths[0].w : 124;
    for (const p of peds) root.remove(p.mesh);
    for (const c of cars) root.remove(c.mesh);
    peds.length = 0; cars.length = 0;
    nh = map.paths && map.paths[0] ? map.paths[0].pts : null;
    cum = null;
    if (nh) { cum = [0]; for (let i = 1; i < nh.length; i++) cum.push(cum[i - 1] + Math.hypot(nh[i][0] - nh[i - 1][0], nh[i][1] - nh[i - 1][1])); }
    // footpath lines in front of each shop: { x0, z0, x1, z1 } (along the shop front)
    fronts = (map.rects || []).filter((r) => r.kind === "bldg").map((r) => r.fz
      ? (() => { const z = r.fz > 0 ? r.y + r.h + 18 : r.y - 18; return { x0: r.x - 8, z0: z, x1: r.x + r.w + 8, z1: z }; })()
      : (() => { const x = r.face > 0 ? r.x + r.w + 18 : r.x - 18; return { x0: x, z0: r.y - 8, x1: x, z1: r.y + r.h + 8 }; })());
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
    const mesh = buildPerson(look, TOWEL[Math.floor(rr() * TOWEL.length)], "");
    mesh.scale.setScalar((0.94 + rr() * 0.1) * PSZ);
    root.add(mesh);
    return { mesh, female: !!look.female, phase: rr() * 6, x: 0, z: 0, ux: 0, uz: 1, lx: 0, lz: 0, speed: 42 + rr() * 22, idle: 0, live: false, state: "walk", t: 0, vx: 0, vz: 0, angryAt: null };
  }
  function placePed(p, me) {
    const near = fronts.filter((f) => { const cx = (f.x0 + f.x1) / 2, cz = (f.z0 + f.z1) / 2; const d = Math.hypot(cx - me.x, cz - me.y); return d < 1500 && d > 350; });
    if (near.length && rr() < 0.85) {
      const f = near[Math.floor(rr() * near.length)], t = rr();
      p.x = f.x0 + (f.x1 - f.x0) * t; p.z = f.z0 + (f.z1 - f.z0) * t;
      const L = Math.hypot(f.x1 - f.x0, f.z1 - f.z0) || 1; p.ux = (f.x1 - f.x0) / L; p.uz = (f.z1 - f.z0) / L;
    } else if (nh) {
      const { s } = project(me.x, me.y), q = at(s + (rr() < 0.5 ? -1 : 1) * (500 + rr() * 900), {});
      const side = rr() < 0.5 ? -1 : 1;
      const wk = roadW / 2 + 22; p.x = q.x + q.tz * side * -wk; p.z = q.z + q.tx * side * wk; p.ux = q.tx; p.uz = q.tz;
    } else return false;
    // spread out: not in a bunch with others already there
    if (peds.some((o) => o !== p && o.live && Math.hypot(o.x - p.x, o.z - p.z) < 170)) { p.live = false; return false; }
    if (rr() < 0.5) { p.ux = -p.ux; p.uz = -p.uz; }
    p.lx = p.x; p.lz = p.z;                       // a point on the line they keep to
    p.hits = 0; p.brave = undefined; p.cross = null; p.live = true; p.idle = 0; p.state = "walk"; p.t = 0; p.vx = p.vz = 0; p.mesh.rotation.set(0, 0, 0);
    p.mesh.visible = true;
    return true;
  }
  // knock a person: shoved (small) or sent flying (big); they get up angry
  function knock(p, dx, dz, power, why) {
    const L = Math.hypot(dx, dz) || 1;
    p.vx = (dx / L) * power; p.vz = (dz / L) * power;
    if (power > 160) { p.state = "down"; p.t = 2.2; p.angryAt = why; sfx && sfx("hit", p.x, p.z); }
    else { p.state = "stagger"; p.t = 0.5; p.angryAt = why; }
  }

  // ---------------- traffic ----------------
  function newCar() {
    let k = rr(), pickV = VEH[0];
    for (const v of VEH) { if (k < v[1]) { pickV = v; break; } k -= v[1]; }
    const mesh = buildVehicle(pickV[0], VCOL[Math.floor(rr() * VCOL.length)]);
    mesh.scale.setScalar((TOWN_SIZE[pickV[0]] || 1) * PSZ); root.add(mesh);
    return { mesh, kind: pickV[0], max: pickV[2] * (0.85 + rr() * 0.3), v: 0, s: 0, dir: 1, live: false, honkAt: 0, off: 0, spin: 0, yaw: 0, stunned: 0, x: 0, z: 0 };
  }
  function placeCar(c, meS, others) {
    for (let tries = 0; tries < 6; tries++) {
      const dir = rr() < 0.5 ? -1 : 1, ahead = rr() < 0.5 ? -1 : 1;
      const s = meS + ahead * (1400 + rr() * 1300);
      if (s < 50 || s > cum[cum.length - 1] - 50) continue;
      if (others.some((o) => o !== c && o.live && o.dir === dir && Math.abs(o.s - s) < (roadW > 300 ? 170 : 260))) continue;
      c.s = s; c.dir = dir; c.v = c.max * 0.8; c.live = true; c.mesh.visible = true; c.off = 0; c.spin = 0; c.yaw = 0; c.stunned = 0; c.ln = c.kind === "bus" ? 1 + Math.floor(rr() * 2) : Math.floor(rr() * 3);
      return true;
    }
    return false;
  }

  // shots from my gun: anyone on the line falls; everyone near runs off
  function shoot(x, z, a, range) {
    const dx = Math.cos(a), dz = Math.sin(a);
    let killed = 0;
    for (const p of peds) {
      if (!p.live || p.state === "dead") continue;
      const rx = p.x - x, rz = p.z - z, f = rx * dx + rz * dz, side = Math.abs(rx * dz - rz * dx);
      if (f > 0 && f < range && side < 22) { p.state = "dead"; p.t = 7; p.vx = dx * 120; p.vz = dz * 120; killed++; break; }
    }
    for (const p of peds) if (p.live && p.state !== "dead" && Math.hypot(p.x - x, p.z - z) < 900) { p.state = "flee"; p.t = 7 + rr() * 3; p.fx = p.x - x; p.fz = p.z - z; if (rr() < 0.35) say(p, "panic", 110); }
    if (killed && onCivKill) onCivKill(x, z);
    return killed;
  }

  // a blow from my hand, foot or chappal: the nearest person in front takes it
  function aim(x, z, a, reach) { let b = null, bd = reach; for (const p of peds) { if (!p.live || p.state === "dead" || p.state === "down") continue; const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d < bd && (dx * Math.cos(a) + dz * Math.sin(a)) > d * 0.35) { bd = d; b = p; } } return b; }
  function strike(x, z, a, reach, power, chap) {
    const p = aim(x, z, a, reach); if (!p) return null; p.hits = (p.hits || 0) + power; p.mesh.userData.strike = "ouch"; const down = p.hits >= 3.2;
    if (p.brave === undefined) p.brave = rr() < 0.55; knock(p, Math.cos(a), Math.sin(a), down ? 240 : power > 1.4 ? 150 : 95, down ? "beg" : chap && rr() < 0.7 ? "chap" : "punch"); if (down) { p.hits = 0; p.brave = false; } p.cross = down ? "run" : p.brave ? "fight" : "run"; if (!down && rr() < 0.6) say(p, p.angryAt);
    for (const o of peds) if (o !== p && o.live && o.state === "walk" && Math.hypot(o.x - p.x, o.z - p.z) < 420) { o.state = "flee"; o.t = 3 + rr() * 2; o.fx = o.x - x; o.fz = o.z - z; if (rr() < 0.3) say(o, "panic", 110); }
    return { x: p.x, z: p.z, down };
  }

  const P = {}, tmpBlock = [];
  function update(dt, me, people, active) {
    const map = getMap();
    root.visible = !!active && !!map.adventure;
    if (!root.visible) return;
    if (map.id !== mapId) prepare(map);
    if (!nh) return;
    const drive = getDrive ? getDrive() : null;      // my vehicle: { x, y, h, s, r } or null
    const { s: meS, d: meD } = project(me.x, me.y);
    const nearRoad = meD < 2200;
    const now = performance.now();
    // ---- people ----
    while (peds.length < NPED) peds.push(newPed());
    for (const p of peds) {
      if (!p.live || Math.hypot(p.x - me.x, p.z - me.y) > 1900 || (p.state === "dead" && p.t <= 0)) { if (!placePed(p, me)) { p.mesh.visible = false; continue; } }
      let moving = false;
      p.t -= dt;
      if (p.state === "dead" || p.state === "down") {
        p.x += p.vx * dt; p.z += p.vz * dt; p.vx *= Math.max(0, 1 - dt * 5); p.vz *= Math.max(0, 1 - dt * 5);
        p.mesh.rotation.z += (Math.PI / 2 - p.mesh.rotation.z) * Math.min(1, dt * 10);
        if (p.state === "down" && p.t <= 0) { p.state = "angry"; p.t = 3; say(p, p.angryAt || "hit"); }
      } else if (p.state === "stagger") {
        p.x += p.vx * dt; p.z += p.vz * dt; p.vx *= Math.max(0, 1 - dt * 6); p.vz *= Math.max(0, 1 - dt * 6);
        p.mesh.rotation.z = Math.sin(p.t * 20) * 0.12;
        if (p.t <= 0) { p.mesh.rotation.z = 0; p.state = "angry"; p.t = 2.2; if (rr() < 0.7) say(p, p.angryAt || "bump"); }
      } else if (p.state === "angry") {
        p.mesh.rotation.z += (0 - p.mesh.rotation.z) * Math.min(1, dt * 8);
        const tx = (drive ? drive.x : me.x) - p.x, tz = (drive ? drive.y : me.y) - p.z;
        p.mesh.rotation.y = -Math.atan2(tz, tx);
        p.mesh.rotation.x = 0;
        if (p.t <= 0 || p.cross === "fight" && p.t < 1.6) { p.mesh.rotation.z = 0; p.state = "walk"; if (p.cross === "fight" && !drive) { p.state = "fight"; p.t = 9; } else if (p.cross === "run") { p.state = "flee"; p.t = 5; p.fx = p.x - me.x; p.fz = p.z - me.y; } p.cross = null; }
      } else if (p.state === "fight") {      // comes back at you and swings
        p.mesh.rotation.z += (0 - p.mesh.rotation.z) * Math.min(1, dt * 8); const dx = me.x - p.x, dz = me.y - p.z, d = Math.hypot(dx, dz) || 1; p.mesh.rotation.y = -Math.atan2(dz, dx); p.swing = (p.swing || 0) - dt;
        if (d > 46) { const sp = Math.min(150, d * 2.2); p.x += dx / d * sp * dt; p.z += dz / d * sp * dt; p.phase += sp * dt * 0.085 / PSZ; moving = true; } else if (p.swing <= 0) { p.swing = 1 + rr() * 0.7; p.mesh.userData.strike = ["slap", "punchR", "punchL"][Math.floor(rr() * 3)]; setTimeout(() => { if (p.state === "fight" && Math.hypot(me.x - p.x, me.y - p.z) < 62 && onCivPunch) onCivPunch(p.x, p.z); }, 190); }
        if (p.t <= 0 || drive || d > 700) { p.state = "walk"; p.lx = p.x; p.lz = p.z; }
      } else if (p.state === "flee") {
        const L = Math.hypot(p.fx, p.fz) || 1, sp = 170;
        p.x += (p.fx / L) * sp * dt; p.z += (p.fz / L) * sp * dt; moving = true; p.phase += sp * dt * 0.085 / PSZ;
        p.mesh.rotation.y = -Math.atan2(p.fz, p.fx);
        if (p.t <= 0) { p.state = "walk"; p.lx = p.x; p.lz = p.z; }
      } else {
        if (p.idle > 0) p.idle -= dt;
        else if (rr() < dt * 0.05) p.idle = 1.5 + rr() * 3;
        else moving = true;
        // keep to the line, turn round now and then
        const offx = p.x - p.lx, offz = p.z - p.lz, along = offx * p.ux + offz * p.uz;
        const cx = p.lx + p.ux * along - p.x, cz = p.lz + p.uz * along - p.z;
        p.x += cx * Math.min(1, dt * 0.8); p.z += cz * Math.min(1, dt * 0.8);
        if (moving) { p.x += p.ux * p.speed * dt; p.z += p.uz * p.speed * dt; p.phase += p.speed * dt * 0.085 / PSZ; }
        if (rr() < dt * 0.02) { p.ux = -p.ux; p.uz = -p.uz; }
        p.mesh.rotation.y = -Math.atan2(p.uz, p.ux);
        // step round other walkers and you
        for (const q of people) { const dx = p.x - q.x, dz = p.z - q.y, d = Math.hypot(dx, dz); if (d < 60 && d > 0.1 && (q.x - p.x) * p.ux + (q.y - p.z) * p.uz > 0) { p.x += (dx / d) * 30 * dt; p.z += (dz / d) * 30 * dt; } }
      }
      if (p.state !== "dead") {
        // bodies: nobody walks through you; walk fast into someone and they stagger and complain
        if (!drive) {
          const dx = p.x - me.x, dz = p.z - me.y, d = Math.hypot(dx, dz), R = 26;
          if (d < R && d > 0.01) {
            p.x = me.x + (dx / d) * R; p.z = me.y + (dz / d) * R;
            const mv = me.vx != null ? Math.hypot(me.vx, me.vy) : 0;
            if (p.state === "walk" && mv > 60) knock(p, dx, dz, Math.min(140, 90 + mv * 0.2), "bump");
          }
        } else {
          // my vehicle
          const dx = p.x - drive.x, dz = p.z - drive.y, d = Math.hypot(dx, dz), R = (drive.r || 40) + 16;
          if (d < R && d > 0.01) {
            const sp = Math.abs(drive.s || 0);
            p.x = drive.x + (dx / d) * R; p.z = drive.y + (dz / d) * R;
            if (sp > 90) { knock(p, dx + Math.cos(drive.h) * 30, dz + Math.sin(drive.h) * 30, 160 + sp * 0.7, "hit"); onCarHit && onCarHit(0.75); }
            else if (p.state === "walk") knock(p, dx, dz, 80, "bump");
          }
        }
        // people don't stand inside each other either
        for (const o of peds) { if (o === p || !o.live || o.state === "dead") continue; const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz); if (d < 26 && d > 0.01) { const k = (26 - d) / 2; p.x += (dx / d) * k; p.z += (dz / d) * k; } }
      }
      p.mesh.visible = Math.hypot(p.x - me.x, p.z - me.y) < PED_SEE;
      if (!p.mesh.visible) continue;
      const lying = p.state === "dead" || p.state === "down";
      p.mesh.position.set(p.x, groundY(p.x, p.z) + (lying ? 8 : 0), p.z);
      if (!lying) animatePerson(p.mesh, p.phase, moving, false, dt);
    }
    // ---- traffic ----
    while (cars.length < NVEH) cars.push(newCar());
    tmpBlock.length = 0;
    for (const q of people) tmpBlock.push(q);
    for (const p of peds) if (p.live && p.state !== "dead") tmpBlock.push({ x: p.x, y: p.z });
    for (const c of cars) {
      if (!nearRoad) { c.mesh.visible = false; c.live = false; continue; }
      if (!c.live || Math.abs(c.s - meS) > 3200) { if (!placeCar(c, meS, cars)) { c.mesh.visible = false; continue; } }
      at(c.s, P);
      const hx = P.tx * c.dir, hz = P.tz * c.dir, lx = hz, lz = -hx;   // heading and its left side
      const wide = roadW > 300, lane = (wide ? 47 + 66 * c.ln : c.kind === "bus" ? 32 : 28) + c.off;
      const x = P.x + lx * lane, z = P.z + lz * lane;
      let gap = Infinity;
      for (const q of tmpBlock) {
        const dx = q.x - x, dz = q.y - z, fwd = dx * hx + dz * hz, side = Math.abs(dx * lx + dz * lz);
        if (fwd > 0 && fwd < 260 && side < 40) gap = Math.min(gap, fwd - (c.kind === "bus" ? 60 : 20));
      }
      const lvl = drive && Math.abs((drive.alt || 0) - (c.up || 0)) < 80;      // on the same level as my vehicle?
      // wait at a shut railway gate (those up on a flyover drive on)
      if (!(c.up > 60)) for (const g of theMap.crossings || []) { if (!g.shut || Math.abs(g.x - x) > 1000 || Math.abs(g.y - z) > 1000) continue; const a = (g.x - x) * hx + (g.y - z) * hz - g.d; if (a > 0 && a < 330 && Math.abs((g.x - x) * lx + (g.y - z) * lz) < g.w) gap = Math.min(gap, a - (c.kind === "bus" ? 40 : 0)); }
      if (lvl) { const dx = drive.x - x, dz = drive.y - z, fwd = dx * hx + dz * hz, side = Math.abs(dx * lx + dz * lz); if (fwd > 0 && fwd < 300 && side < 52) gap = Math.min(gap, fwd - (c.kind === "bus" ? 90 : 50)); }
      for (const o of cars) if (o !== c && o.live && o.dir === c.dir && (!wide || o.ln === c.ln)) { const f = (o.s - c.s) * c.dir; if (f > 0 && f < 300) gap = Math.min(gap, f - (o.kind === "bus" ? 130 : 60) - (c.kind === "bus" ? 60 : 0)); }
      if (c.stunned > 0) { c.stunned -= dt; gap = 0; }
      const want = gap < 70 ? 0 : gap < 220 ? c.max * (gap - 70) / 150 : c.max;
      c.v += Math.max(-520 * dt, Math.min(260 * dt, want - c.v));
      if (gap < 160 && gap < Infinity && now > c.honkAt && Math.hypot(x - me.x, z - me.y) < 700) { c.honkAt = now + 2500 + rr() * 2000; sfx && sfx("horn", x, z); }
      c.s += c.v * dt * c.dir;
      // crashes with my vehicle: both get shoved, the other driver gets out of his mind
      if (lvl) {
        const dx = x - drive.x, dz = z - drive.y, d = Math.hypot(dx, dz), R = (drive.r || 40) + (c.kind === "bus" ? 80 : 44);
        if (d < R && d > 0.01) {
          const imp = Math.abs(drive.s || 0) + c.v;
          c.off += (dx * lx + dz * lz) / d * (R - d) * 0.6;
          c.s += ((dx * hx + dz * hz) / d) * (R - d) * c.dir * 0.6;
          c.v *= 0.2; c.stunned = 3; c.spin += (Math.random() - 0.5) * Math.min(1.4, imp / 250);
          onCarHit && onCarHit(c.kind === "bus" ? 0.9 : 0.6);
          if (imp > 60) { sfx && sfx("hit", x, z); say(c, "car", 150); c.honkAt = now + 400; }
        }
      }
      c.off *= Math.max(0, 1 - dt * 0.6); c.spin *= Math.max(0, 1 - dt * 1.5); c.yaw += c.spin * dt * 4; c.yaw *= Math.max(0, 1 - dt * 1.2);
      c.x = x; c.z = z;
      c.mesh.visible = Math.hypot(x - me.x, z - me.y) < CAR_SEE;
      // the two middle lanes go up the flyover, the outer one keeps to the service road
      const up = wide && c.ln < 2 && flyAt ? flyAt(theMap, x, z) : null; c.up = up && up.h > 12 ? up.h : 0; const pit = up ? (up.s < up.f.ramp ? 1 : up.s > up.f.L - up.f.ramp ? -1 : 0) * 0.24 * Math.min(1, 4 * (up.h / up.f.H) * (1 - up.h / up.f.H)) * c.dir : 0;
      c.mesh.position.set(x, groundY(x, z) + (up ? up.h : 0), z); c.mesh.rotation.order = "YZX"; c.mesh.rotation.z = pit;
      c.mesh.rotation.y = -Math.atan2(hz, hx) + c.yaw;
      for (const w of c.mesh.userData.wheels || []) w.rotation.z -= c.v * dt / 10;
    }
    // speech bubbles follow whoever is talking
    for (const b of bubbles) {
      if (b.until < now || !b.follow) { b.sp.visible = false; continue; }
      const o = b.follow, ox = o.mesh ? o.mesh.position.x : o.x, oz = o.mesh ? o.mesh.position.z : o.z;
      b.sp.visible = o.mesh ? o.mesh.visible : true;
      b.sp.position.set(ox, groundY(ox, oz) + b.dy, oz);
    }
  }
  return { update, root, shoot, strike, aim, peds, cars };
}
