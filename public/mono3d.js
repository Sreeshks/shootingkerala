// Kachavadam: a Kerala property-trading board in the courtyard. The server runs the game; this
// module plays each roll (two dice, hops round the board, cards, police station) and shows the
// buy / build choices. Houses and hotels rise on the squares as they're built.
import * as THREE from "three";
import { buildPerson } from "./person3d.js";
import { tex, lambert, ease, setupScene, buildCourtyard, buildDice, labelSprite, diceThrow, diceAt } from "./board3d.js";

const SK = window.SK;
const { MONO } = SK;
const { S, GROUPS } = MONO;
const C = 70, TOP = 14;
const $ = (q) => document.querySelector(q);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ICON = { start: "➡️", panchayat: "🏛️", lottery: "🎟️", tax: "💰", bus: "🚌", util: "💡", jail: "🚓", rest: "☕", gojail: "👮" };
const rupee = (n) => "₹" + Math.round(n).toLocaleString("en-IN");
const cellXZ = (i) => { const [gx, gy] = MONO.cell(i); return new THREE.Vector3((gx - 5) * C, TOP, (gy - 5) * C); };
// which way is "outwards" for a square (used to place houses and owner strips)
const inward = (i) => (i < 10 ? [0, -1] : i < 20 ? [1, 0] : i < 30 ? [0, 1] : [-1, 0]);

