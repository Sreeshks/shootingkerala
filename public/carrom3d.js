// Carrom on a real-looking board on a table in the courtyard. Slide the striker along your line,
// pull back from it like a catapult and let go. Every shot is replayed with the same physics the
// server used, so the coins move exactly the same on every phone.
import * as THREE from "three";
import { tex, lambert, setupScene, buildCourtyard } from "./board3d.js";

const SK = window.SK;
const { CARROM } = SK;
const TOP = 78;            // board surface height
const $ = (q) => document.querySelector(q);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const SIDE = { w: "⚪ White", b: "⚫ Black" }, TEAM_EM = { T: "🥥", M: "🥭" };

export function createCarrom({ renderer, sfx, pushFeed, announce, socket, isTouch }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 5, 6000);
  const board = new THREE.Group();
  let built = false, myId = null, latest = null, mySeat = 0;
  const meshes = new Map();    // piece id -> mesh
  let sim = null;              // { ps, steps, done, acc, e }
  const queue = [];
  let hudKey = "", lastTurn = null, msgT = 0;
  // my aiming
  const aim = { sx: 0, ang: 0, pow: 0, mode: null, sentAt: 0 };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TOP - 3);
  let aimLine, powerRing, ghost;

  function build() {
    built = true;
    setupScene(scene, isTouch);
    buildCourtyard(scene, new THREE.Vector3(-560, 0, -420));
    scene.add(board);
    const H = CARROM.HALF;
    // playing surface
    const surf = tex(1024, 1024, (g, w) => {
      const k = w / (2 * H), P = (v) => (v + H) * k;
      g.fillStyle = "#ecd09a"; g.fillRect(0, 0, w, w);
      for (let i = 0; i < 140; i++) { g.strokeStyle = `rgba(150,100,50,${0.04 + Math.random() * 0.05})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); const y = Math.random() * w; g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 10, w * 0.6, y - 10, w, y + 5); g.stroke(); }
      g.strokeStyle = "#2b1d12"; g.lineWidth = 3;
      // base lines with red end circles, on all four sides
      for (let s = 0; s < 4; s++) {
        g.save(); g.translate(w / 2, w / 2); g.rotate((s * Math.PI) / 2);
        for (const off of [-12, 12]) { g.beginPath(); g.moveTo(-CARROM.SLIDE * k, (CARROM.BASE + off) * k); g.lineTo(CARROM.SLIDE * k, (CARROM.BASE + off) * k); g.stroke(); }
        for (const x of [-CARROM.SLIDE, CARROM.SLIDE]) { g.fillStyle = "#c8102e"; g.beginPath(); g.arc(x * k, CARROM.BASE * k, 12 * k, 0, Math.PI * 2); g.fill(); g.stroke(); }
        // diagonal arrows towards the corners
        g.rotate(Math.PI / 4);
        g.beginPath(); g.moveTo(0, 150 * k); g.lineTo(0, 420 * k); g.stroke();
        g.beginPath(); g.arc(0, 150 * k, 10 * k, 0, Math.PI); g.stroke();
        g.restore();
      }
      // centre circles and flower
      g.beginPath(); g.arc(w / 2, w / 2, 85 * k, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(w / 2, w / 2, 80 * k, 0, Math.PI * 2); g.stroke();
      for (let i = 0; i < 8; i++) { g.save(); g.translate(w / 2, w / 2); g.rotate((i * Math.PI) / 4); g.fillStyle = i % 2 ? "#c8102e" : "#2b1d12"; g.beginPath(); g.ellipse(0, -40 * k, 9 * k, 30 * k, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
      g.fillStyle = "#c8102e"; g.beginPath(); g.arc(w / 2, w / 2, 16 * k, 0, Math.PI * 2); g.fill();
      // pockets
      for (const [x, y] of CARROM.POCKETS) { g.fillStyle = "#0d0906"; g.beginPath(); g.arc(P(x), P(y), CARROM.POCKET * k, 0, Math.PI * 2); g.fill(); }
    });
    const top = new THREE.Mesh(new THREE.BoxGeometry(2 * H, 10, 2 * H), [lambert("#b07a3a"), lambert("#b07a3a"), new THREE.MeshPhongMaterial({ map: surf, shininess: 40, specular: "#443322" }), lambert("#b07a3a"), lambert("#b07a3a"), lambert("#b07a3a")]);
    top.position.y = TOP - 5; top.receiveShadow = true; board.add(top);
    // frame
    const fr = new THREE.MeshPhongMaterial({ color: "#5b2e14", shininess: 60 });
    for (const [x, z, w, d] of [[0, H + 24, 2 * H + 96, 48], [0, -H - 24, 2 * H + 96, 48], [H + 24, 0, 48, 2 * H], [-H - 24, 0, 48, 2 * H]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 26, d), fr); m.position.set(x, TOP + 3, z); m.castShadow = m.receiveShadow = true; board.add(m);
    }
    // pocket nets
    for (const [x, y] of CARROM.POCKETS) { const n = new THREE.Mesh(new THREE.CylinderGeometry(CARROM.POCKET, CARROM.POCKET * 0.6, 22, 16, 1, true), lambert("#1a1410", { side: THREE.DoubleSide })); n.position.set(x, TOP - 14, y); board.add(n); }
    // the table
    const legM = lambert("#4a2a14");
    for (const [x, z] of [[-330, -330], [330, -330], [-330, 330], [330, 330]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(30, TOP - 10, 30), legM); l.position.set(x, (TOP - 10) / 2, z); l.castShadow = true; board.add(l); }
    // aim helpers
    aimLine = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 4), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.8 }));
    aimLine.geometry.translate(0.5, 0, 0); board.add(aimLine); aimLine.visible = false;
    powerRing = new THREE.Mesh(new THREE.RingGeometry(24, 30, 32, 1, 0, Math.PI * 2), new THREE.MeshBasicMaterial({ color: "#2f9e5b", transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    powerRing.rotation.x = -Math.PI / 2; board.add(powerRing); powerRing.visible = false;
    ghost = new THREE.Mesh(new THREE.RingGeometry(CARROM.SR - 2, CARROM.SR, 32), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
    ghost.rotation.x = -Math.PI / 2; board.add(ghost); ghost.visible = false;
  }

  // ---------------- pieces ----------------
  const faceTex = {};
  function coinMat(k) {
    if (faceTex[k]) return faceTex[k];
    const col = { w: "#f1e6c8", b: "#2a2522", q: "#c8102e", s: "#f7f1e1" }[k];
    const t = tex(128, 128, (g, w) => {
      g.fillStyle = col; g.fillRect(0, 0, w, w);
      g.strokeStyle = k === "b" ? "rgba(255,255,255,0.25)" : "rgba(0,0,0,0.25)"; g.lineWidth = 4;
      for (const r of k === "s" ? [56, 44, 20] : [54, 40, 24]) { g.beginPath(); g.arc(w / 2, w / 2, r, 0, Math.PI * 2); g.stroke(); }
      if (k === "s") { g.fillStyle = "#2f7fd0"; for (let i = 0; i < 8; i++) { g.save(); g.translate(w / 2, w / 2); g.rotate((i * Math.PI) / 4); g.beginPath(); g.ellipse(0, -30, 5, 12, 0, 0, Math.PI * 2); g.fill(); g.restore(); } }
    });
    const side = new THREE.MeshPhongMaterial({ color: col, shininess: 80 });
    faceTex[k] = [side, new THREE.MeshPhongMaterial({ map: t, shininess: 90, specular: "#ffffff" }), side];
    return faceTex[k];
  }
  function pieceMesh(id) {
    let m = meshes.get(id);
    if (m) return m;
    const k = id === 0 ? "s" : id === 19 ? "q" : id <= 9 ? "w" : "b";
    const r = id === 0 ? CARROM.SR : CARROM.R;
    m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, id === 0 ? 7 : 6, 28), coinMat(k));
    m.castShadow = true; m.receiveShadow = true;
    board.add(m); meshes.set(id, m);
    return m;
  }
  const kindOf = (id) => (id === 0 ? "s" : id === 19 ? "q" : id <= 9 ? "w" : "b");
  function setPiece(id, x, y, inn) {
    const m = pieceMesh(id);
    m.visible = !inn;
    m.position.set(x, TOP + (id === 0 ? 3.5 : 3), y);
  }

  // ---------------- shot replay ----------------
  function startSim(e) {
    const order = latest ? latest.pieces.map((p) => p[0]) : [];
    const at = new Map(e.start.map(([id, x, y]) => [id, [x, y]]));
    const ps = order.map((id) => {
      const s = at.get(id);
      return { id, k: kindOf(id), x: s ? s[0] : 0, y: s ? s[1] : 0, vx: 0, vy: 0, r: id === 0 ? CARROM.SR : CARROM.R, m: id === 0 ? 2.2 : 1, in: !s };
    });
    const st = ps.find((p) => p.id === 0); st.vx = e.vx; st.vy = e.vy;
    sim = { ps, n: 0, steps: e.steps, acc: 0, e, endAt: 0 };
    sfx("hit");
  }
  function runSim(dt) {
    if (!sim && queue.length) startSim(queue.shift());
    if (!sim) return;
    if (sim.n < sim.steps) {
      sim.acc += dt * 240;
      let k = Math.min(60, Math.floor(sim.acc));
      sim.acc -= k;
      while (k-- > 0 && sim.n < sim.steps) {
        CARROM.step(sim.ps, (t, a, b, v) => {
          if (t === "hit" && v > 60) sfx("hop", null, null);
          else if (t === "pocket") sfx(a.id === 0 ? "die" : a.id === 19 ? "ladder" : "coin");
        });
        sim.n++;
      }
      for (const p of sim.ps) setPiece(p.id, p.x, p.y, p.in);
      if (sim.n >= sim.steps) { sim.endAt = performance.now() + 500; showResult(sim.e); }
    } else if (performance.now() > sim.endAt) sim = null;
  }
  function showResult(e) {
    const p = latest && latest.players.find((q) => q.id === e.id);
    const me = e.id === myId, nm = me ? "You" : p ? p.n : "";
    if (e.foul) floatMsg(`❌ Foul! Striker went in${e.back ? ", a coin comes back" : ""}`, me ? "bad" : "");
    else if (e.queen === "covered") floatMsg(`👑 ${nm} covered the queen!`, "good");
    else if (e.queen === "pending") floatMsg(`👑 Queen in! ${me ? "Now pocket one of yours to cover it" : nm + " must cover it"}`, "good");
    else if (e.queen === "back") floatMsg("👑 Queen not covered, back to the centre", "bad");
    else if (e.own) floatMsg(`🎯 ${nm} pocketed ${e.own}! Shoot again`, "good");
    else if (e.opp) floatMsg(`😬 ${nm} pocketed the other side's coin`, "bad");
    if (e.needQueen) floatMsg("You need to take the queen before the last coin!", "bad");
  }

  // ---------------- input: slide and flick ----------------
  const myTurn = () => latest && latest.phase === "playing" && latest.turn === myId && !sim && !queue.length && latest.animLeft <= 0;
  function boardPoint(e) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = new THREE.Vector3();
    if (!ray.ray.intersectPlane(plane, hit)) return null;
    return board.worldToLocal(hit);
  }
  const strikerPos = () => CARROM.baseline(mySeat, aim.sx);
  function onDown(e) {
    if (!myTurn() || $("#snUi").classList.contains("hidden")) return;
    const p = boardPoint(e); if (!p) return;
    const [sx, sy] = strikerPos();
    const d = Math.hypot(p.x - sx, p.z - sy);
    const [b0x, b0y] = CARROM.baseline(mySeat, 0), [b1x, b1y] = CARROM.baseline(mySeat, 1);
    const along = (p.x - b0x) * (b1x - b0x) + (p.z - b0y) * (b1y - b0y), across = Math.abs((p.x - b0x) * -(b1y - b0y) + (p.z - b0y) * (b1x - b0x));
    if (d < 48) aim.mode = "pull";
    else if (across < 70 && Math.abs(along) < CARROM.SLIDE + 40) { aim.mode = "slide"; aim.sx = Math.max(-CARROM.SLIDE, Math.min(CARROM.SLIDE, along)); }
    else return;
    renderer.domElement.setPointerCapture?.(e.pointerId);
    e.preventDefault();
  }
  function onMove(e) {
    if (!aim.mode || !myTurn()) return;
    const p = boardPoint(e); if (!p) return;
    if (aim.mode === "slide") {
      const [b0x, b0y] = CARROM.baseline(mySeat, 0), [b1x, b1y] = CARROM.baseline(mySeat, 1);
      aim.sx = Math.max(-CARROM.SLIDE, Math.min(CARROM.SLIDE, (p.x - b0x) * (b1x - b0x) + (p.z - b0y) * (b1y - b0y)));
    } else {
      const [sx, sy] = strikerPos(), dx = sx - p.x, dy = sy - p.z, l = Math.hypot(dx, dy);
      if (l > 4) { aim.ang = Math.atan2(dy, dx); aim.pow = Math.min(1, l / 230); }
    }
    sendAim();
  }
  function onUp() {
    if (aim.mode === "pull" && myTurn() && aim.pow > 0.06) {
      socket.emit("input", { shot: { sx: aim.sx, ang: aim.ang, pow: aim.pow } });
      sfx("hop");
    }
    aim.mode = null; aim.pow = 0;
  }
  function sendAim(force) {
    const now = performance.now();
    if (!force && now - aim.sentAt < 110) return;
    aim.sentAt = now;
    socket.emit("input", { aim: [aim.sx, aim.ang, aim.pow] });
  }
  renderer.domElement.addEventListener("pointerdown", (e) => { if (latest && latest.mode === "carrom") onDown(e); });
  addEventListener("pointermove", (e) => { if (latest && latest.mode === "carrom") onMove(e); });
  addEventListener("pointerup", () => { if (latest && latest.mode === "carrom") onUp(); });

  // ---------------- HUD ----------------
  function floatMsg(text, cls) { const m = $("#snMsg"); m.textContent = text; m.className = "sn-msg show " + (cls || ""); clearTimeout(msgT); msgT = setTimeout(() => m.classList.remove("show"), 2400); }
  function updateHud(s) {
    const turnP = s.players.find((p) => p.id === s.turn), mine = s.turn === myId && s.phase === "playing";
    const me = s.players.find((p) => p.id === myId);
    let txt;
    if (s.phase === "waiting") txt = s.players.length < 2 ? "Waiting for one more player…" : `Game starts in ${Math.ceil(s.startIn / 1000)}…`;
    else if (s.phase === "results") txt = `Next game in ${Math.ceil(s.nextIn / 1000)}s`;
    else if (turnP) txt = mine ? "Your turn! Slide on your line, pull back from the striker to shoot" : `${turnP.n}'s turn`;
    else txt = "…";
    const col = (sd) => (sd === "w" ? "#f1e6c8" : "#2a2522");
    $("#snTurn").innerHTML = `<i style="background:${turnP ? col(turnP.sd) : "#999"}"></i>${esc(txt)}`;
    $("#snTurnBar").style.width = s.phase === "playing" && s.animLeft <= 0 ? `${(s.turnLeft / CARROM.TURN_MS) * 100}%` : "0%";
    $("#snTurnWrap").classList.toggle("mine", mine);
    const left = (k) => s.pieces.filter((p) => kindOf(p[0]) === k && !p[3]).length;
    const key = s.players.map((p) => `${p.id}${p.pk}${p.id === s.turn}`).join("|") + s.phase + left("w") + left("b") + JSON.stringify(s.queen);
    if (key !== hudKey) {
      hudKey = key;
      $("#snPlayers").innerHTML = s.players.map((p) => `<li class="${p.id === s.turn ? "turn" : ""} ${p.id === myId ? "me" : ""}"><i style="background:${col(p.sd)};border-color:#888"></i>
        <span class="nm">${p.tm ? TEAM_EM[p.tm] + " " : ""}${esc(p.n)}${p.b ? " 🤖" : ""}<small>${SIDE[p.sd]}${s.queen && s.queen.by === p.sd ? " · 👑" : ""}</small></span><span class="ps">${p.pk}</span></li>`).join("");
      $("#snTeams").textContent = `⚪ ${left("w")} left · ⚫ ${left("b")} left${s.queen && !s.queen.by ? " · 👑 on board" : ""}`;
      $("#snTeams").classList.remove("hidden");
    }
    const res = $("#snResults");
    if (s.phase === "results" && s.results) {
      if (res.classList.contains("hidden")) {
        const r = s.results, mr = r.players.find((p) => p.id === myId);
        $("#snResTitle").textContent = mr ? (mr.won ? "🏆 You win the board!" : `${SIDE[r.winner]} wins the board`) : `${SIDE[r.winner]} wins`;
        $("#snResList").innerHTML = r.players.map((p) => `<li class="${p.id === myId ? "me" : ""}"><span>${p.won ? "🏆" : ""}</span><i style="background:${col(p.side)};border:1px solid #888"></i><b>${p.team ? TEAM_EM[p.team] + " " : ""}${esc(p.name)}</b><small>${SIDE[p.side]} · ${p.pocketed} pocketed · ${p.fouls} fouls</small><em>+${p.coins} 🪙</em></li>`).join("");
        $("#snResMe").textContent = mr ? `You earned ${mr.coins} coins` : "";
        res.classList.remove("hidden");
        sfx(mr && mr.won ? "ladder" : "kill");
      }
      $("#snResNext").textContent = `Next game in ${Math.ceil(s.nextIn / 1000)}s`;
    } else res.classList.add("hidden");
    if (s.turn !== lastTurn) { lastTurn = s.turn; aim.mode = null; aim.pow = 0; if (mine) { aim.sx = 0; aim.ang = s.aim ? s.aim[1] : -Math.PI / 2; sfx("coin"); if (navigator.vibrate) navigator.vibrate(30); } }
    void me;
  }

  return {
    start(res) {
      if (!built) build();
      myId = res.id; latest = null; sim = null; queue.length = 0; hudKey = ""; lastTurn = null;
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
      if (me && me.st !== mySeat) mySeat = me.st;
      board.rotation.y = (mySeat * Math.PI) / 2;
      for (const e of s.events) {
        if (e.type === "cshot") { if (!first) queue.push(e); }
        else if (e.type === "game_start") { announce("🎯 Carrom", "Pocket all your coins, and take the queen 👑 on the way"); hudKey = ""; }
        else if (e.type === "joined") pushFeed(`<b>${esc(e.name)}</b> <span class="dist">${esc(e.district)}</span> joined`, "info");
        else if (e.type === "left") pushFeed(`<b>${esc(e.name)}</b> left`, "info");
      }
      if (!sim && !queue.length) for (const [id, x, y, inn] of s.pieces) setPiece(id, x, y, inn);
      updateHud(s);
    },
    roll() {},
    key(code, down) {
      if (!down || !myTurn()) return;
      if (code === "ArrowLeft" || code === "KeyA") { aim.sx = Math.max(-CARROM.SLIDE, aim.sx - 10); sendAim(); }
      if (code === "ArrowRight" || code === "KeyD") { aim.sx = Math.min(CARROM.SLIDE, aim.sx + 10); sendAim(); }
    },
    frame(dt) {
      if (latest) {
        runSim(dt);
        const s = latest, turnP = s.players.find((p) => p.id === s.turn);
        const idle = !sim && !queue.length && s.phase === "playing" && s.animLeft <= 0 && turnP;
        // the striker on the shooter's line, with their aim
        if (idle) {
          const mine = s.turn === myId;
          const sx = mine ? aim.sx : s.aim ? s.aim[0] : 0, ang = mine ? aim.ang : s.aim ? s.aim[1] : 0, pow = mine ? aim.pow : s.aim ? s.aim[2] : 0;
          const [x, y] = CARROM.baseline(turnP.st, sx);
          setPiece(0, x, y, false);
          const show = pow > 0.03;
          aimLine.visible = show; powerRing.visible = show || (mine && !aim.mode);
          if (show) {
            const len = 60 + pow * 360;
            aimLine.position.set(x, TOP + 5, y); aimLine.scale.set(len, 1, 1); aimLine.rotation.y = -ang;
            aimLine.material.color.setHSL(0.33 - pow * 0.33, 0.85, 0.55);
          }
          powerRing.position.set(x, TOP + 4.5, y);
          powerRing.material.color.setHSL(0.33 - pow * 0.33, 0.85, 0.5);
          powerRing.scale.setScalar(1 + pow * 0.6 + (mine && !aim.mode ? Math.sin(performance.now() / 200) * 0.08 : 0));
          ghost.visible = false;
        } else { aimLine.visible = false; powerRing.visible = false; ghost.visible = false; }
      }
      const aspect = renderer.domElement.clientWidth / Math.max(1, renderer.domElement.clientHeight);
      if (Math.abs(camera.aspect - aspect) > 0.001) { camera.aspect = aspect; camera.updateProjectionMatrix(); }
      const fit = aspect < 1.5 ? 1.12 : 1;
      // look down at the board from your side
      camera.position.set(60, TOP + 860 * fit, 560 * fit);
      camera.lookAt(60, TOP, 40);
      renderer.render(scene, camera);
    },
  };
}
