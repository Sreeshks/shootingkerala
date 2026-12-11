// Gotti kali: glass marbles in a chalk ring on the courtyard floor. Slide along your line, pull
// back from your shooter and let go. Each shot is replayed with the same physics as the server.
import * as THREE from "three";
import { tex, lambert, setupScene, buildCourtyard } from "./board3d.js";

const SK = window.SK;
const { GOTTI } = SK;
const Y = 1;
const $ = (q) => document.querySelector(q);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const TEAM_EM = { T: "🥥", M: "🥭" }, TEAM_NAME = { T: "Team Thenga", M: "Team Manga" };
const SWIRLS = ["#2f7fd0", "#d62839", "#2f9e5b", "#f2c12e", "#8338ec", "#f08a24", "#16a3b8"];

export function createGotti({ renderer, sfx, pushFeed, announce, socket, isTouch }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, 16 / 9, 5, 6000);
  const ground = new THREE.Group();
  let built = false, myId = null, latest = null, mySeat = 0;
  const marbles = new Map();   // id -> mesh
  let sim = null; const queue = [];
  let hudKey = "", lastTurn = null, msgT = 0;
  const aim = { sx: 0, ang: -Math.PI / 2, pow: 0, mode: null, sentAt: 0 };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -Y);
  let aimLine, powerRing, lineArc;

  function build() {
    built = true;
    setupScene(scene, isTouch);
    buildCourtyard(scene, new THREE.Vector3(-560, 0, -420));
    scene.add(ground);
    // a patch of smoothed sand with the chalk ring and the shooting line drawn in it
    const A = GOTTI.ARENA;
    const sand = tex(1024, 1024, (g, w) => {
      const k = w / (2 * A), c = w / 2;
      const grd = g.createRadialGradient(c, c, 0, c, c, c); grd.addColorStop(0, "#d9b27a"); grd.addColorStop(1, "#c79a62");
      g.fillStyle = grd; g.fillRect(0, 0, w, w);
      for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? "90,60,30" : "255,240,210"},${Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * w, 2, 2); }
      // the ring, scratched with a stick
      g.strokeStyle = "rgba(255,250,235,0.85)"; g.lineWidth = 6; g.beginPath(); g.arc(c, c, GOTTI.RING * k, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = "rgba(110,70,30,0.35)"; g.lineWidth = 3; g.beginPath(); g.arc(c, c, GOTTI.RING * k + 5, 0, Math.PI * 2); g.stroke();
      // the outer line players shoot from
      g.setLineDash([14, 12]); g.strokeStyle = "rgba(255,250,235,0.55)"; g.lineWidth = 4; g.beginPath(); g.arc(c, c, GOTTI.LINE * k, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
    });
    const patch = new THREE.Mesh(new THREE.CircleGeometry(A, 64), new THREE.MeshLambertMaterial({ map: sand }));
    patch.rotation.x = -Math.PI / 2; patch.position.y = 0.6; patch.receiveShadow = true; ground.add(patch);
    // a low laterite kerb round the patch
    const kerb = new THREE.Mesh(new THREE.TorusGeometry(A + 6, 8, 8, 64), lambert("#a6533a")); kerb.rotation.x = Math.PI / 2; kerb.position.y = 4; kerb.castShadow = true; ground.add(kerb);
    aimLine = new THREE.Mesh(new THREE.BoxGeometry(1, 1.5, 3), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.85 }));
    aimLine.geometry.translate(0.5, 0, 0); ground.add(aimLine); aimLine.visible = false;
    powerRing = new THREE.Mesh(new THREE.RingGeometry(16, 21, 32), new THREE.MeshBasicMaterial({ color: "#2f9e5b", transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    powerRing.rotation.x = -Math.PI / 2; ground.add(powerRing); powerRing.visible = false;
    // highlight of the bit of line you can slide along
    lineArc = new THREE.Mesh(new THREE.RingGeometry(GOTTI.LINE - 5, GOTTI.LINE + 5, 40, 1, 0, GOTTI.SLIDE * 2), new THREE.MeshBasicMaterial({ color: "#ffe7a0", transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
    lineArc.rotation.x = -Math.PI / 2; lineArc.position.y = Y + 0.5; ground.add(lineArc); lineArc.visible = false;
  }

  // ---------------- marbles ----------------
  const mats = new Map();
  function marbleMat(key, color) {
    if (mats.has(key)) return mats.get(key);
    const t = tex(128, 64, (g, w, h) => {
      g.fillStyle = "#eef6f4"; g.fillRect(0, 0, w, h);
      g.strokeStyle = color; g.lineWidth = 9; g.lineCap = "round";
      for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(0, h * (0.2 + i * 0.3)); g.bezierCurveTo(w * 0.3, h * (0.0 + i * 0.3), w * 0.6, h * (0.6 + i * 0.1), w, h * (0.3 + i * 0.25)); g.stroke(); }
    });
    const m = new THREE.MeshPhongMaterial({ map: t, shininess: 140, specular: "#ffffff", transparent: true, opacity: 0.95 });
    mats.set(key, m);
    return m;
  }
  const geoM = new THREE.SphereGeometry(GOTTI.R, 20, 14), geoS = new THREE.SphereGeometry(GOTTI.SR, 22, 16);
  function marble(id, color) {
    let m = marbles.get(id);
    if (m && m.userData.color === color) return m;
    if (m) ground.remove(m);
    const shooter = id >= 100;
    m = new THREE.Mesh(shooter ? geoS : geoM, shooter ? new THREE.MeshPhongMaterial({ color, shininess: 150, specular: "#ffffff" }) : marbleMat(id % SWIRLS.length, SWIRLS[id % SWIRLS.length]));
    m.castShadow = true; m.userData.color = color;
    ground.add(m); marbles.set(id, m);
    return m;
  }
  function place(id, x, y, color, roll) {
    const m = marble(id, color);
    m.visible = true;
    if (roll) {
      const dx = x - m.position.x, dz = y - m.position.z, d = Math.hypot(dx, dz);
      if (d > 0.01) m.rotateOnWorldAxis(new THREE.Vector3(dz / d, 0, -dx / d), d / (id >= 100 ? GOTTI.SR : GOTTI.R));
    }
    m.position.set(x, Y + (id >= 100 ? GOTTI.SR : GOTTI.R), y);
  }
  const shooterColor = (seat) => { const p = latest && latest.players.find((q) => q.st === seat); return p ? p.c : "#ffffff"; };

  // ---------------- shot replay ----------------
  function startSim(e) {
    const ps = e.start.map(([id, x, y]) => ({ id, k: id >= 100 ? "s" : "m", x, y, vx: 0, vy: 0, r: id >= 100 ? GOTTI.SR : GOTTI.R, m: id >= 100 ? 1.6 : 1, in: false }));
    const s = ps[ps.length - 1]; s.vx = e.vx; s.vy = e.vy;
    // only this shot's shooter is on the ground
    for (const [id, m] of marbles) if (id >= 100 && id !== s.id) m.visible = false;
    sim = { ps, n: 0, steps: e.steps, acc: 0, e, endAt: 0, color: shooterColor(s.id - 100) };
    sfx("hit");
  }
  function runSim(dt) {
    if (!sim && queue.length) startSim(queue.shift());
    if (!sim) return;
    if (sim.n < sim.steps) {
      sim.acc += dt * 240;
      let k = Math.min(60, Math.floor(sim.acc)); sim.acc -= k;
      while (k-- > 0 && sim.n < sim.steps) { GOTTI.step(sim.ps, (t, a, b, v) => { if (t === "hit" && v > 50) sfx("hop"); }); sim.n++; }
      for (const p of sim.ps) place(p.id, p.x, p.y, p.k === "s" ? sim.color : null, true);
      if (sim.n >= sim.steps) { sim.endAt = performance.now() + 600; result(sim.e); }
    } else if (performance.now() > sim.endAt) sim = null;
  }
  function result(e) {
    const p = latest && latest.players.find((q) => q.id === e.id), nm = e.id === myId ? "You" : p ? p.n : "";
    if (e.got.length) { floatMsg(`🎯 ${nm} won ${e.got.length} gotti!${e.again ? " Shoot again" : ""}`, e.id === myId ? "good" : ""); sfx(e.got.length > 1 ? "ladder" : "coin"); }
    else floatMsg(`${nm} missed`, "");
  }

  // ---------------- input ----------------
  const myTurn = () => latest && latest.phase === "playing" && latest.turn === myId && !sim && !queue.length && latest.animLeft <= 0;
  const myStart = () => (latest && latest.from ? latest.from : GOTTI.linePos(mySeat, aim.sx));
  function groundPoint(e) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = new THREE.Vector3();
    return ray.ray.intersectPlane(plane, hit) ? ground.worldToLocal(hit) : null;
  }
  function onDown(e) {
    if (!myTurn() || $("#snUi").classList.contains("hidden")) return;
    const p = groundPoint(e); if (!p) return;
    const [sx, sy] = myStart();
    if (Math.hypot(p.x - sx, p.z - sy) < 50) aim.mode = "pull";
    else if (!latest.from && Math.abs(Math.hypot(p.x, p.z) - GOTTI.LINE) < 70) aim.mode = "slide";
    else return;
    onMove(e);
    e.preventDefault();
  }
  function onMove(e) {
    if (!aim.mode || !myTurn()) return;
    const p = groundPoint(e); if (!p) return;
    if (aim.mode === "slide") {
      let d = Math.atan2(p.z, p.x) - GOTTI.seatAngle(mySeat);
      while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      aim.sx = Math.max(-1, Math.min(1, d / GOTTI.SLIDE));
    } else {
      const [sx, sy] = myStart(), dx = sx - p.x, dy = sy - p.z, l = Math.hypot(dx, dy);
      if (l > 4) { aim.ang = Math.atan2(dy, dx); aim.pow = Math.min(1, l / 200); }
    }
    sendAim();
  }
  function onUp() {
    if (aim.mode === "pull" && myTurn() && aim.pow > 0.06) { socket.emit("input", { shot: { sx: aim.sx, ang: aim.ang, pow: aim.pow } }); sfx("hop"); }
    aim.mode = null; aim.pow = 0;
  }
  function sendAim() { const now = performance.now(); if (now - aim.sentAt < 110) return; aim.sentAt = now; socket.emit("input", { aim: [aim.sx, aim.ang, aim.pow] }); }
  renderer.domElement.addEventListener("pointerdown", (e) => { if (latest && latest.mode === "gotti") onDown(e); });
  addEventListener("pointermove", (e) => { if (latest && latest.mode === "gotti") onMove(e); });
  addEventListener("pointerup", () => { if (latest && latest.mode === "gotti") onUp(); });

  // ---------------- HUD ----------------
  function floatMsg(text, cls) { const m = $("#snMsg"); m.textContent = text; m.className = "sn-msg show " + (cls || ""); clearTimeout(msgT); msgT = setTimeout(() => m.classList.remove("show"), 2200); }
  function updateHud(s) {
    const turnP = s.players.find((p) => p.id === s.turn), mine = s.turn === myId && s.phase === "playing";
    let txt;
    if (s.phase === "waiting") txt = s.players.length < 2 ? "Waiting for one more player…" : `Game starts in ${Math.ceil(s.startIn / 1000)}…`;
    else if (s.phase === "results") txt = `Next game in ${Math.ceil(s.nextIn / 1000)}s`;
    else if (turnP) txt = mine ? (s.from ? "Shoot again from where your gotti stopped!" : "Your turn! Pull back from your gotti and let go") : `${turnP.n}'s turn`;
    else txt = "…";
    $("#snTurn").innerHTML = `<i style="background:${turnP ? turnP.c : "#999"}"></i>${esc(txt)}`;
    $("#snTurnBar").style.width = s.phase === "playing" && s.animLeft <= 0 ? `${(s.turnLeft / GOTTI.TURN_MS) * 100}%` : "0%";
    $("#snTurnWrap").classList.toggle("mine", mine);
    const key = s.players.map((p) => `${p.id}${p.got}${p.id === s.turn}`).join("|") + s.phase + s.pot.length + s.round;
    if (key !== hudKey) {
      hudKey = key;
      $("#snPlayers").innerHTML = s.players.map((p) => `<li class="${p.id === s.turn ? "turn" : ""} ${p.id === myId ? "me" : ""}"><i style="background:${p.c}"></i><span class="nm">${p.tm ? TEAM_EM[p.tm] + " " : ""}${esc(p.n)}${p.b ? " 🤖" : ""}<small>${esc(p.d)}</small></span><span class="ps">🔮${p.got}</span></li>`).join("");
      let t = `Round ${s.round}/3 · ${s.pot.length} gotti left`;
      if (s.teams) { const sum = (tm) => s.players.filter((p) => p.tm === tm).reduce((a, p) => a + p.got, 0); t += ` · 🥥 ${sum("T")} · 🥭 ${sum("M")}`; }
      $("#snTeams").textContent = t; $("#snTeams").classList.remove("hidden");
    }
    const res = $("#snResults");
    if (s.phase === "results" && s.results) {
      if (res.classList.contains("hidden")) {
        const r = s.results, me = r.players.find((p) => p.id === myId), top = r.players[0];
        $("#snResTitle").textContent = r.winnerTeam ? `${TEAM_EM[r.winnerTeam]} ${TEAM_NAME[r.winnerTeam]} wins!` : top ? `🏆 ${top.id === myId ? "You are" : top.name + " is"} the gotti champion!` : "Game over";
        $("#snResList").innerHTML = r.players.map((p) => `<li class="${p.id === myId ? "me" : ""}"><span>${["🥇", "🥈", "🥉"][p.place - 1] || p.place}</span><i style="background:${p.color}"></i><b>${p.team ? TEAM_EM[p.team] + " " : ""}${esc(p.name)}</b><small>🔮 ${p.got} gotti won</small><em>+${p.coins} 🪙</em></li>`).join("");
        $("#snResMe").textContent = me ? `You earned ${me.coins} coins` : "";
        res.classList.remove("hidden");
        sfx(me && me.place === 1 ? "ladder" : "kill");
      }
      $("#snResNext").textContent = `Next game in ${Math.ceil(s.nextIn / 1000)}s`;
    } else res.classList.add("hidden");
    if (s.turn !== lastTurn) { lastTurn = s.turn; aim.mode = null; aim.pow = 0; if (mine) { aim.sx = 0; aim.ang = Math.atan2(-GOTTI.linePos(mySeat, 0)[1], -GOTTI.linePos(mySeat, 0)[0]); sfx("coin"); if (navigator.vibrate) navigator.vibrate(30); } }
  }

  return {
    start(res) {
      if (!built) build();
      myId = res.id; latest = null; sim = null; queue.length = 0; hudKey = ""; lastTurn = null;
      for (const m of marbles.values()) ground.remove(m);
      marbles.clear();
      $("#snUi").classList.remove("hidden"); $("#snResults").classList.add("hidden");
      document.body.classList.add("no-roll");
      renderer.shadowMap.enabled = !isTouch;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.25 : 2));
    },
    stop() {
      $("#snUi").classList.add("hidden"); $("#snResults").classList.add("hidden");
      document.body.classList.remove("no-roll");
      latest = null; sim = null; queue.length = 0;
    },
    snap(s) {
      const first = !latest;
      latest = s;
      const me = s.players.find((p) => p.id === myId);
      if (me) mySeat = me.st;
      ground.rotation.y = GOTTI.seatAngle(mySeat) - Math.PI / 2;
      for (const e of s.events) {
        if (e.type === "gshot") { if (!first) queue.push(e); }
        else if (e.type === "g_round") { const p = s.players.find((q) => q.id === e.first); announce(`🔮 Round ${e.round} of 3`, `${p ? (p.id === myId ? "You start" : p.n + " starts") : ""}`); }
        else if (e.type === "game_start") { announce("🔮 Gotti kali", "Knock the gotti out of the ring. Each one you win is yours!"); hudKey = ""; }
        else if (e.type === "joined") pushFeed(`<b>${esc(e.name)}</b> <span class="dist">${esc(e.district)}</span> joined`, "info");
        else if (e.type === "left") pushFeed(`<b>${esc(e.name)}</b> left`, "info");
      }
      if (!sim && !queue.length) {
        const live = new Set(s.pot.map((m) => m[0]));
        for (const [id, x, y] of s.pot) place(id, x, y, null, false);
        for (const [id, m] of marbles) if (id < 100 && !live.has(id)) { ground.remove(m); marbles.delete(id); }
      }
      updateHud(s);
    },
    roll() {},
    key(code, down) {
      if (!down || !myTurn() || latest.from) return;
      if (code === "ArrowLeft" || code === "KeyA") { aim.sx = Math.max(-1, aim.sx - 0.08); sendAim(); }
      if (code === "ArrowRight" || code === "KeyD") { aim.sx = Math.min(1, aim.sx + 0.08); sendAim(); }
    },
    frame(dt) {
      if (latest) {
        runSim(dt);
        const s = latest, turnP = s.players.find((p) => p.id === s.turn);
        const idle = !sim && !queue.length && s.phase === "playing" && s.animLeft <= 0 && turnP;
        if (idle) {
          const mine = s.turn === myId;
          const sx = mine ? aim.sx : s.aim ? s.aim[0] : 0, ang = mine ? aim.ang : s.aim ? s.aim[1] : 0, pow = mine ? aim.pow : s.aim ? s.aim[2] : 0;
          const [x, y] = s.from ? s.from : GOTTI.linePos(turnP.st, sx);
          for (const [id, m] of marbles) if (id >= 100 && id !== 100 + turnP.st) m.visible = false;
          place(100 + turnP.st, x, y, turnP.c, false);
          aimLine.visible = pow > 0.03;
          if (aimLine.visible) { aimLine.position.set(x, Y + 3, y); aimLine.scale.set(40 + pow * 300, 1, 1); aimLine.rotation.y = -ang; aimLine.material.color.setHSL(0.33 - pow * 0.33, 0.85, 0.55); }
          powerRing.visible = true; powerRing.position.set(x, Y + 1, y);
          powerRing.material.color.setHSL(0.33 - pow * 0.33, 0.85, 0.5);
          powerRing.scale.setScalar(1 + pow * 0.6 + (mine && !aim.mode ? Math.sin(performance.now() / 200) * 0.08 : 0));
          lineArc.visible = mine && !s.from;
          lineArc.rotation.z = -(GOTTI.seatAngle(mySeat) + GOTTI.SLIDE);
        } else { aimLine.visible = false; powerRing.visible = false; lineArc.visible = false; }
      }
      const aspect = renderer.domElement.clientWidth / Math.max(1, renderer.domElement.clientHeight);
      if (Math.abs(camera.aspect - aspect) > 0.001) { camera.aspect = aspect; camera.updateProjectionMatrix(); }
      const fit = aspect < 1.5 ? 1.15 : 1;
      camera.position.set(50, 640 * fit, 600 * fit);
      camera.lookAt(50, 0, 70);
      renderer.render(scene, camera);
    },
  };
}
