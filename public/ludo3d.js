// Ludo on a wooden 3D board in the courtyard. The server decides rolls and moves; this module
// plays them back (dice throw, pawn hops, captures flying home) and lets you tap the pawn to move.
import * as THREE from "three";
import { tex, lambert, ease, setupScene, buildCourtyard, buildTray, buildDice, labelSprite, diceThrow, diceAt } from "./board3d.js";

const SK = window.SK;
const { LUDO } = SK;
const C = 46;             // one cell
const BH = 12;            // board top
const TRAY = new THREE.Vector3(8.6 * C + 70, 0, 3.2 * C);
const $ = (q) => document.querySelector(q);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const TEAM_EM = { T: "🥥", M: "🥭" }, TEAM_NAME = { T: "Team Thenga", M: "Team Manga" };
const YARD = [[0, 0], [9, 0], [9, 9], [0, 9]];
const SPOTS = [[2, 2], [4, 2], [2, 4], [4, 4]];
const ROT = { 0: Math.PI / 2, 1: Math.PI, 2: -Math.PI / 2, 3: 0 }; // turn the board so your colour is nearest you

// grid (float, corner-based) -> board-local position
const at = (gx, gy) => new THREE.Vector3((gx - 7.5) * C, BH, (gy - 7.5) * C);
const cellPos = (c) => at(c[0] + 0.5, c[1] + 0.5);
function tokenHome(seat, i) { const [bx, by] = YARD[seat], [sx, sy] = SPOTS[i]; return at(bx + sx, by + sy); }
function progPos(seat, i, prog) { return prog < 0 ? tokenHome(seat, i) : cellPos(LUDO.cell(seat, prog)); }

