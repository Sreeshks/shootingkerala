// Onam games: a pookalam courtyard and four party mini-games (Vadamvali, Kasera kali, Uriyadi,
// Sundarikku pottu thodal). The server keeps score; this module draws the games and sends taps.
import * as THREE from "three";
import { buildPerson } from "./person3d.js";
import { tex, lambert, ease, setupScene, buildCourtyard, labelSprite } from "./board3d.js";

const $ = (q) => document.querySelector(q);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const potX = (t, sp) => Math.sin(t * 1.6 * sp) * 0.72 + Math.sin(t * 2.7 * sp + 1.3) * 0.28;
const POTTU_SPOT = [0, 0.38];
const INFO = {
  vadam: { name: "Vadamvali", ml: "വടംവലി", em: "🪢", btn: "TAP! 💪", how: "Tap as fast as you can to pull the rope to your side!" },
  kasera: { name: "Kasera kali", ml: "കസേരകളി", em: "🪑", btn: "SIT! 🪑", how: "Walk while the music plays. When it stops, sit fast! Sit too early and you're slowed down" },
  uri: { name: "Uriyadi", ml: "ഉറിയടി", em: "🏺", btn: "SWING! 🏏", how: "You're blindfolded! Swing when the bell rings loudest: the pot is right above you" },
  pottu: { name: "Sundarikku pottu thodal", ml: "സുന്ദരിക്ക് പൊട്ടുതൊടൽ", em: "🔴", btn: "PLACE 🔴", how: "Look at the face, then you're blindfolded. Move and place the pottu on her forehead" },
};

