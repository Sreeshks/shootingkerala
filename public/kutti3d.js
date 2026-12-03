// Kuttiyum Kolum: a village ground between paddy and palms. The batter pops the kutti out of the
// pit and strikes it; everyone else runs under it to catch. Timing is judged on the server from
// clock-synced taps; the batter's own pop and strike are shown at once, without waiting.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { tex, lambert, labelSprite } from "./board3d.js";
import { buildPerson } from "./person3d.js";

const SK = window.SK;
const { KUTTI } = SK;
const $ = (q) => document.querySelector(q);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const TEAM_EM = { T: "🥥", M: "🥭" }, TEAM_NAME = { T: "Team Thenga", M: "Team Manga" };
const FIG = 1.25;

export function createKutti({ renderer, sfx, pushFeed, announce, socket, isTouch, serverNow }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(52, 16 / 9, 5, 12000);
  let built = false, myId = null, latest = null, hudKey = "", msgT = 0;
  const figs = new Map();       // id -> { root, fig, kol, x, z, key, swing }
  let kutti, kuttiRest, arrow, landRing, goMark, pitMesh;
  const camPos = new THREE.Vector3(0, 220, -380), camLook = new THREE.Vector3(0, 40, 500);
  const local = { aim: 0, aimSent: 0, popAt: 0, popQ: 0, hitAt: 0, keys: new Set(), mvSent: "", lastLand: null };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  // ---------------- world ----------------
  function build() {
    built = true;
    scene.background = new THREE.Color("#cfe8f2");
    scene.fog = new THREE.Fog("#cfe8f2", 2600, 7000);
    scene.add(new THREE.HemisphereLight("#fff6e6", "#55703a", 1.35));
    const sun = new THREE.DirectionalLight("#ffe7c0", 2.0); sun.position.set(-700, 1100, -300); scene.add(sun);
    const grassTex = tex(256, 256, (g, w) => {
      g.fillStyle = "#6fa14a"; g.fillRect(0, 0, w, w);
      for (let i = 0; i < 1600; i++) { g.fillStyle = Math.random() < 0.5 ? "rgba(40,80,20,0.18)" : "rgba(200,230,140,0.14)"; g.fillRect(Math.random() * w, Math.random() * w, 2, 5); }
    }, [40, 40]);
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshLambertMaterial({ map: grassTex }));
    grass.rotation.x = -Math.PI / 2; scene.add(grass);
    // the worn earth round the pit, where everyone stands to bat
    const dirt = new THREE.Mesh(new THREE.CircleGeometry(230, 40), new THREE.MeshLambertMaterial({ map: tex(256, 256, (g, w) => { const grd = g.createRadialGradient(w / 2, w / 2, 10, w / 2, w / 2, w / 2); grd.addColorStop(0, "#b4794a"); grd.addColorStop(0.75, "#a87346"); grd.addColorStop(1, "rgba(111,161,74,1)"); g.fillStyle = grd; g.fillRect(0, 0, w, w); }) }));
    dirt.rotation.x = -Math.PI / 2; dirt.position.y = 0.5; scene.add(dirt);
    pitMesh = new THREE.Mesh(new THREE.CircleGeometry(1, 24), lambert("#3b2414")); pitMesh.scale.set(14, 34, 1); pitMesh.rotation.x = -Math.PI / 2; pitMesh.position.y = 0.8; scene.add(pitMesh);
    // distance rings every 5 kol, faint, so you can see how far it went
    for (let k = 5; k * KUTTI.KOL < KUTTI.FIELD_R; k += 5) {
      const r = k * KUTTI.KOL, ring = new THREE.Mesh(new THREE.RingGeometry(r - 3, r + 3, 96, 1, Math.PI / 2 - 1.1, 2.2), new THREE.MeshBasicMaterial({ color: "#f5f0d8", transparent: true, opacity: k % 10 ? 0.22 : 0.4, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.7; scene.add(ring);
      if (k % 10 === 0) { const l = labelSprite(`${k} kol`, "#fffbe8"); l.scale.set(90, 22, 1); l.position.set(0, 12, r); scene.add(l); }
    }
    // palms round the edge, a few tiled houses and a paddy strip behind
    let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const trunks = [], leaves = [];
    for (let i = 0; i < 70; i++) {
      const a = (i / 70) * Math.PI * 2 + rnd() * 0.05, r = KUTTI.FIELD_R + 150 + rnd() * 500, x = Math.sin(a) * r, z = Math.cos(a) * r, h = 300 + rnd() * 220, lean = (rnd() - 0.5) * 0.35;
      const t = new THREE.CylinderGeometry(7, 11, h, 6); t.translate(0, h / 2, 0); t.rotateZ(lean); t.translate(x, 0, z); trunks.push(t.toNonIndexed());
      for (let j = 0; j < 7; j++) { const l = new THREE.ConeGeometry(13, 150, 4); l.translate(0, 75, 0); l.rotateZ(-1.9); l.rotateY((j / 7) * Math.PI * 2 + rnd()); l.translate(x - Math.sin(lean) * h, Math.cos(lean) * h, z); leaves.push(l.toNonIndexed()); }
    }
    scene.add(new THREE.Mesh(mergeGeometries(trunks), lambert("#7a5a3a")));
    scene.add(new THREE.Mesh(mergeGeometries(leaves), lambert("#3f8a35", { flatShading: true })));
    for (const [x, z, ry] of [[-900, -700, 0.5], [700, -800, -0.4], [-2300, 900, 1.3], [2300, 600, -1.4], [-400, 2600, 3.0]]) {
      const h = new THREE.Group();
      const wall = new THREE.Mesh(new THREE.BoxGeometry(260, 130, 200), lambert("#efe3c6")); wall.position.y = 65; h.add(wall);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(220, 120, 4), lambert("#b4472e")); roof.position.y = 190; roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.8); h.add(roof);
      const door = new THREE.Mesh(new THREE.BoxGeometry(50, 90, 4), lambert("#6b4426")); door.position.set(0, 45, 101); h.add(door);
      h.position.set(x, 0, z); h.rotation.y = ry; scene.add(h);
    }
    // the kutti: a short stick sharpened at both ends; the kol: a long stick
    const kg = [new THREE.CylinderGeometry(2.6, 2.6, 18, 8), new THREE.ConeGeometry(2.6, 6, 8).translate(0, 12, 0), new THREE.ConeGeometry(2.6, 6, 8).rotateX(Math.PI).translate(0, -12, 0)];
    kutti = new THREE.Mesh(mergeGeometries(kg), lambert("#d8b07a")); kutti.rotation.z = Math.PI / 2; scene.add(kutti);
    kuttiRest = new THREE.Vector3(0, 4, 0);
    // aim arrow on the ground
    const ag = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.PlaneGeometry(10, 380), new THREE.MeshBasicMaterial({ color: "#fffbe8", transparent: true, opacity: 0.75, side: THREE.DoubleSide })); shaft.rotation.x = -Math.PI / 2; shaft.position.z = 230; ag.add(shaft);
    const head = new THREE.Mesh(new THREE.CircleGeometry(26, 3), new THREE.MeshBasicMaterial({ color: "#fffbe8", transparent: true, opacity: 0.85, side: THREE.DoubleSide })); head.rotation.x = -Math.PI / 2; head.rotation.z = Math.PI / 2; head.position.z = 430; ag.add(head);
    ag.position.y = 1.5; scene.add(ag); arrow = ag;
    landRing = new THREE.Mesh(new THREE.RingGeometry(KUTTI.CATCH_R - 8, KUTTI.CATCH_R, 40), new THREE.MeshBasicMaterial({ color: "#ffe066", transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    landRing.rotation.x = -Math.PI / 2; landRing.position.y = 2; scene.add(landRing); landRing.visible = false;
    goMark = new THREE.Mesh(new THREE.RingGeometry(10, 16, 20), new THREE.MeshBasicMaterial({ color: "#7ff3ff", transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    goMark.rotation.x = -Math.PI / 2; goMark.position.y = 2; scene.add(goMark); goMark.visible = false;
  }

  function figFor(p) {
    let o = figs.get(p.id);
    const key = `${p.o}|${p.gl}|${p.c}`;
    if (o && o.key === key) return o;
    if (o) scene.remove(o.root);
    const root = new THREE.Group(), fig = buildPerson(p.o, p.c, !!p.gl);
    fig.scale.setScalar(FIG); root.add(fig);
    const kol = new THREE.Group(); const stick = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3, 70, 8), lambert("#a8743f")); stick.position.y = -30; kol.add(stick);
    kol.position.set(8, 72, 14); kol.rotation.z = 0.4; fig.add(kol); kol.visible = false;
    const ring = new THREE.Mesh(new THREE.RingGeometry(20, 27, 24), new THREE.MeshBasicMaterial({ color: p.c, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = 1.2; root.add(ring);
    const lb = labelSprite(p.n, p.id === myId ? "#7ff3ff" : "#ffffff"); lb.scale.set(120, 30, 1); lb.position.y = 160; root.add(lb);
    scene.add(root);
    o = { root, fig, kol, lb, key, x: p.x, z: p.z, swing: 0, swingK: 0, face: 0 };
    figs.set(p.id, o);
    return o;
  }

  // ---------------- HUD ----------------
  function floatMsg(text, cls) { const m = $("#kkMsg"); m.textContent = text; m.className = "vl-msg show " + (cls || ""); clearTimeout(msgT); msgT = setTimeout(() => m.classList.remove("show"), 1900); }
  function judge(text, cls) { const j = $("#kkJudge"); j.textContent = text; j.className = "vl-judge " + cls; void j.offsetWidth; j.classList.add("pop"); }
  const nameOf = (s, id) => { const p = s.players.find((q) => q.id === id); return p ? p.n : "?"; };
  const amBatting = () => latest && latest.phase === "playing" && latest.bat === myId;

  function updateHud(s) {
    let top;
    const batter = s.players.find((p) => p.id === s.bat);
    if (s.phase === "waiting") top = s.players.length < 2 ? "Waiting for players…" : `Game starts in ${Math.ceil(s.startIn / 1000)}…`;
    else if (s.phase === "results") top = `Next game in ${Math.ceil(s.nextIn / 1000)}s`;
    else if (!batter) top = "…";
    else if (s.bat === myId) top = s.stage === "aim" ? "Your bat! Aim, then POP when the meter is high" : s.stage === "air" ? "Now ADI! Hit it in the air" : "Your bat";
    else top = `${batter.n} is batting · run under the kutti to catch it!`;
    $("#kkTop").textContent = top;
    const key = s.players.map((p) => `${p.id}:${p.sc}:${p.ct}`).join("|") + s.bat + s.hitNo + s.phase + s.inn;
    if (key !== hudKey) {
      hudKey = key;
      let teams = "";
      if (s.teams) { const sum = (t) => s.players.filter((p) => p.tm === t).reduce((a, p) => a + p.sc, 0); teams = `<div class="kk-teams"><span>${TEAM_EM.T} ${sum("T")}</span><span>${TEAM_EM.M} ${sum("M")}</span></div>`; }
      $("#kkBoard").innerHTML = `<div class="kk-inn">Innings ${Math.min(s.inn, s.of) || 0} / ${s.of || "-"}</div>` + teams + [...s.players].sort((a, b) => b.sc - a.sc).map((p) => `<div class="kk-row ${p.id === myId ? "me" : ""} ${p.id === s.bat ? "bat" : ""}"><i style="background:${p.c}"></i><b>${esc(p.n)}${p.b ? " 🤖" : ""}${p.tm ? " " + TEAM_EM[p.tm] : ""}</b><span>${p.id === s.bat && s.phase === "playing" ? "🏏".repeat(Math.max(0, KUTTI.HITS - s.hitNo)) : p.ct ? "🧤" + p.ct : ""}</span><em>${p.sc}</em></div>`).join("");
    }
    const bat = amBatting();
    document.body.classList.toggle("kk-batting", bat);
    const btn = $("#kkBtn");
    btn.textContent = s.stage === "air" || (local.popAt && !local.hitAt && serverNow() - local.popAt < KUTTI.air(local.popQ)) ? "💥 ADI!" : "🏏 POP";
    btn.classList.toggle("ready", bat && (s.stage === "aim" || s.stage === "air"));
    // results
    const res = $("#kkResults");
    if (s.phase === "results" && s.results) {
      if (res.classList.contains("hidden")) {
        const r = s.results, me = r.players.find((p) => p.id === myId);
        $("#kkResTitle").textContent = r.winnerTeam ? `${TEAM_EM[r.winnerTeam]} ${TEAM_NAME[r.winnerTeam]} wins!` : me && me.place === 1 ? "🏆 You win!" : `🏆 ${r.players[0].name} wins!`;
        $("#kkResList").innerHTML = r.players.map((p) => `<li class="${p.id === myId ? "me" : ""}"><span>${["🥇", "🥈", "🥉"][p.place - 1] || p.place}</span><i style="background:${p.color}"></i><b>${esc(p.name)}${p.team ? " " + TEAM_EM[p.team] : ""}</b><small>best ${p.best} kol${p.catches ? ` · ${p.catches} catch${p.catches > 1 ? "es" : ""}` : ""}</small><em>${p.score} kol</em></li>`).join("");
        $("#kkResMe").textContent = me ? `+${me.coins} 🪙` : "";
        res.classList.remove("hidden");
        sfx(me && me.place === 1 ? "ladder" : "kill");
      }
      $("#kkResNext").textContent = `Next game in ${Math.ceil(s.nextIn / 1000)}s`;
    } else res.classList.add("hidden");
  }

  // ---------------- input ----------------
  function act() {
    const s = latest;
    if (!s || !amBatting()) return;
    const ts = serverNow();
    if (s.stage === "aim" && !local.popAt && ts >= s.aimAt) {
      local.popAt = ts; local.popQ = KUTTI.meter(ts - s.aimAt); local.hitAt = 0;
      socket.emit("input", { aim: local.aim, pop: ts });
      judge(local.popQ > 0.85 ? "High pop!" : local.popQ > 0.5 ? "Pop" : "Low pop", local.popQ > 0.85 ? "good" : local.popQ > 0.5 ? "ok" : "bad");
      swing(myId, 0.6); sfx("thock");
    } else if (local.popAt && !local.hitAt && ts - local.popAt < KUTTI.air(local.popQ) + 100) {
      local.hitAt = ts;
      socket.emit("input", { hit: ts });
      const dt = ts - (local.popAt + KUTTI.sweet(local.popQ)), q = KUTTI.hitQ(dt);
      judge(q === 1 ? "PERFECT ADI!" : q > 0.5 ? "GOOD" : dt < 0 ? "Too early" : "Too late", q === 1 ? "good" : q > 0.5 ? "ok" : "bad");
      swing(myId, 1.3); sfx("thock", null, null, 1);
    }
    const b = $("#kkBtn"); b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump");
  }
  function swing(id, k) { const o = figs.get(id); if (o) { o.swing = performance.now(); o.swingK = k; } }
  function sendAim() { if (amBatting() && latest.stage === "aim" && !local.popAt) { const now = performance.now(); if (now - local.aimSent > 90) { local.aimSent = now; socket.emit("input", { aim: +local.aim.toFixed(3) }); } } }
  function sendMove() {
    if (!latest || latest.phase !== "playing" || amBatting()) return;
    const k = local.keys, x = (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0) - (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0), z = (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) - (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0);
    const sig = `${x},${z}`;
    if (sig !== local.mvSent) { local.mvSent = sig; socket.emit("input", { mv: [x, z] }); if (x || z) goMark.visible = false; }
  }
  $("#kkBtn").addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); act(); });
  let drag = null;
  const el = renderer.domElement;
  el.addEventListener("pointerdown", (e) => {
    if (!latest || latest.mode !== "kutti" || latest.phase !== "playing") return;
    if (amBatting()) { drag = { x: e.clientX, aim: local.aim }; return; }
    // fielder: run to the spot you tapped
    const r = el.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = new THREE.Vector3();
    if (ray.ray.intersectPlane(ground, hit)) { socket.emit("input", { go: [Math.round(hit.x), Math.round(hit.z)] }); goMark.position.set(hit.x, 2, hit.z); goMark.visible = true; local.mvSent = ""; }
  });
  addEventListener("pointermove", (e) => { if (!drag) return; local.aim = Math.max(-KUTTI.AIM, Math.min(KUTTI.AIM, drag.aim - ((e.clientX - drag.x) / Math.max(300, el.clientWidth)) * 2.2)); sendAim(); });
  addEventListener("pointerup", () => { drag = null; });

  return {
    start(res) {
      if (!built) build();
      myId = res.id; latest = null; hudKey = "";
      for (const o of figs.values()) scene.remove(o.root);
      figs.clear();
      Object.assign(local, { aim: 0, popAt: 0, hitAt: 0, lastLand: null }); local.keys.clear();
      $("#kkUi").classList.remove("hidden"); $("#kkResults").classList.add("hidden");
      renderer.shadowMap.enabled = false;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.5 : 2));
    },
    stop() { $("#kkUi").classList.add("hidden"); document.body.classList.remove("kk-batting"); for (const o of figs.values()) scene.remove(o.root); figs.clear(); latest = null; },
    snap(s) {
      const first = !latest, prev = latest;
      latest = s;
      const ids = new Set(s.players.map((p) => p.id));
      for (const [id, o] of figs) if (!ids.has(id)) { scene.remove(o.root); figs.delete(id); }
      for (const p of s.players) figFor(p);
      // a new aim (new strike or new batter) clears my local pop/strike
      if (!prev || prev.aimAt !== s.aimAt || prev.bat !== s.bat) { local.popAt = 0; local.hitAt = 0; if (s.bat === myId && (!prev || prev.bat !== myId)) local.aim = 0; }
      for (const e of s.events) {
        if (first && e.type !== "joined") continue;
        if (e.type === "k_bat") {
          local.lastLand = null;
          if (e.id === myId) { announce("🏏 Your bat!", isTouch ? "Drag to aim, POP when the meter is high, then ADI in the air" : "A/D or drag to aim · Space to POP, Space again to ADI"); sfx("whistle"); }
          else floatMsg(`🏏 ${nameOf(s, e.id)} to bat`, "");
        } else if (e.type === "k_pop" && e.id !== myId) { swing(e.id, 0.6); sfx("thock"); }
        else if (e.type === "k_hit") {
          if (e.id !== myId) { swing(e.id, 1.3); sfx("thock", null, null, 1); }
          if (e.id !== myId && s.bat !== myId) floatMsg(e.q === 1 ? "💥 Big hit! Run!" : "Run under it!", "");
        } else if (e.type === "k_land") { local.lastLand = [e.lx, e.lz]; floatMsg(`${e.id === myId ? "You" : nameOf(s, e.id)}: ${e.kols} kol!`, e.id === myId ? "good" : ""); if (e.id === myId) sfx("ladder"); }
        else if (e.type === "k_out") { local.lastLand = [e.lx, e.lz]; floatMsg(e.by === myId ? "🧤 You caught it! +5" : `🧤 Caught by ${nameOf(s, e.by)}! ${e.id === myId ? "You're out" : nameOf(s, e.id) + " is out"}`, e.by === myId ? "good" : ""); sfx(e.by === myId ? "ladder" : "snake"); }
        else if (e.type === "k_miss") { floatMsg(`${e.id === myId ? "You" : nameOf(s, e.id)} missed!`, ""); }
        else if (e.type === "game_start") announce("🏏 Kuttiyum Kolum", "Bat: pop the kutti up, then hit it far. Field: run under it to catch!");
        else if (e.type === "joined") pushFeed(`<b>${esc(e.name)}</b> <span class="dist">${esc(e.district)}</span> joined`, "info");
        else if (e.type === "left") pushFeed(`<b>${esc(e.name)}</b> left`, "info");
      }
      updateHud(s);
    },
    roll() { act(); },
    key(code, down) {
      if (down) local.keys.add(code); else local.keys.delete(code);
      if (amBatting()) return;
      sendMove();
    },
    frame(dt) {
      const now = performance.now(), s = latest;
      if (s && built) {
        const sn = serverNow();
        const bat = amBatting();
        // batter aims with the keys
        if (bat && s.stage === "aim" && !local.popAt) {
          const k = local.keys, d = (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0) - (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0);
          if (d) { local.aim = Math.max(-KUTTI.AIM, Math.min(KUTTI.AIM, local.aim + d * dt * 0.9)); sendAim(); }
        }
        const aim = bat ? local.aim : s.aim;
        // people: glide to their reported spots, face where they're going
        for (const p of s.players) {
          const o = figs.get(p.id); if (!o) continue;
          const isBat = p.id === s.bat && s.phase === "playing";
          const tx = isBat ? -38 : p.x, tz = isBat ? -26 : p.z;
          const dx = tx - o.x, dz = tz - o.z, moving = Math.hypot(dx, dz) > 4;
          o.x += dx * Math.min(1, dt * 8); o.z += dz * Math.min(1, dt * 8);
          o.root.position.set(o.x, moving ? Math.abs(Math.sin(now / 90)) * 6 : 0, o.z);
          let face = isBat ? Math.atan2(-Math.cos(aim), Math.sin(aim)) + 0.9 : moving ? Math.atan2(-dz, dx) : Math.atan2(o.z, -o.x);
          if (!isBat && s.stage === "fly" && s.fly) face = Math.atan2(-(s.fly.lz - o.z), s.fly.lx - o.x);
          let df = face - o.face; while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2;
          o.face += df * Math.min(1, dt * 10); o.root.rotation.y = o.face;
          o.kol.visible = isBat;
          o.lb.visible = !(isBat && p.id === myId);
          const sk = Math.max(0, 1 - (now - o.swing) / 380);
          o.kol.rotation.z = 0.4 + Math.sin(sk * Math.PI) * 1.6 * o.swingK;
          o.kol.rotation.x = -Math.sin(sk * Math.PI) * 0.6 * o.swingK;
        }
        // the kutti: resting on the pit, popping up, flying, or lying where it fell
        const popAt = bat && local.popAt ? local.popAt : s.popAt, popQ = bat && local.popAt ? local.popQ : s.popQ;
        kutti.rotation.set(0, 0, Math.PI / 2);
        landRing.visible = false;
        if (s.phase !== "playing" || s.stage === "aim" || (!s.stage)) {
          if (bat && local.popAt) { const u = (sn - local.popAt) / KUTTI.air(local.popQ); if (u < 1) { kutti.position.set(0, 4 + (40 + 70 * local.popQ) * 4 * u * (1 - u), 0); kutti.rotation.x = u * 9; } else kutti.position.copy(kuttiRest); }
          else kutti.position.copy(kuttiRest);
          kutti.rotation.y = -aim;
        } else if (s.stage === "air") {
          const u = Math.min(1, Math.max(0, (sn - popAt) / KUTTI.air(popQ)));
          kutti.position.set(0, 4 + (40 + 70 * popQ) * 4 * u * (1 - u), 0); kutti.rotation.x = u * 9;
        } else if (s.stage === "fly" && s.fly) {
          const f = s.fly, u = Math.min(1, Math.max(0, (sn - f.at) / f.F)), [x, y, z] = KUTTI.at(f.lx, f.lz, f.d, u);
          kutti.position.set(x, y, z); kutti.rotation.x = u * 30; kutti.rotation.y = u * 11;
          landRing.visible = true; landRing.position.set(f.lx, 2, f.lz); landRing.scale.setScalar(1 + (1 - u) * 1.5); landRing.material.opacity = 0.5 + u * 0.45;
        } else if (s.stage === "pause" && local.lastLand) kutti.position.set(local.lastLand[0], 3, local.lastLand[1]);
        arrow.visible = s.phase === "playing" && s.stage === "aim";
        arrow.rotation.y = aim;
        // HUD: power meter while aiming, then the strike ring while it's in the air
        const meter = $("#kkMeter"), ring = $("#kkRing");
        if (bat && s.stage === "aim" && !local.popAt && sn >= s.aimAt) { meter.classList.add("on"); meter.style.setProperty("--m", KUTTI.meter(sn - s.aimAt).toFixed(3)); }
        else if (!(bat && local.popAt && !local.hitAt)) meter.classList.remove("on");
        if (bat && local.popAt && !local.hitAt) {
          const t = sn - local.popAt, sw = KUTTI.sweet(local.popQ), u = Math.min(1.4, t / sw);
          if (t < KUTTI.air(local.popQ)) { ring.style.opacity = 1; ring.style.transform = `translate(-50%, 50%) scale(${Math.max(0.6, 2.2 - u * 1.2)})`; } else ring.style.opacity = 0;
        } else ring.style.opacity = 0;
        if (bat) $("#kkBtn").textContent = local.popAt && !local.hitAt && sn - local.popAt < KUTTI.air(local.popQ) ? "💥 ADI!" : "🏏 POP";
        // camera: close behind the pit while batting, then it follows the kutti out; fielders get the wide view
        const me = figs.get(myId);
        if (s.stage === "fly" && s.fly) {
          const kp = kutti.position;
          camLook.lerp(new THREE.Vector3(kp.x, Math.min(kp.y, 200), kp.z), Math.min(1, dt * 4));
          camPos.lerp(new THREE.Vector3(kp.x * 0.45, 430 + s.fly.d * 0.12, kp.z * 0.45 - 520), Math.min(1, dt * 2.5));
        } else if (bat || s.phase !== "playing") {
          camLook.lerp(new THREE.Vector3(Math.sin(aim) * 700, 0, Math.cos(aim) * 700), Math.min(1, dt * 4));
          camPos.lerp(new THREE.Vector3(-Math.sin(aim) * 430 + 70, 330, -Math.cos(aim) * 430), Math.min(1, dt * 3));
        } else {
          const mx = me ? me.x : 0, mz = me ? me.z : 600;
          camLook.lerp(new THREE.Vector3(mx * 0.6, 0, Math.max(300, mz * 0.7 + 200)), Math.min(1, dt * 3));
          camPos.lerp(new THREE.Vector3(mx * 0.35, 720, Math.min(mz, 900) * 0.35 - 620), Math.min(1, dt * 2.5));
        }
        camera.position.copy(camPos); camera.lookAt(camLook);
      }
      const aspect = renderer.domElement.clientWidth / Math.max(1, renderer.domElement.clientHeight);
      if (Math.abs(camera.aspect - aspect) > 0.001) { camera.aspect = aspect; camera.updateProjectionMatrix(); }
      renderer.render(scene, camera);
    },
  };
}