export function createLudo({ renderer, sfx, pushFeed, announce, socket, isTouch }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 5, 6000);
  const board = new THREE.Group();
  let built = false, myId = null, latest = null, dice = null, mySeat = 3;
  const pawns = new Map();     // `${pid}:${i}` -> { root, body, ring, seat, pid, i }
  const queue = [];
  let anim = null, lastTurn = null, hudKey = "";
  const camT = new THREE.Vector3(30, 0, 20), camP = new THREE.Vector3(30, 640, 640);
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();

  function build() {
    built = true;
    setupScene(scene, isTouch);
    scene.add(board);
    buildBoard();
    buildCourtyard(scene, new THREE.Vector3(-8.5 * C - 40, 0, -6 * C));
    buildTray(scene, TRAY);
    dice = buildDice(); dice.position.set(TRAY.x, BH + 15, TRAY.z); scene.add(dice);
  }

  function buildBoard() {
    const t = tex(1050, 1050, (g, w) => {
      const k = w / 15;
      g.fillStyle = "#fbf7ec"; g.fillRect(0, 0, w, w);
      const cols = LUDO.SEATS.map((s) => s.color);
      // yards
      YARD.forEach(([bx, by], s) => {
        g.fillStyle = cols[s]; g.fillRect(bx * k, by * k, 6 * k, 6 * k);
        g.fillStyle = "#fbf7ec"; roundRect(g, (bx + 0.8) * k, (by + 0.8) * k, 4.4 * k, 4.4 * k, k * 0.5); g.fill();
        for (const [sx, sy] of SPOTS) { g.fillStyle = cols[s]; g.globalAlpha = 0.35; g.beginPath(); g.arc((bx + sx) * k, (by + sy) * k, k * 0.62, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; g.strokeStyle = cols[s]; g.lineWidth = 4; g.stroke(); }
        g.fillStyle = cols[s]; g.font = `800 ${k * 0.55}px 'Baloo Chettan 2', sans-serif`; g.textAlign = "center";
      });
      // track
      LUDO.track.forEach(([x, y], i) => {
        const startSeat = LUDO.SEATS.findIndex((s) => s.start === i);
        g.fillStyle = startSeat >= 0 ? cols[startSeat] : "#ffffff"; g.fillRect(x * k, y * k, k, k);
        g.strokeStyle = "rgba(60,40,20,0.45)"; g.lineWidth = 2; g.strokeRect(x * k, y * k, k, k);
        if (LUDO.SAFE.includes(i)) { g.fillStyle = startSeat >= 0 ? "#ffffff" : "#9a8a6a"; g.font = `${k * 0.62}px serif`; g.textAlign = "center"; g.fillText("★", (x + 0.5) * k, (y + 0.74) * k); }
      });
      LUDO.SEATS.forEach((s, si) => s.home.forEach(([x, y]) => { g.fillStyle = cols[si]; g.fillRect(x * k, y * k, k, k); g.strokeStyle = "rgba(60,40,20,0.45)"; g.strokeRect(x * k, y * k, k, k); }));
      // centre triangles
      const cx = 7.5 * k, cy = 7.5 * k, a = 6 * k, b = 9 * k;
      const tri = (c, pts) => { g.fillStyle = c; g.beginPath(); g.moveTo(cx, cy); for (const [x, y] of pts) g.lineTo(x, y); g.closePath(); g.fill(); };
      tri(cols[0], [[a, a], [a, b]]); tri(cols[1], [[a, a], [b, a]]); tri(cols[2], [[b, a], [b, b]]); tri(cols[3], [[a, b], [b, b]]);
      g.font = `${k * 1.1}px serif`; g.textAlign = "center"; g.fillText("🏠", cx, cy + k * 0.38);
    });
    const W = C * 15, wood = lambert("#6b4426");
    const top = new THREE.Mesh(new THREE.BoxGeometry(W, BH, W), [wood, wood, new THREE.MeshLambertMaterial({ map: t }), wood, wood, wood]);
    top.position.y = BH / 2; top.receiveShadow = true; board.add(top);
    const frame = lambert("#7a4a2a"), trim = lambert("#e0b23a");
    for (const [x, z, w, d] of [[0, W / 2 + 14, W + 56, 28], [0, -W / 2 - 14, W + 56, 28], [W / 2 + 14, 0, 28, W], [-W / 2 - 14, 0, 28, W]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, BH + 8, d), frame); m.position.set(x, (BH + 8) / 2, z); m.castShadow = m.receiveShadow = true; board.add(m);
    }
    for (const [x, z, w, d] of [[0, W / 2 + 1, W + 2, 3], [0, -W / 2 - 1, W + 2, 3], [W / 2 + 1, 0, 3, W], [-W / 2 - 1, 0, 3, W]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 3, d), trim); m.position.set(x, BH + 1.6, z); board.add(m);
    }
  }
  function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  // a classic ludo pawn, turned on a lathe
  const pawnGeo = (() => {
    const pts = [[0, 0], [14, 0], [14, 3], [11, 5], [8, 14], [6, 24], [8, 27], [5, 29], [0, 29]].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(pts, 20);
  })();
  const headGeo = new THREE.SphereGeometry(7.5, 16, 12);
  function ensurePawns(p) {
    for (let i = 0; i < 4; i++) {
      const key = `${p.id}:${i}`;
      if (pawns.has(key)) continue;
      const m = new THREE.MeshPhongMaterial({ color: p.c, shininess: 90, specular: "#ffffff" });
      const root = new THREE.Group();
      const body = new THREE.Group();
      const b = new THREE.Mesh(pawnGeo, m); b.castShadow = true; body.add(b);
      const h = new THREE.Mesh(headGeo, m); h.position.y = 34; h.castShadow = true; body.add(h);
      root.add(body);
      const ring = new THREE.Mesh(new THREE.RingGeometry(15, 21, 28), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 1; root.add(ring);
      b.userData.pick = h.userData.pick = { pid: p.id, i };
      board.add(root);
      const o = { root, body, ring, seat: p.st, pid: p.id, i };
      root.position.copy(progPos(p.st, i, p.tk[i]));
      pawns.set(key, o);
      if (i === 0) { const lb = labelSprite((p.tm ? TEAM_EM[p.tm] + " " : "") + p.n, p.id === myId ? "#7ff3ff" : "#ffffff"); lb.scale.set(110, 27, 1); lb.position.copy(tokenHome(p.st, 0).clone().lerp(tokenHome(p.st, 3), 0.5)).setY(BH + 70); board.add(lb); o.label = lb; }
    }
  }

  // shown progress of a token: a move still waiting to play keeps it where it was
  function shownProg(pid, i, prog) {
    if (anim && anim.type === "lmove") {
      if (anim.id === pid && anim.t === i) return anim.to;
      for (const [q, j, from] of anim.caps) if (q === pid && j === i) return anim.capDone ? -1 : from;
    }
    for (const e of queue) {
      if (e.type !== "lmove") continue;
      if (e.id === pid && e.t === i) return e.from;
      for (const [q, j, from] of e.caps) if (q === pid && j === i) return from;
    }
    return prog;
  }
  // pawns sharing a square stand side by side
  function restPos(seat, pid, i, prog) {
    const base = progPos(seat, i, prog);
    if (prog < 0 || !latest) return base;
    const here = [];
    for (const p of latest.players) for (let j = 0; j < 4; j++) { const pr = shownProg(p.id, j, p.tk[j]); if (pr >= 0 && progPos(p.st, j, pr).distanceTo(base) < 1) here.push(`${p.id}:${j}`); }
    if (here.length < 2) return base;
    const k = here.indexOf(`${pid}:${i}`), a = (k / here.length) * Math.PI * 2;
    return base.clone().add(new THREE.Vector3(Math.cos(a) * 11, 0, Math.sin(a) * 11));
  }

  // ---------------- animation ----------------
  function start(e) {
    anim = { ...e, t0: performance.now(), capDone: false, hopped: -1, landed: false };
    if (e.type === "lroll") {
      anim.th = diceThrow(e.d, TRAY);
      anim.dur = LUDO.DICE_MS + (e.legal.length ? 0 : 500);
      sfx("dice");
      const p = latest && latest.players.find((q) => q.id === e.id);
      showDiceNum(e.d, p ? (p.id === myId ? "You" : p.n) : "");
    }
  }
  function step(now) {
    if (!anim && queue.length) start(queue.shift());
    if (!anim) return;
    const t = now - anim.t0;
    if (anim.type === "lroll") {
      if (diceAt(dice, anim.th, Math.min(t, LUDO.DICE_MS), LUDO.DICE_MS) && !anim.landed) {
        anim.landed = true; sfx("hop");
        if (anim.lost) floatMsg("Three 6s in a row! Turn lost 😅", "bad");
        else if (!anim.legal.length) floatMsg(anim.id === myId ? "No move this time" : "No move", "");
      }
      if (t >= anim.dur) anim = null;
      return;
    }
    // lmove
    const p = latest && latest.players.find((q) => q.id === anim.id);
    const o = pawns.get(`${anim.id}:${anim.t}`);
    const seat = p ? p.st : o ? o.seat : 0;
    let tt = t;
    if (o) {
      if (anim.from < 0) {
        const u = Math.min(1, tt / LUDO.OUT_MS), a = tokenHome(seat, anim.t), b = cellPos(LUDO.cell(seat, 0));
        o.root.position.copy(a.clone().lerp(b, ease(u))).setY(BH + Math.sin(Math.PI * u) * 60);
        if (u >= 1 && !anim.out) { anim.out = true; sfx("ladder"); }
        tt -= LUDO.OUT_MS;
      } else {
        const steps = anim.to - anim.from, H = LUDO.HOP_MS;
        if (tt < steps * H) {
          const k = Math.floor(tt / H), u = (tt - k * H) / H;
          const a = progPos(seat, anim.t, anim.from + k), b = progPos(seat, anim.t, anim.from + k + 1);
          o.root.position.copy(a.clone().lerp(b, ease(u))).setY(BH + Math.sin(Math.PI * u) * 26);
          if (k !== anim.hopped) { anim.hopped = k; sfx("hop"); }
        } else o.root.position.copy(restPos(seat, anim.id, anim.t, anim.to));
        tt -= steps * H;
      }
    }
    // captured pawns fly back to their yard
    if (anim.caps.length && tt > 0) {
      if (!anim.capSound) { anim.capSound = true; sfx("snake"); const nm = anim.id === myId ? "You" : p ? p.n : ""; floatMsg(`💥 ${nm} cut ${anim.caps.length > 1 ? anim.caps.length + " pawns" : "a pawn"}! Back to the yard`, anim.caps.some(([q]) => q === myId) ? "bad" : "good"); }
      const u = Math.min(1, tt / LUDO.CAP_MS);
      for (const [q, j, from] of anim.caps) {
        const co = pawns.get(`${q}:${j}`); if (!co) continue;
        const a = progPos(co.seat, j, from), b = tokenHome(co.seat, j);
        co.root.position.copy(a.clone().lerp(b, ease(u))).setY(BH + Math.sin(Math.PI * u) * 140);
        co.body.rotation.x = u * Math.PI * 4;
      }
      if (u >= 1) { anim.capDone = true; for (const [q, j] of anim.caps) { const co = pawns.get(`${q}:${j}`); if (co) co.body.rotation.x = 0; } }
    }
    if (anim.home && !anim.homeSound && t > anim.dur - LUDO.PAUSE_MS - 50) { anim.homeSound = true; sfx("kill"); floatMsg(`🏠 ${anim.id === myId ? "Your" : (p ? p.n + "'s" : "A")} pawn is home!`, "good"); }
    if (t >= anim.dur) { anim.capDone = true; anim = null; }
  }

  // ---------------- HUD (shared board-game HUD) ----------------
  let msgT = 0;
  function floatMsg(text, cls) { const m = $("#snMsg"); m.textContent = text; m.className = "sn-msg show " + (cls || ""); clearTimeout(msgT); msgT = setTimeout(() => m.classList.remove("show"), 2200); }
  function showDiceNum(d, who) { const el = $("#snDice"); el.innerHTML = `<b>${d}</b><small>${esc(who)}</small>`; el.classList.remove("show"); void el.offsetWidth; setTimeout(() => el.classList.add("show"), LUDO.DICE_MS * 0.7); }

  const busy = () => !!anim || queue.length > 0;
  function myPickable() { return latest && latest.turn === myId && latest.state === "pick" && latest.legal.length > 1 && !busy() ? latest.legal : []; }

  function updateHud(s) {
    const turnP = s.players.find((p) => p.id === s.turn);
    const mine = s.turn === myId && s.phase === "playing";
    const canRoll = mine && s.state === "roll" && s.animLeft <= 0 && !busy();
    const btn = $("#snRoll"); btn.disabled = !canRoll; btn.classList.toggle("ready", canRoll);
    const picking = myPickable().length > 0;
    let turnTxt;
    if (s.phase === "waiting") turnTxt = s.players.length < 2 ? "Waiting for one more player…" : `Game starts in ${Math.ceil(s.startIn / 1000)}…`;
    else if (s.phase === "results") turnTxt = `Next game in ${Math.ceil(s.nextIn / 1000)}s`;
    else if (turnP) turnTxt = picking ? `You rolled ${s.d}: tap a glowing pawn${isTouch ? "" : " (or keys 1–4)"}` : turnP.id === myId ? "Your turn!" : `${turnP.n}'s turn`;
    else turnTxt = "…";
    $("#snTurn").innerHTML = `<i style="background:${turnP ? turnP.c : "#999"}"></i>${esc(turnTxt)}`;
    $("#snTurnBar").style.width = s.phase === "playing" && s.animLeft <= 0 ? `${(s.turnLeft / LUDO.TURN_MS) * 100}%` : "0%";
    $("#snTurnWrap").classList.toggle("mine", mine);
    const key = s.players.map((p) => `${p.id}${p.tk}${p.dn}${p.pl}${p.id === s.turn}`).join("|") + s.phase;
    if (key !== hudKey) {
      hudKey = key;
      $("#snPlayers").innerHTML = s.players.map((p) => {
        const home = p.tk.filter((t) => t === LUDO.END).length, out = p.tk.filter((t) => t >= 0 && t < LUDO.END).length;
        return `<li class="${p.id === s.turn ? "turn" : ""} ${p.id === myId ? "me" : ""}"><i style="background:${p.c}"></i>
          <span class="nm">${p.tm ? TEAM_EM[p.tm] + " " : ""}${esc(p.n)}${p.b ? " 🤖" : ""}<small>${LUDO.SEATS[p.st].name} · ${out} out</small></span>
          <span class="ps">${p.dn ? ["🥇", "🥈", "🥉"][p.pl - 1] || "🏁" : "🏠" + home}</span></li>`;
      }).join("");
      if (s.teams) {
        const t = (tm) => { const l = s.players.filter((p) => p.tm === tm); return `${TEAM_EM[tm]} ${l.reduce((a, p) => a + p.tk.filter((x) => x === LUDO.END).length, 0)}/${l.length * 4}`; };
        $("#snTeams").textContent = `${t("T")} · ${t("M")}`;
      }
      $("#snTeams").classList.toggle("hidden", !s.teams);
    }
    const res = $("#snResults");
    if (s.phase === "results" && s.results) {
      if (res.classList.contains("hidden")) {
        const r = s.results, me = r.players.find((p) => p.id === myId);
        $("#snResTitle").textContent = r.winnerTeam ? `${TEAM_EM[r.winnerTeam]} ${TEAM_NAME[r.winnerTeam]} wins!` : r.players[0] ? `${r.players[0].id === myId ? "You win" : r.players[0].name + " wins"}! 🏆` : "Game over";
        $("#snResList").innerHTML = r.players.map((p) => `<li class="${p.id === myId ? "me" : ""}"><span>${["🥇", "🥈", "🥉"][p.place - 1] || p.place}</span><i style="background:${p.color}"></i><b>${p.team ? TEAM_EM[p.team] + " " : ""}${esc(p.name)}</b><small>🏠 ${p.home}/4 home · 💥 ${p.caps} cuts</small><em>+${p.coins} 🪙</em></li>`).join("");
        $("#snResMe").textContent = me ? `You earned ${me.coins} coins` : "";
        res.classList.remove("hidden");
        sfx(me && (me.place === 1 || (r.winnerTeam && me.team === r.winnerTeam)) ? "ladder" : "kill");
      }
      $("#snResNext").textContent = `Next game in ${Math.ceil(s.nextIn / 1000)}s`;
    } else res.classList.add("hidden");
    if (s.turn !== lastTurn) { lastTurn = s.turn; if (s.turn === myId && s.phase === "playing") { sfx("coin"); if (navigator.vibrate) navigator.vibrate(30); } }
  }

  function roll() {
    if (!latest || latest.turn !== myId || latest.phase !== "playing" || latest.state !== "roll" || busy() || latest.animLeft > 0) return;
    socket.emit("input", { roll: 1 });
    $("#snRoll").disabled = true; $("#snRoll").classList.remove("ready");
  }
  function pick(i) {
    if (!myPickable().includes(i)) return;
    socket.emit("input", { pick: i });
  }
  // tap / click a pawn
  renderer.domElement.addEventListener("pointerdown", (e) => {
    if (!latest || !myPickable().length || !$("#snUi") || $("#snUi").classList.contains("hidden")) return;
    const r = renderer.domElement.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    const mine = [...pawns.values()].filter((o) => o.pid === myId).map((o) => o.body);
    const hit = ray.intersectObjects(mine, true)[0];
    if (hit && hit.object.userData.pick) pick(hit.object.userData.pick.i);
    else {
      // tapped near a pawn: pick the closest movable one on screen
      let best = -1, bd = 0.12;
      for (const i of myPickable()) {
        const o = pawns.get(`${myId}:${i}`); if (!o) continue;
        const v = o.root.getWorldPosition(new THREE.Vector3()).project(camera);
        const d = Math.hypot(v.x - mouse.x, v.y - mouse.y);
        if (d < bd) { bd = d; best = i; }
      }
      if (best >= 0) pick(best);
    }
  });

  return {
    start(res) {
      if (!built) build();
      myId = res.id; latest = null; anim = null; queue.length = 0; hudKey = ""; lastTurn = null;
      for (const o of pawns.values()) { board.remove(o.root); if (o.label) board.remove(o.label); }
      pawns.clear();
      $("#snUi").classList.remove("hidden"); $("#snResults").classList.add("hidden");
      renderer.shadowMap.enabled = !isTouch;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.25 : 2));
    },
    stop() {
      $("#snUi").classList.add("hidden"); $("#snResults").classList.add("hidden");
      for (const o of pawns.values()) { board.remove(o.root); if (o.label) board.remove(o.label); }
      pawns.clear(); anim = null; queue.length = 0; latest = null;
    },
    snap(s) {
      const first = !latest;
      latest = s;
      const me = s.players.find((p) => p.id === myId);
      if (me && me.st !== mySeat) { mySeat = me.st; board.rotation.y = ROT[mySeat]; }
      for (const e of s.events) {
        if (first && (e.type === "lroll" || e.type === "lmove")) continue;
        if (e.type === "lroll" || e.type === "lmove") queue.push(e);
        else if (e.type === "home_all") { const nm = e.id === myId ? "You" : e.name; setTimeout(() => { announce(`🏆 ${esc(nm)} got all 4 pawns home!`, `+${e.coins} coins`); sfx("kill"); }, Math.max(0, e.at - s.t)); }
        else if (e.type === "game_start") { announce("🎲 Ludo", "Roll a 6 to bring a pawn out. Cut others to send them home!"); hudKey = ""; }
        else if (e.type === "joined") pushFeed(`<b>${esc(e.name)}</b> <span class="dist">${esc(e.district)}</span> joined`, "info");
        else if (e.type === "left") pushFeed(`<b>${esc(e.name)}</b> left`, "info");
      }
      const live = new Set(s.players.map((p) => p.id));
      for (const p of s.players) ensurePawns(p);
      for (const [k, o] of pawns) if (!live.has(o.pid)) { board.remove(o.root); if (o.label) board.remove(o.label); pawns.delete(k); }
      updateHud(s);
    },
    roll,
    key(code) { if (/^Digit[1-4]$/.test(code)) pick(+code.slice(5) - 1); },
    frame(dt) {
      const now = performance.now();
      if (latest) {
        step(now);
        const pickable = new Set(myPickable());
        for (const p of latest.players) for (let i = 0; i < 4; i++) {
          const o = pawns.get(`${p.id}:${i}`); if (!o) continue;
          const moving = anim && anim.type === "lmove" && ((anim.id === p.id && anim.t === i) || anim.caps.some(([q, j]) => q === p.id && j === i) && !anim.capDone);
          if (!moving) o.root.position.lerp(restPos(p.st, p.id, i, shownProg(p.id, i, p.tk[i])), Math.min(1, dt * 10));
          const can = p.id === myId && pickable.has(i);
          o.body.position.y = can ? 4 + Math.abs(Math.sin(now / 200 + i)) * 10 : 0;
          o.ring.material.opacity = can ? 0.6 + Math.sin(now / 150) * 0.35 : 0;
        }
      }
      const aspect = renderer.domElement.clientWidth / Math.max(1, renderer.domElement.clientHeight);
      if (Math.abs(camera.aspect - aspect) > 0.001) { camera.aspect = aspect; camera.updateProjectionMatrix(); }
      const fit = aspect < 1.5 ? 1.15 : 1;
      let focus = new THREE.Vector3(60, 0, -10), dist = 1.08;
      if (anim && anim.type === "lmove") { const o = pawns.get(`${anim.id}:${anim.t}`); if (o) { focus = focus.lerp(o.root.getWorldPosition(new THREE.Vector3()), 0.35); dist = 0.92; } }
      camT.lerp(focus, Math.min(1, dt * 2.2));
      camP.lerp(camT.clone().add(new THREE.Vector3(0, 640 * dist * fit, 520 * dist * fit)), Math.min(1, dt * 2));
      camera.position.copy(camP); camera.lookAt(camT);
      renderer.render(scene, camera);
    },
  };
}