export function createOnam({ renderer, sfx, pushFeed, announce, socket, isTouch, serverNow }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(48, 16 / 9, 5, 6000);
  let built = false, myId = null, latest = null;
  const figs = new Map(); // id -> { root, fig, label }
  const groups = {};
  const camT = new THREE.Vector3(0, 40, 0), camP = new THREE.Vector3(0, 380, 620);
  let noteAt = 0, noteI = 0, taps = 0, lastGame = null, swingAt = 0, cross = [0, -0.5], placed = false, potShards = [], bellAt = 0, marks = [], kWalk = 0;
  const held = new Set();

  // ---------------- world ----------------
  function build() {
    built = true;
    setupScene(scene, isTouch);
    buildCourtyard(scene, new THREE.Vector3(-420, 0, -380));
    // the pookalam: a flower carpet in the middle of the courtyard
    const pk = tex(1024, 1024, (g, w) => {
      const c = w / 2, rings = ["#f7d02c", "#f08a24", "#d62839", "#ffffff", "#8e3fb5", "#2f9e5b", "#f7d02c", "#f08a24", "#d62839"];
      rings.forEach((col, i) => { g.fillStyle = col; g.beginPath(); g.arc(c, c, c - i * 52, 0, Math.PI * 2); g.fill(); });
      for (let k = 0; k < 16; k++) { g.save(); g.translate(c, c); g.rotate((k / 16) * Math.PI * 2); g.fillStyle = k % 2 ? "#ffffff" : "#f7d02c"; g.beginPath(); g.ellipse(0, -c * 0.62, 26, 70, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
      g.fillStyle = "#d62839"; g.beginPath(); g.arc(c, c, 60, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#f7d02c"; g.beginPath(); g.arc(c, c, 26, 0, Math.PI * 2); g.fill();
      // petals texture
      for (let i = 0; i < 6000; i++) { const a = Math.random() * Math.PI * 2, r = Math.random() * c; g.fillStyle = `rgba(255,255,255,${Math.random() * 0.12})`; g.fillRect(c + Math.cos(a) * r, c + Math.sin(a) * r, 3, 3); }
    });
    const carpet = new THREE.Mesh(new THREE.CircleGeometry(170, 64), new THREE.MeshLambertMaterial({ map: pk, transparent: true }));
    carpet.rotation.x = -Math.PI / 2; carpet.position.set(0, 0.8, -260); carpet.receiveShadow = true; scene.add(carpet);
    // an oonjal (swing) and banana plants for the Onam feel
    const wood = lambert("#6b4426");
    for (const x of [-560, -460]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(6, 7, 300, 8), wood); p.position.set(x, 150, 120); p.castShadow = true; scene.add(p); }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 120, 8), wood); bar.rotation.z = Math.PI / 2; bar.position.set(-510, 298, 120); scene.add(bar);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(70, 6, 24), lambert("#c9962b")); seat.position.set(-510, 90, 120); scene.add(seat);
    for (const x of [-540, -480]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 208, 4), lambert("#d8c39a")); r.position.set(x, 194, 120); scene.add(r); }
    for (const [x, z] of [[520, -120], [560, 160], [-600, -200]]) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(9, 12, 130, 8), lambert("#7d9a3a")); stem.position.set(x, 65, z); scene.add(stem);
      for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(40, 150), lambert("#3f8a35", { side: THREE.DoubleSide })); l.position.set(x, 150, z); l.rotation.set(-0.9, (i / 6) * Math.PI * 2, 0); l.geometry.translate(0, 70, 0); scene.add(l); }
    }
    buildVadam(); buildKasera(); buildUri(); buildPottu();
  }

  function buildVadam() {
    const g = new THREE.Group(); groups.vadam = g;
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 900, 8), lambert("#c9a86a")); rope.rotation.z = Math.PI / 2; rope.position.y = 44; g.add(rope); g.userData.rope = rope;
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(18, 30), lambert("#d62839", { side: THREE.DoubleSide })); flag.position.y = 28; g.add(flag); g.userData.flag = flag;
    const mud = new THREE.Mesh(new THREE.CircleGeometry(60, 32), lambert("#5a3b22")); mud.rotation.x = -Math.PI / 2; mud.position.y = 0.9; mud.scale.set(1, 2.4, 1); g.add(mud);
    for (const x of [-130, 130]) { const line = new THREE.Mesh(new THREE.PlaneGeometry(6, 260), new THREE.MeshBasicMaterial({ color: "#ffffff" })); line.rotation.x = -Math.PI / 2; line.position.set(x, 1, 0); g.add(line); }
    scene.add(g);
  }
  function buildKasera() {
    const g = new THREE.Group(); groups.kasera = g; g.userData.chairs = [];
    scene.add(g);
  }
  function chair() {
    const c = new THREE.Group(), m = lambert("#8a4a2a");
    const seat = new THREE.Mesh(new THREE.BoxGeometry(34, 4, 34), m); seat.position.y = 30; c.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(4, 36, 34), m); back.position.set(-15, 50, 0); c.add(back);
    for (const [x, z] of [[-15, -15], [15, -15], [-15, 15], [15, 15]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(3, 30, 3), m); l.position.set(x, 15, z); c.add(l); }
    c.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return c;
  }
  function buildUri() {
    const g = new THREE.Group(); groups.uri = g;
    const bamboo = lambert("#c9b26a");
    for (const x of [-230, 230]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(6, 7, 420, 8), bamboo); p.position.set(x, 210, 0); p.castShadow = true; g.add(p); }
    const top = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 480, 8), bamboo); top.rotation.z = Math.PI / 2; top.position.y = 415; g.add(top);
    const pot = new THREE.Group();
    const pts = [[0, 0], [9, 1], [16, 8], [18, 18], [15, 27], [9, 31], [8, 35], [11, 37], [0, 37]].map(([x, y]) => new THREE.Vector2(x * 1.4, y * 1.4));
    const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), new THREE.MeshPhongMaterial({ color: "#b4552e", shininess: 30 })); body.castShadow = true; pot.add(body);
    const band = new THREE.Mesh(new THREE.TorusGeometry(24, 2, 6, 20), lambert("#f7d02c")); band.rotation.x = Math.PI / 2; band.position.y = 25; pot.add(band);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 160, 4), lambert("#d8c39a")); rope.position.y = 130; pot.add(rope);
    pot.position.y = 210; g.add(pot); g.userData.pot = pot;
    // your stick
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 3, 150, 6), lambert("#6b4426")); stick.geometry.translate(0, 75, 0);
    const holder = new THREE.Group(); holder.add(stick); holder.position.set(0, 60, 150); g.add(holder); g.userData.stick = holder;
    scene.add(g);
  }
  function buildPottu() {
    const g = new THREE.Group(); groups.pottu = g;
    const W = 360, H = 420;
    const face = tex(720, 840, (c, w, h) => {
      c.fillStyle = "#f6e6c8"; c.fillRect(0, 0, w, h);
      c.fillStyle = "#1d1410"; c.beginPath(); c.ellipse(w / 2, h * 0.42, w * 0.4, h * 0.38, 0, 0, Math.PI * 2); c.fill();    // hair
      c.fillStyle = "#c98a5a"; c.beginPath(); c.ellipse(w / 2, h * 0.47, w * 0.3, h * 0.33, 0, 0, Math.PI * 2); c.fill();     // face
      c.fillStyle = "#1d1410"; c.beginPath(); c.ellipse(w / 2, h * 0.17, w * 0.31, h * 0.09, 0, Math.PI, 0); c.fill();        // hair line
      for (const s of [-1, 1]) {
        c.strokeStyle = "#1d1410"; c.lineWidth = 7; c.beginPath(); c.arc(w / 2 + s * 70, h * 0.34, 34, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); // brows
        c.fillStyle = "#fff"; c.beginPath(); c.ellipse(w / 2 + s * 70, h * 0.41, 30, 16, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = "#2a1a10"; c.beginPath(); c.arc(w / 2 + s * 70, h * 0.41, 11, 0, Math.PI * 2); c.fill();
      }
      c.strokeStyle = "#8a5a3a"; c.lineWidth = 6; c.beginPath(); c.moveTo(w / 2, h * 0.44); c.lineTo(w / 2 - 12, h * 0.54); c.lineTo(w / 2 + 6, h * 0.55); c.stroke();
      c.fillStyle = "#c8302a"; c.beginPath(); c.ellipse(w / 2, h * 0.63, 40, 16, 0, 0, Math.PI); c.fill();
      // jasmine
      for (let i = 0; i < 14; i++) { c.fillStyle = "#ffffff"; c.beginPath(); c.arc(w * 0.18 + i * 8, h * 0.2 - Math.sin(i / 3) * 30, 8, 0, Math.PI * 2); c.fill(); }
      // earrings (jimikki)
      for (const s of [-1, 1]) { c.fillStyle = "#e6bf5a"; c.beginPath(); c.arc(w / 2 + s * w * 0.3, h * 0.56, 14, 0, Math.PI * 2); c.fill(); }
      // faint target ring where the pottu goes
      c.strokeStyle = "rgba(200,48,42,0.35)"; c.lineWidth = 3; c.beginPath(); c.arc(w / 2 + POTTU_SPOT[0] * w / 2, h / 2 - POTTU_SPOT[1] * h / 2, 12, 0, Math.PI * 2); c.stroke();
    });
    const board = new THREE.Mesh(new THREE.BoxGeometry(W + 24, H + 24, 10), [lambert("#6b4426"), lambert("#6b4426"), lambert("#6b4426"), lambert("#6b4426"), new THREE.MeshLambertMaterial({ map: face }), lambert("#6b4426")]);
    board.position.set(0, H / 2 + 40, -100); board.castShadow = true; g.add(board);
    for (const x of [-W / 2, W / 2]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(10, 60, 10), lambert("#5b3420")); leg.position.set(x, 30, -100); g.add(leg); }
    g.userData = { W, H, cx: 0, cy: H / 2 + 40, z: -100 + 5.5, marks: new THREE.Group() };
    g.add(g.userData.marks);
    scene.add(g);
  }

  // ---------------- people ----------------
  function ensureFig(p) {
    let o = figs.get(p.id);
    const key = `${p.o}|${p.gl}|${p.c}`;
    if (o && o.key === key) return o;
    if (o) scene.remove(o.root);
    const root = new THREE.Group(), fig = buildPerson(p.o, p.c, !!p.gl);
    fig.scale.setScalar(0.9); fig.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    root.add(fig);
    const label = labelSprite(p.n, p.id === myId ? "#7ff3ff" : "#ffffff"); label.position.y = 108; root.add(label);
    scene.add(root);
    o = { root, fig, label, key, x: 0, z: 0, yaw: 0 };
    figs.set(p.id, o);
    return o;
  }
  const place = (o, x, z, yaw, dt, k = 8) => { o.x += (x - o.x) * Math.min(1, dt * k); o.z += (z - o.z) * Math.min(1, dt * k); o.root.position.set(o.x, o.root.position.y, o.z); o.yaw = yaw; o.fig.rotation.y += ((yaw) - o.fig.rotation.y) * Math.min(1, dt * 8); };

  // ---------------- per-game drawing ----------------
  function drawVadam(s, dt, now) {
    const shift = (s.rope || 0) * 130;
    const rope = groups.vadam.userData.rope; rope.position.x = shift;
    groups.vadam.userData.flag.position.x = shift;
    const L = s.players.filter((p) => p.sd === "L"), R = s.players.filter((p) => p.sd === "R");
    const pulling = s.gs === "play";
    for (const [side, list] of [["L", L], ["R", R]]) list.forEach((p, i) => {
      const o = ensureFig(p), sx = side === "L" ? -1 : 1;
      place(o, shift + sx * (90 + i * 62), (i % 2 ? 14 : -14), side === "L" ? 0 : Math.PI, dt, 12);
      o.fig.rotation.z = pulling ? -0.32 - Math.abs(Math.sin(now / 120 + i)) * 0.08 : 0;
      o.root.position.y = 0;
    });
    camT.set(shift * 0.5, 40, 0);
    return [new THREE.Vector3(0, 300, 640)];
  }
  function drawKasera(s, dt, now) {
    const g = groups.kasera, n = s.chairs || 0;
    while (g.userData.chairs.length < n) { const c = chair(); g.add(c); g.userData.chairs.push(c); }
    g.userData.chairs.forEach((c, i) => { c.visible = i < n; const a = (i / Math.max(1, n)) * Math.PI * 2; c.position.set(Math.cos(a) * 110, 0, Math.sin(a) * 110 - 40); c.rotation.y = -a; });
    const alive = s.players.filter((p) => !p.out), outs = s.players.filter((p) => p.out);
    if (s.ks === "music") {
      kWalk += dt * 0.45;
      // a little Onam tune while the music plays
      if (now > noteAt) { const tune = [523, 587, 659, 784, 659, 587, 523, 440, 494, 523, 659, 587]; sfx("note", null, null, tune[noteI++ % tune.length]); noteAt = now + 230; }
    }
    alive.forEach((p, i) => {
      const o = ensureFig(p);
      if (p.ch >= 0 && p.ch < n) {
        const c = g.userData.chairs[p.ch], a = (p.ch / n) * Math.PI * 2;
        place(o, c.position.x * 1.0, c.position.z, -a + Math.PI, dt, 10); o.root.position.y = 12; o.fig.rotation.z = 0;
      } else {
        const a = kWalk + (i / alive.length) * Math.PI * 2;
        place(o, Math.cos(a) * 205, Math.sin(a) * 205 - 40, -(a + Math.PI / 2), dt, s.ks === "music" ? 10 : 3);
        o.root.position.y = s.ks === "music" ? Math.abs(Math.sin(now / 160 + i)) * 4 : 0;
      }
    });
    outs.forEach((p, i) => { const o = ensureFig(p); place(o, -330 + i * 55, 230, -Math.PI / 2, dt, 4); o.root.position.y = 0; });
    camT.set(0, 30, -40);
    return [new THREE.Vector3(0, 520, 520)];
  }
  function drawUri(s, dt, now) {
    const g = groups.uri, pot = g.userData.pot;
    const t = (serverNow() - (s.epoch || serverNow())) / 1000, x = potX(t, s.speed || 1);
    const broken = s.broken > 0;
    pot.visible = !broken;
    pot.position.x = x * 170; pot.rotation.z = -x * 0.25;
    // the bell gets louder and quicker as the pot comes over you
    if (s.gs === "play" && !broken && now > bellAt) { const close = 1 - Math.min(1, Math.abs(x) / 0.9); bellAt = now + 520 - close * 380; sfx("bell", null, null, 0.08 + close * close * 0.5); }
    // others stand around, you are in front with the stick
    const others = s.players.filter((p) => p.id !== myId);
    others.forEach((p, i) => { const o = ensureFig(p); place(o, -300 + i * 85, 260, -Math.PI / 2, dt); o.root.position.y = 0; });
    const me = s.players.find((p) => p.id === myId);
    if (me) { const o = ensureFig(me); place(o, 0, 175, -Math.PI / 2, dt); o.root.position.y = 0; }
    const st = g.userData.stick, sw = Math.max(0, 1 - (now - swingAt) / 380);
    st.rotation.x = -0.3 - Math.sin(sw * Math.PI) * 1.4;
    // shards of a broken pot
    for (const sh of potShards) { sh.v.y -= 900 * dt; sh.m.position.addScaledVector(sh.v, dt); sh.m.rotation.x += dt * 6; if (sh.m.position.y < 2) { sh.m.position.y = 2; sh.v.set(0, 0, 0); } }
    camT.set(0, 210, 0);
    return [new THREE.Vector3(0, 150, 470)];
  }
  function drawPottu(s, dt) {
    const g = groups.pottu, u = g.userData;
    const others = s.players.filter((p) => p.id !== myId);
    others.forEach((p, i) => { const o = ensureFig(p); place(o, -330 + i * 80, 170, -Math.PI / 2, dt); o.root.position.y = 0; });
    const me = s.players.find((p) => p.id === myId);
    if (me) { const o = ensureFig(me); place(o, 0, 120, Math.PI / 2, dt); o.root.position.y = 0; }
    camT.set(0, u.cy, u.z);
    return [new THREE.Vector3(0, 0, 520)];
  }

  function pottuToScreen(x, y) {
    const u = groups.pottu.userData;
    const v = new THREE.Vector3(u.cx + x * u.W / 2, u.cy + y * u.H / 2, u.z + 2).project(camera);
    const r = renderer.domElement.getBoundingClientRect();
    return [(v.x + 1) / 2 * r.width, (1 - v.y) / 2 * r.height];
  }

  // ---------------- HUD ----------------
  let hudKey = "", msgT = 0;
  function floatMsg(text, cls) { const m = $("#onMsg"); m.textContent = text; m.className = "on-msg show " + (cls || ""); clearTimeout(msgT); msgT = setTimeout(() => m.classList.remove("show"), 2200); }
  function updateHud(s) {
    const info = INFO[s.game] || {};
    const me = s.players.find((p) => p.id === myId);
    let title = "", sub = "";
    if (s.phase === "waiting") { title = "🎉 Onakkalikal"; sub = s.players.length < 2 ? "Waiting for one more player…" : `Starting in ${Math.ceil(s.startIn / 1000)}…`; }
    else if (s.phase === "results") { title = "🎉 Onam champion"; sub = `Next party in ${Math.ceil(s.nextIn / 1000)}s`; }
    else {
      title = `${info.em} ${info.name} <small lang="ml">${info.ml}</small>`;
      if (s.gs === "intro") sub = `Game ${s.round} of ${s.rounds.length} · ${info.how}`;
      else if (s.gs === "result") sub = "Points added!";
      else if (s.game === "vadam") sub = me ? (me.sd === "L" ? "You're on the LEFT team ⬅️ · tap tap tap!" : "You're on the RIGHT team ➡️ · tap tap tap!") : "";
      else if (s.game === "kasera") sub = me && me.out ? "You're out. Watch the others!" : s.ks === "music" ? `🎵 Music playing… ${s.chairs} chair${s.chairs === 1 ? "" : "s"} left` : s.ks === "scramble" ? "🛑 MUSIC STOPPED! SIT!" : "Someone is out…";
      else if (s.game === "uri") sub = "Listen to the bell 🔔 and swing when the pot is above you";
      else if (s.game === "pottu") sub = s.ps === "look" ? "👀 Remember where her forehead is…" : s.ps === "blind" ? (placed ? "Placed! Waiting for the others" : isTouch ? "Blindfolded! Drag to move, then PLACE" : "Blindfolded! Arrow keys or WASD to move, then PLACE (Space)") : "Let's see who got closest!";
    }
    $("#onTitle").innerHTML = title; $("#onSub").textContent = sub;
    $("#onBar").style.width = s.phase === "playing" && s.gs === "play" && s.left ? `${Math.min(100, s.left / ((s.game === "vadam" ? 25000 : s.game === "uri" ? 22000 : 15000)) * 100)}%` : "0%";
    // action button
    const btn = $("#onBtn");
    const canAct = s.phase === "playing" && s.gs === "play" && !(s.game === "kasera" && me && (me.out || me.ch >= 0)) && !(s.game === "pottu" && (s.ps !== "blind" || placed));
    btn.textContent = info.btn || "…"; btn.disabled = !canAct; btn.classList.toggle("ready", canAct);
    btn.classList.toggle("alarm", s.game === "kasera" && s.ks === "scramble" && canAct);
    // blindfold
    const blind = s.phase === "playing" && s.gs === "play" && ((s.game === "uri") || (s.game === "pottu" && s.ps === "blind" && !placed));
    $("#onBlind").classList.toggle("on", blind);
    $("#onBlind").classList.toggle("peek", s.game === "uri");
    const showCross = s.phase === "playing" && s.game === "pottu" && s.gs === "play" && s.ps === "look";
    $("#onCross").classList.toggle("hidden", !showCross);
    // scores
    const list = [...s.players].sort((a, b) => b.sc - a.sc);
    const key = list.map((p) => `${p.id}${p.sc}${p.g}${p.out}${p.h}`).join("|") + s.gs + s.game;
    if (key !== hudKey) {
      hudKey = key;
      $("#onScores").innerHTML = list.map((p, i) => `<li class="${p.id === myId ? "me" : ""} ${p.out && s.game === "kasera" ? "out" : ""}"><span>${i + 1}</span><i style="background:${p.c}"></i><b>${esc(p.n)}${p.b ? " 🤖" : ""}</b>${s.gs === "result" && p.g ? `<em>+${p.g}</em>` : ""}${s.game === "uri" && s.gs !== "intro" ? `<small>🏺${p.h}</small>` : ""}<strong>${p.sc}</strong></li>`).join("");
    }
    // final
    const res = $("#onResults");
    if (s.phase === "results" && s.results) {
      if (res.classList.contains("hidden")) {
        const r = s.results, mine = r.players.find((p) => p.id === myId), top = r.players[0];
        $("#onResTitle").textContent = top ? `🌼 ${top.id === myId ? "You are" : top.name + " is"} the Onam champion!` : "Onam over";
        $("#onResList").innerHTML = r.players.map((p) => `<li class="${p.id === myId ? "me" : ""}"><span>${["🥇", "🥈", "🥉"][p.place - 1] || p.place}</span><i style="background:${p.color}"></i><b>${esc(p.name)}</b><small>${p.score} points</small><em>+${p.coins} 🪙</em></li>`).join("");
        $("#onResMe").textContent = mine ? `You earned ${mine.coins} coins` : "";
        res.classList.remove("hidden");
        sfx(mine && mine.place === 1 ? "ladder" : "kill");
      }
      $("#onResNext").textContent = `Next party in ${Math.ceil(s.nextIn / 1000)}s`;
    } else res.classList.add("hidden");
  }

  // ---------------- actions ----------------
  function act() {
    const s = latest;
    if (!s || s.phase !== "playing" || s.gs !== "play") return;
    if (s.game === "vadam") { taps++; socket.emit("input", { tap: taps }); sfx("hop"); const b = $("#onBtn"); b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump"); }
    else if (s.game === "kasera") socket.emit("input", { sit: 1 });
    else if (s.game === "uri") { if (performance.now() - swingAt > 900) { swingAt = performance.now(); socket.emit("input", { swing: 1, ts: serverNow() }); sfx("hit"); } }
    else if (s.game === "pottu" && s.ps === "blind" && !placed) { placed = true; socket.emit("input", { pottu: cross.slice() }); sfx("coin"); }
  }
  $("#onBtn").addEventListener("pointerdown", (e) => { e.preventDefault(); act(); });
  // drag to move the pottu while blindfolded
  let drag = null;
  renderer.domElement.addEventListener("pointerdown", (e) => { if (latest && latest.game === "pottu") drag = [e.clientX, e.clientY]; else if (latest && latest.mode === "onam" && latest.game === "uri") act(); });
  addEventListener("pointermove", (e) => { if (!drag || !latest || latest.game !== "pottu" || placed) return; cross[0] += (e.clientX - drag[0]) / 220; cross[1] -= (e.clientY - drag[1]) / 220; drag = [e.clientX, e.clientY]; clampCross(); });
  addEventListener("pointerup", () => (drag = null));
  const clampCross = () => { cross[0] = Math.max(-1.1, Math.min(1.1, cross[0])); cross[1] = Math.max(-1.1, Math.min(1.1, cross[1])); };

  function handleEvents(s) {
    for (const e of s.events) {
      switch (e.type) {
        case "o_game": { const i = INFO[e.game]; announce(`${i.em} ${i.name}`, `Game ${e.round} of ${e.of} · ${i.how}`); hudKey = ""; break; }
        case "o_go": floatMsg("GO! 🎉", "good"); sfx("kill"); if (e.game === "pottu") { const me = s.players.find((p) => p.id === myId); cross = me && me.st ? me.st.slice() : [0, -0.5]; placed = false; for (const m of [...groups.pottu.userData.marks.children]) groups.pottu.userData.marks.remove(m); } break;
        case "o_result": { const mine = e.gains.find(([id]) => id === myId); floatMsg(mine ? `+${mine[1]} points for you!` : "No points this time", mine ? "good" : ""); break; }
        case "v_win": floatMsg(e.side ? `${e.side === "L" ? "⬅️ Left" : "Right ➡️"} team wins the vadamvali!` : "It's a draw!", "good"); break;
        case "k_music": sfx("music"); break;
        case "k_stop": sfx("die"); floatMsg("🛑 SIT!", "bad"); if (navigator.vibrate) navigator.vibrate(60); break;
        case "k_early": if (e.id === myId) floatMsg("Too early! The music is still playing 😅", "bad"); break;
        case "k_sit": if (e.id === myId) floatMsg(`🪑 Got a chair! (${e.ms} ms)`, "good"); break;
        case "k_out": { const nm = e.ids.map((id) => (s.players.find((p) => p.id === id) || {}).n).filter(Boolean); if (nm.length) floatMsg(e.ids.includes(myId) ? "No chair for you. You're out!" : `${nm.join(", ")} ${nm.length > 1 ? "are" : "is"} out!`, e.ids.includes(myId) ? "bad" : ""); break; }
        case "k_win": floatMsg(e.id === myId ? "🏆 You won Kasera kali!" : `🏆 ${(s.players.find((p) => p.id === e.id) || {}).n || ""} wins!`, "good"); break;
        case "u_swing": if (e.id === myId && !e.hit) floatMsg("Missed! 💨", ""); break;
        case "u_break": {
          sfx("boom");
          const p = s.players.find((q) => q.id === e.id);
          floatMsg(e.id === myId ? "💥 You broke the pot!" : `💥 ${p ? p.n : ""} broke the pot!`, e.id === myId ? "good" : "");
          const pot = groups.uri.userData.pot;
          for (let i = 0; i < 14; i++) {
            const m = new THREE.Mesh(new THREE.BoxGeometry(8, 3, 8), lambert(i % 3 ? "#b4552e" : ["#f7d02c", "#ff6a9a", "#7fd3ff"][i % 3]));
            m.position.copy(pot.position).add(new THREE.Vector3(0, 25, 0)); groups.uri.add(m);
            potShards.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 300, 150 + Math.random() * 200, (Math.random() - 0.5) * 300) });
          }
          setTimeout(() => { for (const sh of potShards.splice(0)) groups.uri.remove(sh.m); }, 1800);
          break;
        }
        case "p_blind": floatMsg("🙈 Blindfolded!", ""); break;
        case "p_reveal": {
          const u = groups.pottu.userData;
          marks = e.marks;
          for (const [id, x, y] of e.marks) {
            const p = s.players.find((q) => q.id === id); if (!p) continue;
            const dot = new THREE.Mesh(new THREE.CircleGeometry(7, 16), new THREE.MeshBasicMaterial({ color: p.c }));
            dot.position.set(u.cx + x * u.W / 2, u.cy + y * u.H / 2, u.z + 1); u.marks.add(dot);
            const lb = labelSprite(p.n, p.id === myId ? "#7ff3ff" : "#ffffff"); lb.scale.set(70, 17, 1); lb.position.set(dot.position.x, dot.position.y + 14, dot.position.z + 2); u.marks.add(lb);
          }
          const best = [...e.marks].sort((a, b) => a[3] - b[3])[0];
          if (best) { const p = s.players.find((q) => q.id === best[0]); floatMsg(`🔴 ${best[0] === myId ? "You were" : (p ? p.n : "") + " was"} closest!`, "good"); }
          break;
        }
        case "joined": pushFeed(`<b>${esc(e.name)}</b> <span class="dist">${esc(e.district)}</span> joined`, "info"); break;
        case "left": pushFeed(`<b>${esc(e.name)}</b> left`, "info"); break;
      }
    }
  }

  return {
    start(res) {
      if (!built) build();
      myId = res.id; latest = null; hudKey = ""; taps = 0; placed = false;
      for (const o of figs.values()) scene.remove(o.root);
      figs.clear();
      $("#onUi").classList.remove("hidden"); $("#onResults").classList.add("hidden");
      renderer.shadowMap.enabled = !isTouch;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.5 : 2));
    },
    stop() {
      $("#onUi").classList.add("hidden"); $("#onResults").classList.add("hidden"); $("#onBlind").classList.remove("on");
      for (const o of figs.values()) scene.remove(o.root);
      figs.clear(); latest = null;
    },
    snap(s) {
      const first = !latest;
      latest = s;
      if (first) s.events = s.events.filter((e) => e.type === "joined");
      handleEvents(s);
      const live = new Set(s.players.map((p) => p.id));
      for (const p of s.players) ensureFig(p);
      for (const [id, o] of figs) if (!live.has(id)) { scene.remove(o.root); figs.delete(id); }
      if (s.game !== lastGame) { lastGame = s.game; kWalk = 0; }
      updateHud(s);
    },
    roll() { act(); },
    key(code, down) {
      if (/^(Arrow|Key[WASD])/.test(code)) { if (down) held.add(code); else held.delete(code); }
    },
    frame(dt) {
      const now = performance.now();
      const s = latest;
      if (s) {
        for (const k of Object.keys(groups)) groups[k].visible = s.game === k && s.phase === "playing";
        // move the pottu with the keys
        if (s.game === "pottu" && s.ps === "blind" && !placed) {
          const sp = 0.55 * dt;
          if (held.has("ArrowLeft") || held.has("KeyA")) cross[0] -= sp;
          if (held.has("ArrowRight") || held.has("KeyD")) cross[0] += sp;
          if (held.has("ArrowUp") || held.has("KeyW")) cross[1] += sp;
          if (held.has("ArrowDown") || held.has("KeyS")) cross[1] -= sp;
          clampCross();
        }
        let off = [new THREE.Vector3(0, 380, 620)];
        if (s.phase === "playing" && s.game) off = { vadam: drawVadam, kasera: drawKasera, uri: drawUri, pottu: drawPottu }[s.game](s, dt, now);
        else {
          // between games: everyone stands around the pookalam
          s.players.forEach((p, i) => { const o = ensureFig(p), a = (i / s.players.length) * Math.PI * 2; place(o, Math.cos(a) * 230, Math.sin(a) * 230 - 260, -a + Math.PI, dt, 4); o.root.position.y = 0; o.fig.rotation.z = 0; });
          camT.set(0, 30, -200);
        }
        if (s.game === "pottu" && s.ps === "look") { const [x, y] = pottuToScreen(cross[0], cross[1]); const c = $("#onCross"); c.style.left = x + "px"; c.style.top = y + "px"; }
        const want = camT.clone().add(off[0]);
        camP.lerp(want, Math.min(1, dt * 2.5));
      }
      const aspect = renderer.domElement.clientWidth / Math.max(1, renderer.domElement.clientHeight);
      if (Math.abs(camera.aspect - aspect) > 0.001) { camera.aspect = aspect; camera.updateProjectionMatrix(); }
      camera.position.copy(camP); camera.lookAt(camT);
      renderer.render(scene, camera);
      void ease; void marks;
    },
  };
}