export function createMono({ renderer, sfx, pushFeed, announce, socket, isTouch }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, 16 / 9, 5, 6000);
  const board = new THREE.Group();
  let built = false, myId = null, latest = null;
  const figs = new Map();       // player id -> { root, fig }
  const shown = new Map();      // player id -> square shown
  const houses = [];            // square -> group of house meshes
  const strips = [];            // square -> owner strip
  let dice = [], anim = null;
  const queue = [];
  let hudKey = "", lastTurn = null, msgT = 0, panelKey = "";
  const camT = new THREE.Vector3(0, 0, 40), camP = new THREE.Vector3(0, 760, 640);
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TOP);

  function build() {
    built = true;
    setupScene(scene, isTouch);
    buildCourtyard(scene, new THREE.Vector3(-560, 0, -460));
    scene.add(board);
    const K = 128, W = K * 11;
    const t = tex(W, W, (g) => {
      g.fillStyle = "#d9ecd0"; g.fillRect(0, 0, W, W);
      // centre
      g.fillStyle = "#cfe5c3"; g.fillRect(K, K, 9 * K, 9 * K);
      g.save(); g.translate(W / 2, W / 2); g.rotate(-Math.PI / 4);
      g.fillStyle = "#b4472e"; g.fillRect(-380, -95, 760, 190);
      g.fillStyle = "#fbf3df"; g.textAlign = "center"; g.font = "800 110px 'Baloo Chettan 2', sans-serif"; g.fillText("കച്ചവടം", 0, 20);
      g.font = "800 46px 'Baloo Chettan 2', sans-serif"; g.fillStyle = "#e6bf5a"; g.fillText("KERALA KACHAVADAM", 0, 78);
      g.restore();
      // squares
      S.forEach((q, i) => {
        const [gx, gy] = MONO.cell(i);
        g.save();
        g.translate(gx * K + K / 2, gy * K + K / 2);
        g.rotate(i < 10 ? 0 : i < 20 ? Math.PI / 2 : i < 30 ? Math.PI : -Math.PI / 2);
        g.fillStyle = "#fbf7ec"; g.fillRect(-K / 2, -K / 2, K, K);
        g.strokeStyle = "#2b1d12"; g.lineWidth = 3; g.strokeRect(-K / 2, -K / 2, K, K);
        g.textAlign = "center"; g.fillStyle = "#2b1d12";
        if (q.t === "prop") {
          g.fillStyle = GROUPS[q.group].color; g.fillRect(-K / 2, -K / 2, K, 30); g.strokeRect(-K / 2, -K / 2, K, 30);
          g.fillStyle = "#2b1d12";
        } else { g.font = "44px serif"; g.fillText(ICON[q.t] || "", 0, 6); }
        g.font = "700 17px 'Baloo Chettan 2', sans-serif";
        const words = q.name.split(" ");
        const lines = words.length > 1 && q.name.length > 10 ? [words.slice(0, Math.ceil(words.length / 2)).join(" "), words.slice(Math.ceil(words.length / 2)).join(" ")] : [q.name];
        lines.forEach((l, k) => g.fillText(l, 0, (q.t === "prop" ? 2 : 30) + k * 18 + (q.t === "prop" ? 0 : 0)));
        g.font = "600 15px 'Baloo Chettan 2', sans-serif"; g.fillStyle = "#b4472e";
        g.fillText(q.ml, 0, q.t === "prop" ? 40 : 56 - (lines.length > 1 ? 0 : 0));
        if (q.price) { g.font = "800 18px 'Baloo Chettan 2', sans-serif"; g.fillStyle = "#2b1d12"; g.fillText(rupee(q.price), 0, 58); }
        if (q.t === "tax") { g.font = "800 18px 'Baloo Chettan 2', sans-serif"; g.fillText(rupee(q.amount), 0, 58); }
        g.restore();
      });
    });
    const W3 = 11 * C, wood = lambert("#6b4426");
    const top = new THREE.Mesh(new THREE.BoxGeometry(W3, 10, W3), [wood, wood, new THREE.MeshLambertMaterial({ map: t }), wood, wood, wood]);
    top.position.y = TOP - 5; top.receiveShadow = true; board.add(top);
    for (const [x, z, w, d] of [[0, W3 / 2 + 10, W3 + 40, 20], [0, -W3 / 2 - 10, W3 + 40, 20], [W3 / 2 + 10, 0, 20, W3], [-W3 / 2 - 10, 0, 20, W3]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 18, d), lambert("#7a4a2a")); m.position.set(x, 9, z); m.castShadow = m.receiveShadow = true; board.add(m);
    }
    for (let i = 0; i < 40; i++) {
      const g = new THREE.Group(); g.position.copy(cellXZ(i)); board.add(g); houses.push(g);
      const st = new THREE.Mesh(new THREE.BoxGeometry(C - 6, 3, 8), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
      const [ix, iz] = inward(i);
      st.position.set(cellXZ(i).x - ix * (C / 2 - 6), TOP + 1.5, cellXZ(i).z - iz * (C / 2 - 6));
      if (ix) st.rotation.y = Math.PI / 2;
      st.visible = false; board.add(st); strips.push(st);
    }
    dice = [buildDice(), buildDice()];
    dice.forEach((d, k) => { d.position.set(k ? 30 : -30, TOP + 15, 60); board.add(d); });
  }

  // ---------------- pieces, houses ----------------
  function ensureFig(p) {
    let o = figs.get(p.id);
    const key = `${p.o}|${p.gl}|${p.c}`;
    if (o && o.key === key) return o;
    if (o) board.remove(o.root);
    const root = new THREE.Group(), fig = buildPerson(p.o, p.c, !!p.gl);
    fig.scale.setScalar(0.42); fig.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    root.add(fig);
    const ring = new THREE.Mesh(new THREE.RingGeometry(10, 14, 24), new THREE.MeshBasicMaterial({ color: p.c, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.5; root.add(ring);
    const lb = labelSprite(p.n, p.id === myId ? "#7ff3ff" : "#ffffff"); lb.scale.set(64, 16, 1); lb.position.y = 50; root.add(lb);
    board.add(root);
    o = { root, fig, key };
    figs.set(p.id, o);
    if (!shown.has(p.id)) shown.set(p.id, p.pos);
    root.position.copy(spot(p.id, p.pos));
    return o;
  }
  // several players on one square stand in a little cluster
  function spot(id, sq) {
    const base = cellXZ(sq);
    const here = latest ? latest.players.filter((q) => !q.out && (shown.get(q.id) ?? q.pos) === sq) : [];
    const k = Math.max(0, here.findIndex((q) => q.id === id)), n = Math.max(1, here.length);
    if (n === 1) return base;
    const a = (k / n) * Math.PI * 2;
    return base.clone().add(new THREE.Vector3(Math.cos(a) * 17, 0, Math.sin(a) * 17));
  }
  function drawOwnership(s) {
    const byIdx = new Map(s.own.map(([i, id, h]) => [i, [id, h]]));
    for (let i = 0; i < 40; i++) {
      const v = byIdx.get(i), g = houses[i];
      const owner = v && s.players.find((p) => p.id === v[0]);
      strips[i].visible = !!owner;
      if (owner) strips[i].material.color.set(owner.c);
      const want = v ? v[1] : 0;
      if (g.userData.n === want) continue;
      g.userData.n = want;
      while (g.children.length) g.remove(g.children[0]);
      const [ix, iz] = inward(i);
      if (want === 5) {
        const h = new THREE.Mesh(new THREE.BoxGeometry(30, 16, 18), lambert("#d62839")); h.castShadow = true;
        h.position.set(-ix * 14, TOP + 8, -iz * 14); if (ix) h.rotation.y = Math.PI / 2; g.add(h);
      } else for (let k = 0; k < want; k++) {
        const along = (k - (want - 1) / 2) * 15;
        const hh = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(11, 9, 11), lambert("#2f9e5b")); body.position.y = 4.5; hh.add(body);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(9, 7, 4), lambert("#a8452c")); roof.position.y = 12.5; roof.rotation.y = Math.PI / 4; hh.add(roof);
        hh.traverse((m) => { if (m.isMesh) m.castShadow = true; });
        hh.position.set(-ix * 18 + (iz ? along : 0), TOP, -iz * 18 + (ix ? along : 0));
        g.add(hh);
      }
      g.position.set(0, 0, 0);
      g.children.forEach((c) => c.position.add(cellXZ(i).setY(0)));
    }
  }

  // ---------------- roll animation ----------------
  function startAnim(e) {
    const segs = [{ t: "dice", ms: MONO.DICE_MS }];
    if (e.steps) segs.push({ t: "hop", from: e.from, steps: e.steps, ms: e.steps * MONO.HOP_MS });
    let pos = (e.from + e.steps) % 40;
    segs.push({ t: "land", ms: 50 });
    for (const n of e.notes) {
      if (n.card) segs.push({ t: "card", n, ms: 1400 });
      if (n.move) { segs.push({ t: "hop", from: pos, steps: n.move.steps, ms: Math.abs(n.move.steps) * MONO.HOP_MS + 400 }); pos = (pos + n.move.steps + 40) % 40; }
      if (n.jailed) segs.push({ t: "jail", ms: 400 });
    }
    anim = { e, segs, k: 0, t0: performance.now(), segT: performance.now(), th: [diceThrow(e.d[0], new THREE.Vector3(-40, 0, 40)), diceThrow(e.d[1], new THREE.Vector3(40, 0, 60))], done: new Set() };
    for (const th of anim.th) { th.from.y += TOP; th.to.y += TOP; }
    sfx("dice");
  }
  function step(now) {
    if (!anim && queue.length) startAnim(queue.shift());
    if (!anim) return;
    const seg = anim.segs[anim.k];
    if (!seg) { shown.set(anim.e.id, anim.e.to); anim = null; return; }
    const t = now - anim.segT, e = anim.e, o = figs.get(e.id);
    const p = latest && latest.players.find((q) => q.id === e.id), nm = e.id === myId ? "You" : p ? p.n : "";
    if (seg.t === "dice") {
      let landed = true;
      dice.forEach((d, k) => { if (!diceAt(d, anim.th[k], Math.min(t, seg.ms), seg.ms)) landed = false; });
      if (landed && !anim.done.has("dl")) { anim.done.add("dl"); sfx("hop"); floatMsg(`🎲 ${e.d[0]} + ${e.d[1]} = ${e.d[0] + e.d[1]}${e.d[0] === e.d[1] ? " · doubles!" : ""}`, ""); }
    } else if (seg.t === "hop" && o) {
      const dir = Math.sign(seg.steps) || 1, n = Math.abs(seg.steps), H = (seg.ms - (seg.ms > n * MONO.HOP_MS ? 400 : 0)) / Math.max(1, n);
      const k = Math.min(n - 1, Math.floor(t / H)), u = Math.min(1, (t - k * H) / H);
      const a = cellXZ((seg.from + dir * k + 40) % 40), b = cellXZ((seg.from + dir * (k + 1) + 40) % 40);
      o.root.position.copy(a.clone().lerp(b, ease(u))).setY(TOP + Math.sin(Math.PI * u) * 22);
      o.fig.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
      if (!anim.done.has("h" + anim.k + ":" + k)) { anim.done.add("h" + anim.k + ":" + k); sfx("hop"); }
      shown.set(e.id, (seg.from + dir * Math.min(n, k + (u > 0.5 ? 1 : 0)) + 40) % 40);
    } else if (seg.t === "land" && !anim.done.has("land")) {
      anim.done.add("land");
      for (const n of e.notes) {
        if (n.salary) floatCash(e.id, `+${rupee(n.salary)} salary`, "good");
        if (n.rent) { const to = latest.players.find((q) => q.id === n.to); floatMsg(`💸 ${nm} paid ${rupee(n.rent)} rent to ${to ? (to.id === myId ? "you" : to.n) : ""}`, e.id === myId ? "bad" : n.to === myId ? "good" : ""); sfx(n.to === myId ? "coin" : "hit"); }
        if (n.tax) { floatMsg(`💰 ${nm} paid ${rupee(n.tax)} tax`, e.id === myId ? "bad" : ""); }
        if (n.stuck) floatMsg(`🚓 ${nm} ${e.id === myId ? "are" : "is"} still at the police station`, "");
        if (n.freed) floatMsg(n.freed === "doubles" ? `🎉 Doubles! ${nm} got out of the police station` : `${nm} paid ₹50 and got out`, "");
        if (n.three) floatMsg(`👮 Three doubles! ${nm} went to the police station`, "bad");
        if (n.bankrupt) { const b = latest.players.find((q) => q.id === n.bankrupt); announce(`😵 ${esc(b ? b.n : "")} is bankrupt!`, "Out of the game"); sfx("die"); }
      }
    } else if (seg.t === "card" && !anim.done.has("c" + anim.k)) {
      anim.done.add("c" + anim.k);
      showCard(seg.n.card, seg.n.text);
      sfx(seg.n.card === "lottery" ? "ladder" : "coin");
    } else if (seg.t === "jail" && !anim.done.has("j")) {
      anim.done.add("j"); shown.set(e.id, 10); sfx("die");
      floatMsg(`🚓 ${nm} went to the police station!`, e.id === myId ? "bad" : "");
    }
    if (t >= seg.ms) { anim.k++; anim.segT = now; }
  }

  // ---------------- HUD ----------------
  function floatMsg(text, cls) { const m = $("#snMsg"); m.textContent = text; m.className = "sn-msg show " + (cls || ""); clearTimeout(msgT); msgT = setTimeout(() => m.classList.remove("show"), 2300); }
  function floatCash(id, text, cls) { if (id === myId) floatMsg(text, cls); }
  function showCard(kind, text) {
    const c = $("#mnCard");
    c.innerHTML = `<b>${kind === "lottery" ? "🎟️ Kerala Lottery" : "🏛️ Panchayat"}</b><p>${esc(text)}</p>`;
    c.className = "mn-card show " + kind;
    clearTimeout(c._t); c._t = setTimeout(() => c.classList.remove("show"), 2600);
  }
  const ownerOf = (s, i) => { const v = s.own.find((o) => o[0] === i); return v ? v[1] : null; };
  const housesOn = (s, i) => { const v = s.own.find((o) => o[0] === i); return v ? v[2] : 0; };
  function buildable(s, me) {
    const out = [];
    S.forEach((q, i) => {
      if (q.t !== "prop" || ownerOf(s, i) !== me.id || housesOn(s, i) >= 5) return;
      const grp = S.map((x, k) => (x.t === "prop" && x.group === q.group ? k : -1)).filter((k) => k >= 0);
      const n = grp.filter((k) => ownerOf(s, k) === me.id).length;
      if (!(n === grp.length || (grp.length === 3 && n >= 2))) return;
      if (me.cash < GROUPS[q.group].house) return;
      if (!grp.every((k) => ownerOf(s, k) !== me.id || housesOn(s, k) >= housesOn(s, i))) return;
      out.push(i);
    });
    return out;
  }
  const busy = () => !!anim || queue.length > 0;
  function updateHud(s) {
    const turnP = s.players.find((p) => p.id === s.turn), mine = s.turn === myId && s.phase === "playing";
    const me = s.players.find((p) => p.id === myId);
    const ready = mine && s.animLeft <= 0 && !busy();
    const canRoll = ready && s.state === "roll";
    const btn = $("#snRoll"); btn.disabled = !canRoll; btn.classList.toggle("ready", canRoll);
    let txt;
    if (s.phase === "waiting") txt = s.players.length < 2 ? "Waiting for one more player…" : `Game starts in ${Math.ceil(s.startIn / 1000)}…`;
    else if (s.phase === "results") txt = `Next game in ${Math.ceil(s.nextIn / 1000)}s`;
    else if (turnP) txt = mine ? (s.state === "buy" ? "Buy it or skip?" : "Your turn! Roll the dice") : `${turnP.n}'s turn`;
    else txt = "…";
    $("#snTurn").innerHTML = `<i style="background:${turnP ? turnP.c : "#999"}"></i>${esc(txt)}`;
    $("#snTurnBar").style.width = s.phase === "playing" && s.animLeft <= 0 ? `${Math.min(100, (s.turnLeft / MONO.TURN_MS) * 100)}%` : "0%";
    $("#snTurnWrap").classList.toggle("mine", mine);
    const mins = Math.floor(s.gameLeft / 60000), secs = Math.floor((s.gameLeft % 60000) / 1000);
    $("#snTeams").textContent = s.phase === "playing" ? `⏱ ${mins}:${String(secs).padStart(2, "0")} left` : "";
    $("#snTeams").classList.toggle("hidden", s.phase !== "playing");
    const key = s.players.map((p) => `${p.id}${p.cash}${p.out}${p.jl}${p.id === s.turn}`).join("|") + s.phase;
    if (key !== hudKey) {
      hudKey = key;
      $("#snPlayers").innerHTML = s.players.map((p) => `<li class="${p.id === s.turn ? "turn" : ""} ${p.id === myId ? "me" : ""} ${p.out ? "out" : ""}"><i style="background:${p.c}"></i>
        <span class="nm">${esc(p.n)}${p.b ? " 🤖" : ""}${p.jl ? " 🚓" : ""}<small>${p.out ? "Bankrupt" : `worth ${rupee(p.nw)}`}</small></span><span class="ps mn-cash">${p.out ? "😵" : rupee(p.cash)}</span></li>`).join("");
    }
    // action panel: buy / build / pay to leave the police station
    const panel = $("#mnPanel");
    let html = "";
    if (ready && me && !me.out) {
      if (s.state === "buy" && s.buyAt >= 0) {
        const q = S[s.buyAt];
        const rentTxt = q.t === "prop" ? `Rent ${rupee(q.rent[0])} · with a hotel ${rupee(q.rent[5])}` : q.t === "bus" ? "Rent ₹25, more with every KSRTC stand you own" : "Rent: 4× the dice (10× with both)";
        html = `<div class="mn-offer"><span class="mn-sw" style="background:${q.t === "prop" ? GROUPS[q.group].color : "#999"}"></span><div><b>${esc(q.name)}</b> <small lang="ml">${esc(q.ml)}</small><small>${rentTxt}</small></div></div>
          <div class="mn-btns"><button class="mn-buy" data-mn="buy" ${me.cash < q.price ? "disabled" : ""}>Buy ${rupee(q.price)}</button><button class="mn-skip" data-mn="skip">Skip</button></div>`;
      } else if (s.state === "roll") {
        const b = buildable(s, me);
        if (me.jl) html += `<div class="mn-btns"><button class="mn-buy" data-mn="payjail" ${me.cash < MONO.JAIL_FEE ? "disabled" : ""}>🚓 Pay ₹50 to leave</button></div>`;
        if (b.length) html += `<div class="mn-build"><small>Build houses (before you roll):</small>${b.map((i) => `<button data-mn="build" data-i="${i}"><span style="background:${GROUPS[S[i].group].color}"></span>${esc(S[i].name)} ${housesOn(s, i) === 4 ? "🏨" : "🏠"} ${rupee(GROUPS[S[i].group].house)}</button>`).join("")}</div>`;
      }
    }
    const pk = html + (me ? me.cash : "");
    if (pk !== panelKey) { panelKey = pk; panel.innerHTML = html; }
    panel.classList.toggle("hidden", !html);
    // results
    const res = $("#snResults");
    if (s.phase === "results" && s.results) {
      if (res.classList.contains("hidden")) {
        const r = s.results, mr = r.players.find((p) => p.id === myId), top = r.players[0];
        $("#snResTitle").textContent = top ? `🏆 ${top.id === myId ? "You are" : top.name + " is"} the richest in Kerala!` : "Game over";
        $("#snResList").innerHTML = r.players.map((p) => `<li class="${p.id === myId ? "me" : ""}"><span>${["🥇", "🥈", "🥉"][p.place - 1] || p.place}</span><i style="background:${p.color}"></i><b>${esc(p.name)}</b><small>${p.out ? "Bankrupt" : `Worth ${rupee(p.worth)} · ${p.places} places`}</small><em>+${p.coins} 🪙</em></li>`).join("");
        $("#snResMe").textContent = mr ? `You earned ${mr.coins} coins` : "";
        res.classList.remove("hidden");
        sfx(mr && mr.place === 1 ? "ladder" : "kill");
      }
      $("#snResNext").textContent = `Next game in ${Math.ceil(s.nextIn / 1000)}s`;
    } else res.classList.add("hidden");
    if (s.turn !== lastTurn) { lastTurn = s.turn; if (mine) { sfx("coin"); if (navigator.vibrate) navigator.vibrate(30); } }
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-mn]");
    if (!b || !latest || latest.mode !== "mono") return;
    const a = b.dataset.mn;
    if (a === "build") { socket.emit("input", { build: +b.dataset.i }); sfx("coin"); }
    else socket.emit("input", { [a]: 1 });
    if (a === "buy") sfx("kill");
  });
  // tap a square to see what it is
  renderer.domElement.addEventListener("pointerdown", (e) => {
    if (!latest || latest.mode !== "mono") return;
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = new THREE.Vector3();
    if (!ray.ray.intersectPlane(plane, hit)) return;
    const gx = Math.round(hit.x / C + 5), gy = Math.round(hit.z / C + 5);
    const i = S.findIndex((q, k) => { const [x, y] = MONO.cell(k); return x === gx && y === gy; });
    if (i < 0) return;
    const q = S[i], own = latest.players.find((p) => p.id === ownerOf(latest, i));
    const info = $("#mnInfo");
    info.innerHTML = `<b>${ICON[q.t] || ""} ${esc(q.name)}</b> <small lang="ml">${esc(q.ml)}</small>${q.price ? `<span>Price ${rupee(q.price)}${own ? ` · owned by ${esc(own.n)}` : " · for sale"}</span>` : ""}${q.t === "prop" ? `<span>Rent ${q.rent.map((v, k) => (k === 5 ? "🏨" : k ? "🏠".repeat(k) : "") + rupee(v)).join(" · ")}</span><span>House ${rupee(GROUPS[q.group].house)}</span>` : q.t === "tax" ? `<span>Pay ${rupee(q.amount)}</span>` : ""}`;
    info.classList.add("show"); clearTimeout(info._t); info._t = setTimeout(() => info.classList.remove("show"), 3500);
  });

  return {
    start(res) {
      if (!built) build();
      myId = res.id; latest = null; anim = null; queue.length = 0; hudKey = ""; panelKey = ""; lastTurn = null;
      for (const o of figs.values()) board.remove(o.root);
      figs.clear(); shown.clear();
      $("#snUi").classList.remove("hidden"); $("#snResults").classList.add("hidden");
      document.body.classList.add("mono-ui");
      renderer.shadowMap.enabled = !isTouch;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.5 : 2));
    },
    stop() {
      $("#snUi").classList.add("hidden"); $("#snResults").classList.add("hidden"); $("#mnPanel").classList.add("hidden");
      document.body.classList.remove("mono-ui");
      for (const o of figs.values()) board.remove(o.root);
      figs.clear(); shown.clear(); anim = null; queue.length = 0; latest = null;
    },
    snap(s) {
      const first = !latest;
      latest = s;
      for (const e of s.events) {
        if (e.type === "mroll") { if (!first) queue.push(e); }
        else if (e.type === "mbuy") { const p = s.players.find((q) => q.id === e.id); floatMsg(`🏷️ ${e.id === myId ? "You" : p ? p.n : ""} bought ${S[e.at].name}${e.set ? ". Can build houses now!" : ""}`, e.id === myId ? "good" : ""); }
        else if (e.type === "mhouse") { const p = s.players.find((q) => q.id === e.id); floatMsg(`${e.houses === 5 ? "🏨 Hotel" : "🏠 House"} built on ${S[e.at].name}${p && e.id !== myId ? " by " + p.n : ""}`, e.id === myId ? "good" : ""); sfx("ladder"); }
        else if (e.type === "game_start") { announce("🏷️ Kerala Kachavadam", "Buy places, collect rent, build houses. Don't go bankrupt!"); hudKey = ""; shown.clear(); }
        else if (e.type === "joined") pushFeed(`<b>${esc(e.name)}</b> <span class="dist">${esc(e.district)}</span> joined`, "info");
        else if (e.type === "left") pushFeed(`<b>${esc(e.name)}</b> left`, "info");
      }
      const live = new Set(s.players.filter((p) => !p.out).map((p) => p.id));
      for (const p of s.players) if (!p.out) ensureFig(p);
      for (const [id, o] of figs) if (!live.has(id)) { board.remove(o.root); figs.delete(id); }
      // players not moving stand where the server says
      for (const p of s.players) if (!(anim && anim.e.id === p.id) && !queue.some((e) => e.id === p.id)) shown.set(p.id, p.pos);
      drawOwnership(s);
      updateHud(s);
    },
    roll() { if (latest && latest.turn === myId && latest.state === "roll" && !busy() && latest.animLeft <= 0) socket.emit("input", { roll: 1 }); },
    key(code, down) {
      if (!down || !latest || latest.turn !== myId || latest.state !== "buy") return;
      if (code === "KeyB") socket.emit("input", { buy: 1 });
      if (code === "KeyS") socket.emit("input", { skip: 1 });
    },
    frame(dt) {
      const now = performance.now();
      if (latest) {
        step(now);
        for (const p of latest.players) {
          const o = figs.get(p.id); if (!o) continue;
          const moving = anim && anim.e.id === p.id && anim.segs[anim.k] && anim.segs[anim.k].t === "hop";
          if (!moving) o.root.position.lerp(spot(p.id, shown.get(p.id) ?? p.pos), Math.min(1, dt * 8));
          o.fig.position.y = latest.turn === p.id && !anim ? Math.abs(Math.sin(now / 220)) * 4 : 0;
        }
      }
      const aspect = renderer.domElement.clientWidth / Math.max(1, renderer.domElement.clientHeight);
      if (Math.abs(camera.aspect - aspect) > 0.001) { camera.aspect = aspect; camera.updateProjectionMatrix(); }
      const fit = aspect < 1.5 ? 1.15 : 1;
      let focus = new THREE.Vector3(0, 0, 20), dist = 1;
      if (anim && anim.segs[anim.k] && anim.segs[anim.k].t === "hop") { const o = figs.get(anim.e.id); if (o) { focus = focus.lerp(o.root.position.clone(), 0.35); dist = 0.86; } }
      camT.lerp(focus, Math.min(1, dt * 2));
      camP.lerp(camT.clone().add(new THREE.Vector3(0, 760 * dist * fit, 600 * dist * fit)), Math.min(1, dt * 2));
      camera.position.copy(camP); camera.lookAt(camT);
      renderer.render(scene, camera);
    },
  };
}
