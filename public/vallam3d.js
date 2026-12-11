// Vallamkali: long black chundan vallams racing on the Punnamada backwaters, palms and a cheering
// crowd on the banks, a pavilion at the finish. Tap on the chenda beat; the ring shows when.
// The beat comes from a shared schedule and the server clock, so every phone hears the same drum.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { tex, lambert, labelSprite } from "./board3d.js";

const SK = window.SK;
const { VALLAM } = SK;
const LANE = 120, SCALE = 4;            // world units per metre of race
const $ = (q) => document.querySelector(q);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const laneZ = (i, n) => (i - (n - 1) / 2) * LANE;

export function createVallam({ renderer, sfx, pushFeed, announce, socket, isTouch, serverNow }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, 5, 9000);
  let built = false, myId = null, latest = null, water, waterTex;
  const boats = [];          // { root, oars:[], flag, label, x, stroke }
  let lastBeat = -1, nextBeatShown = 0, combo = 0, msgT = 0, hudKey = "", camX = 0;
  const judged = new Set();

  // ---------------- world ----------------
  function build() {
    built = true;
    scene.background = new THREE.Color("#bfe3f0");
    scene.fog = new THREE.Fog("#bfe3f0", 1800, 6500);
    scene.add(new THREE.HemisphereLight("#f4fbff", "#4f7f3c", 1.3));
    const sun = new THREE.DirectionalLight("#fff1d6", 2.0); sun.position.set(-600, 900, 500); scene.add(sun);
    // water with drifting ripples
    waterTex = tex(256, 256, (g, w) => {
      g.fillStyle = "#3f8f8a"; g.fillRect(0, 0, w, w);
      for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(255,255,255,${0.05 + Math.random() * 0.12})`; g.lineWidth = 1.5; const x = Math.random() * w, y = Math.random() * w, l = 8 + Math.random() * 22; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 3, x + l, y); g.stroke(); }
    }, [60, 8]);
    water = new THREE.Mesh(new THREE.PlaneGeometry(VALLAM.LEN * SCALE + 4000, 1400), new THREE.MeshPhongMaterial({ map: waterTex, shininess: 80, specular: "#88c8d8" }));
    water.rotation.x = -Math.PI / 2; water.position.set(VALLAM.LEN * SCALE / 2, 0, 0); scene.add(water);
    // banks, palms and the crowd
    const L = VALLAM.LEN * SCALE + 4000;
    for (const side of [-1, 1]) {
      const bank = new THREE.Mesh(new THREE.BoxGeometry(L, 30, 1200), lambert("#5f9a48")); bank.position.set(VALLAM.LEN * SCALE / 2, 5, side * 1300); scene.add(bank);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(L, 24, 30), lambert("#8a6a44")); edge.position.set(VALLAM.LEN * SCALE / 2, 4, side * 705); scene.add(edge);
    }
    const trunks = [], leaves = [];
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let x = -1500; x < VALLAM.LEN * SCALE + 2000; x += 140 + rnd() * 120) for (const side of [-1, 1]) {
      const z = side * (760 + rnd() * 380), h = 260 + rnd() * 200, lean = (rnd() - 0.5) * 0.4;
      const t = new THREE.CylinderGeometry(6, 10, h, 6); t.translate(0, h / 2, 0); t.rotateX(lean * side); t.translate(x, 0, z); trunks.push(t.toNonIndexed());
      for (let j = 0; j < 6; j++) { const l = new THREE.ConeGeometry(12, 130, 4); l.translate(0, 65, 0); l.rotateZ(-1.9); l.rotateY((j / 6) * Math.PI * 2 + rnd()); l.translate(x, Math.cos(lean) * h, z + Math.sin(lean * side) * h * side); leaves.push(l.toNonIndexed()); }
    }
    scene.add(new THREE.Mesh(mergeGeometries(trunks), lambert("#7a5a3a")));
    scene.add(new THREE.Mesh(mergeGeometries(leaves), lambert("#3f8a35", { flatShading: true })));
    // crowd: little people along both banks, cheering
    const crowdGeo = new THREE.BoxGeometry(10, 26, 10); crowdGeo.translate(0, 13, 0);
    const n = 900;
    const crowd = new THREE.InstancedMesh(crowdGeo, new THREE.MeshLambertMaterial({ color: "#ffffff" }), n);
    const m = new THREE.Matrix4(), c = new THREE.Color(), cols = ["#ffffff", "#f2c12e", "#d62839", "#2f7fd0", "#2f9e5b", "#f08a24", "#e6e0d0"];
    const spots = [];
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1, x = -200 + rnd() * (VALLAM.LEN * SCALE + 600), z = side * (730 + rnd() * 70);
      spots.push([x, z, rnd() * 6]);
      m.makeTranslation(x, 16, z); crowd.setMatrixAt(i, m); crowd.setColorAt(i, c.set(cols[i % cols.length]));
    }
    crowd.userData.spots = spots; scene.add(crowd); scene.userData.crowd = crowd;
    // start and finish gates
    for (const [x, text, col] of [[0, "START", "#ffffff"], [VALLAM.LEN * SCALE, "FINISH · NEHRU TROPHY 🏆", "#e6bf5a"]]) {
      for (const side of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 220, 8), lambert("#6b4426")); p.position.set(x, 110, side * 300); scene.add(p); }
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(600, 56), new THREE.MeshBasicMaterial({ map: tex(1024, 96, (g, w, h) => { g.fillStyle = "#b4472e"; g.fillRect(0, 0, w, h); g.fillStyle = col; g.font = "800 60px 'Baloo Chettan 2', sans-serif"; g.textAlign = "center"; g.fillText(text, w / 2, 70); }), side: THREE.DoubleSide }));
      banner.position.set(x, 200, 0); banner.rotation.y = -Math.PI / 2; scene.add(banner);
    }
    // the pavilion at the finish
    const pav = new THREE.Group();
    const floor = new THREE.Mesh(new THREE.BoxGeometry(360, 60, 160), lambert("#f1e6cf")); floor.position.y = 30; pav.add(floor);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(240, 90, 4), lambert("#a8452c")); roof.position.y = 190; roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.5); pav.add(roof);
    for (const [x, z] of [[-160, -60], [160, -60], [-160, 60], [160, 60]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 100, 8), lambert("#f7f1e1")); p.position.set(x, 110, z); pav.add(p); }
    pav.position.set(VALLAM.LEN * SCALE + 60, 0, -820); scene.add(pav);
    // distance buoys every 100 m
    for (let mtr = 100; mtr < VALLAM.LEN; mtr += 100) for (const k of [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(6, 8, 6), lambert(mtr % 500 ? "#f08a24" : "#ffffff")); b.position.set(mtr * SCALE, 3, k * LANE); scene.add(b);
    }
  }

  // a chundan vallam: long, low and black, with its stern rising high like a snake's hood
  function buildBoat(color, name) {
    const g = new THREE.Group();
    const hull = new THREE.BoxGeometry(400, 14, 22, 60, 1, 1);
    const pos = hull.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const u = (v.x + 200) / 400;                        // 0 stern .. 1 bow
      const w = Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, u * 0.96 + 0.02))), 0.45);
      v.z *= w;
      if (u < 0.16) v.y += Math.pow((0.16 - u) / 0.16, 2.2) * 150; // tall stern
      if (u > 0.92) v.y += Math.pow((u - 0.92) / 0.08, 2) * 14;    // little lift at the bow
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    hull.computeVertexNormals();
    const h = new THREE.Mesh(hull, new THREE.MeshPhongMaterial({ color: "#1d1410", shininess: 70, specular: "#665544" })); h.position.y = 6; g.add(h);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(330, 2, 24), lambert("#e6bf5a")); trim.position.set(20, 13, 0); trim.scale.set(1, 1, 0.9); g.add(trim);
    // rowers sit in two rows; oars dip on every stroke
    const rowers = [], oars = [];
    const bodyM = lambert(color), headM = lambert("#8d5a3b"), oarM = lambert("#c9a86a");
    for (let k = 0; k < 14; k++) for (const s of [-1, 1]) {
      const x = -120 + k * 18;
      const body = new THREE.Mesh(new THREE.BoxGeometry(7, 14, 7), bodyM); body.position.set(x, 20, s * 6); g.add(body); rowers.push(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(3.6, 8, 6), headM); head.position.set(x, 30, s * 6); g.add(head);
      const oar = new THREE.Group(); const stick = new THREE.Mesh(new THREE.BoxGeometry(2, 34, 2), oarM); stick.position.y = -14; oar.add(stick);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(6, 9, 1.5), oarM); blade.position.y = -30; oar.add(blade);
      oar.position.set(x + 3, 24, s * 13); oar.userData.s = s; g.add(oar); oars.push(oar);
    }
    // the leader standing at the stern with the flag
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(40, 26), new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }));
    flag.position.set(-190, 190, 0); flag.geometry.translate(20, 0, 0); g.add(flag);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 60, 6), lambert("#6b4426")); pole.position.set(-192, 175, 0); g.add(pole);
    const label = labelSprite(name.split(" ")[0], "#ffffff"); label.scale.set(100, 25, 1); label.position.set(60, 70, 0); g.add(label);
    scene.add(g);
    return { root: g, oars, rowers, flag, label, x: 0, stroke: 0 };
  }

  // ---------------- HUD ----------------
  function floatMsg(text, cls) { const m = $("#vlMsg"); m.textContent = text; m.className = "vl-msg show " + (cls || ""); clearTimeout(msgT); msgT = setTimeout(() => m.classList.remove("show"), 1600); }
  function judge(text, cls) { const j = $("#vlJudge"); j.textContent = text; j.className = "vl-judge " + cls; void j.offsetWidth; j.classList.add("pop"); }
  function myBoat(s) { const me = s && s.players.find((p) => p.id === myId); return me ? me.bt : 0; }

  function updateHud(s) {
    const n = s.boats.length, mb = myBoat(s), info = VALLAM.BOATS[mb];
    let top;
    if (s.phase === "waiting") top = s.players.length < 2 ? "Waiting for another crew…" : `Race starts in ${Math.ceil(s.startIn / 1000)}…`;
    else if (s.phase === "count") top = "Get ready!";
    else if (s.phase === "results") top = `Next race in ${Math.ceil(s.nextIn / 1000)}s`;
    else top = `${info ? info.name : ""} · tap on the beat!`;
    $("#vlTop").innerHTML = `<i style="background:${info ? info.color : "#999"}"></i>${esc(top)}`;
    // race map: each boat's progress
    const key = s.boats.map((b) => `${b[0]}:${Math.round(b[1] / 10)}:${b[3]}`).join("|") + s.phase;
    if (key !== hudKey) {
      hudKey = key;
      $("#vlTrack").innerHTML = s.boats.map((b) => { const B = VALLAM.BOATS[b[0]]; return `<div class="vl-lane ${b[0] === mb ? "me" : ""}"><span style="left:${(b[1] / VALLAM.LEN) * 100}%;background:${B.color}">🚣</span><small style="left:auto;right:6px">${esc(B.name.split(" ")[0])}${b[3] ? ` · ${["🥇", "🥈", "🥉", "4th"][b[4] - 1]}` : ""}</small></div>`; }).join("");
    }
    const mbb = s.boats.find((b) => b[0] === mb);
    $("#vlSync").textContent = mbb ? `Crew sync ${Math.round(mbb[5] * 100)}% · ${Math.round(mbb[2] * 3.6)} km/h` : "";
    const crew = s.players.filter((p) => p.bt === mb);
    $("#vlCrew").innerHTML = crew.map((p) => `<span class="${p.id === myId ? "me" : ""}">${esc(p.n)}${p.b ? " 🤖" : ""} <b>${p.cb > 2 ? "🔥" + p.cb : ""}</b></span>`).join("");
    $("#vlBtn").classList.toggle("ready", s.phase === "race");
    // results
    const res = $("#vlResults");
    if (s.phase === "results" && s.results) {
      if (res.classList.contains("hidden")) {
        const r = s.results, mine = r.boats.find((b) => b.i === mb), me = mine && mine.crew.find((c) => c.id === myId);
        const winner = VALLAM.BOATS[r.boats[0].i];
        $("#vlResTitle").textContent = mine && mine.place === 1 ? `🏆 Your ${VALLAM.BOATS[mb].name} wins the Nehru Trophy!` : `🏆 ${winner.name} wins!`;
        $("#vlResList").innerHTML = r.boats.map((b) => { const B = VALLAM.BOATS[b.i]; return `<li class="${b.i === mb ? "me" : ""}"><span>${["🥇", "🥈", "🥉"][b.place - 1] || b.place}</span><i style="background:${B.color}"></i><b>${esc(B.name)}</b><small>${b.ms ? (b.ms / 1000).toFixed(1) + " s" : b.pos + " m"} · ${b.crew.map((c) => esc(c.name)).join(", ")}</small><em>${b.crew.some((c) => c.id === myId) && me ? "+" + me.coins + " 🪙" : ""}</em></li>`; }).join("");
        $("#vlResMe").textContent = me ? `Your strokes: ${me.pf} perfect · ${me.gd} good · ${me.ms} missed · best streak ${me.best}` : "";
        res.classList.remove("hidden");
        sfx(mine && mine.place === 1 ? "ladder" : "kill");
      }
      $("#vlResNext").textContent = `Next race in ${Math.ceil(s.nextIn / 1000)}s`;
    } else res.classList.add("hidden");
  }

  // ---------------- tapping ----------------
  function tap() {
    if (!latest || latest.phase !== "race") return;
    const ts = serverNow();
    socket.emit("input", { tap: ts });
    // instant feedback, judged the same way the server will
    const t = ts - latest.start, i = VALLAM.beatNear(t), q = VALLAM.quality(t - VALLAM.beatAt(i));
    if (judged.has(i)) { judge("SPLASH!", "bad"); combo = 0; return; }
    judged.add(i);
    if (q === 1) { combo++; judge(combo > 2 ? `PERFECT ×${combo}` : "PERFECT!", "good"); }
    else if (q > 0) { combo++; judge("GOOD", "ok"); }
    else { combo = 0; judge("MISS", "bad"); }
    const b = $("#vlBtn"); b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump");
    sfx("hop");
  }
  $("#vlBtn").addEventListener("pointerdown", (e) => { e.preventDefault(); tap(); });
  renderer.domElement.addEventListener("pointerdown", () => { if (latest && latest.mode === "vallam") tap(); });

  return {
    start(res) {
      if (!built) build();
      myId = res.id; latest = null; hudKey = ""; lastBeat = -1; combo = 0; judged.clear();
      for (const b of boats) scene.remove(b.root);
      boats.length = 0;
      $("#vlUi").classList.remove("hidden"); $("#vlResults").classList.add("hidden");
      renderer.shadowMap.enabled = false;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.25 : 2));
    },
    stop() { $("#vlUi").classList.add("hidden"); for (const b of boats) scene.remove(b.root); boats.length = 0; latest = null; },
    snap(s) {
      const first = !latest;
      latest = s;
      const n = Math.max(2, s.boats.length || 4);
      while (boats.length < s.boats.length) { const i = boats.length, B = VALLAM.BOATS[i]; boats.push(buildBoat(B.color, B.name)); }
      boats.forEach((b, i) => { b.root.position.z = laneZ(i, n); b.root.visible = i < s.boats.length; b.label.material.color.set(i === myBoat(s) ? "#7ff3ff" : "#ffffff"); });
      for (const e of s.events) {
        if (first && e.type !== "joined") continue;
        if (e.type === "v_stroke") { const b = boats[e.b]; if (b) { b.stroke = performance.now(); b.power = e.pw; } if (e.b === myBoat(s) && e.all) floatMsg("ഒരുമിച്ച്! Together! 💪", "good"); }
        else if (e.type === "v_count") { judged.clear(); combo = 0; announce("🚣 Vallamkali", "Tap THUZHA on every drum beat. Together is faster!"); }
        else if (e.type === "v_go") { floatMsg("GO! 🚣", "good"); sfx("kill"); }
        else if (e.type === "v_faster") { floatMsg(e.stage === 1 ? "🥁 Faster! വേഗം കൂട്ട്!" : "🥁 Full speed! ആഞ്ഞുപിടിച്ചോ!", "good"); }
        else if (e.type === "v_finish") { const B = VALLAM.BOATS[e.b]; floatMsg(`🏁 ${B.name} finished ${["1st", "2nd", "3rd", "4th"][e.place - 1]}!`, e.b === myBoat(s) ? "good" : ""); if (e.b === myBoat(s)) sfx("ladder"); }
        else if (e.type === "joined") pushFeed(`<b>${esc(e.name)}</b> <span class="dist">${esc(e.district)}</span> joined`, "info");
        else if (e.type === "left") pushFeed(`<b>${esc(e.name)}</b> left`, "info");
      }
      updateHud(s);
    },
    roll() { tap(); },
    key() {},
    frame(dt) {
      const now = performance.now();
      const s = latest;
      if (s && built) {
        const n = Math.max(2, s.boats.length);
        // boats glide to their reported positions
        for (const [i, pos, v] of s.boats) {
          const b = boats[i]; if (!b) continue;
          const target = pos * SCALE + v * SCALE * 0.06;
          b.x += (target - b.x) * Math.min(1, dt * 6);
          b.root.position.x = b.x;
          b.root.position.y = Math.sin(now / 400 + i) * 1.5;
          const k = Math.max(0, 1 - (now - b.stroke) / 450);
          for (const o of b.oars) o.rotation.z = -0.9 + Math.sin(k * Math.PI) * 1.4 * (0.4 + (b.power || 0) * 0.6);
          b.flag.rotation.y = Math.sin(now / 200 + i) * 0.4;
          b.root.position.z = laneZ(i, n);
        }
        // the chenda: a thump on every beat, and the ring that shows when to tap
        const t = serverNow() - s.start;
        const ring = $("#vlRing");
        if (s.phase === "race" || s.phase === "count") {
          const i = Math.max(0, VALLAM.beatNear(t)), nb = VALLAM.beatAt(i) >= t ? i : i + 1;
          const prev = VALLAM.beatAt(nb - 1), next = VALLAM.beatAt(nb), u = Math.min(1, Math.max(0, (t - prev) / Math.max(1, next - prev)));
          ring.style.transform = `translate(-50%, 50%) scale(${2.2 - u * 1.2})`;
          ring.style.opacity = s.phase === "race" ? 0.35 + u * 0.65 : 0.3;
          if (t >= 0 && VALLAM.beatNear(t) !== lastBeat && Math.abs(t - VALLAM.beatAt(VALLAM.beatNear(t))) < 40) { lastBeat = VALLAM.beatNear(t); sfx("drum"); $("#vlBtn").classList.add("beat"); setTimeout(() => $("#vlBtn").classList.remove("beat"), 120); }
          nextBeatShown = nb;
        } else ring.style.opacity = 0;
        // the crowd jumps
        const crowd = scene.userData.crowd;
        if (crowd && s.phase === "race") {
          const m = new THREE.Matrix4(), sp = crowd.userData.spots, cam = camX;
          for (let i = 0; i < sp.length; i++) { const [x, z, ph] = sp[i]; if (Math.abs(x - cam) > 1800) continue; m.makeTranslation(x, 16 + Math.abs(Math.sin(now / 180 + ph)) * 8, z); crowd.setMatrixAt(i, m); }
          crowd.instanceMatrix.needsUpdate = true;
        }
        waterTex.offset.x -= dt * 0.02;
        // camera rides beside your boat
        const mb = boats[myBoat(s)];
        const fx = mb ? mb.x : 0;
        camX += (fx - camX) * Math.min(1, dt * 3);
        const z = mb ? mb.root.position.z : 0;
        camera.position.set(camX - 380, 230, z + 520);
        camera.lookAt(camX + 260, 20, z * 0.6);
      }
      const aspect = renderer.domElement.clientWidth / Math.max(1, renderer.domElement.clientHeight);
      if (Math.abs(camera.aspect - aspect) > 0.001) { camera.aspect = aspect; camera.updateProjectionMatrix(); }
      renderer.render(scene, camera);
      void nextBeatShown;
    },
  };
}
