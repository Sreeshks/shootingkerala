/* Shooting Kerala — browser client */
(() => {
  "use strict";
  const { WORLD, C, WEAPONS, DISTRICTS, PADAM, KULAM, ROAD, RECTS, TREES } = SK;

  // ---------------- helpers ----------------
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const lerp = (a, b, t) => a + (b - a) * t;
  const lerpAng = (a, b, t) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * t; };
  const store = {
    get(k, d) { try { const v = localStorage.getItem("sk-" + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem("sk-" + k, JSON.stringify(v)); } catch { /* private mode */ } },
  };
  const ordinal = (n) => n + (["th", "st", "nd", "rd"][(n % 100 - 20) % 10] || ["th", "st", "nd", "rd"][n % 100] || "th");
  const placeLabel = (i, crowned) => (i === 0 ? (crowned ? "👑" : "1st") : i === 1 ? "🥈" : i === 2 ? "🥉" : ordinal(i + 1));
  const rankSort = (a, b) => b.k - a.k || a.de - b.de || b.pt - a.pt;
  // deterministic random for map decoration
  let seed = 7;
  const srand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  const isTouch = "ontouchstart" in window || matchMedia("(pointer: coarse)").matches;
  if (isTouch) document.body.classList.add("touch");

  // ---------------- home screen ----------------
  const nameIn = $("#nameIn"), districtIn = $("#districtIn"), codeIn = $("#codeIn");
  districtIn.innerHTML = DISTRICTS.map((d) => `<option>${d}</option>`).join("");
  nameIn.value = store.get("name", "");
  districtIn.value = store.get("district", "Ernakulam");
  const urlRoom = new URLSearchParams(location.search).get("room");
  if (urlRoom) codeIn.value = urlRoom.toUpperCase().slice(0, 4);
  let wallet = store.get("wallet", 0);
  $("#walletAmt").textContent = wallet;

  function setErr(msg) { $("#homeErr").textContent = msg || ""; }

  const socket = io({ transports: ["websocket", "polling"] });
  socket.on("connect_error", () => setErr("Can't reach the game server. Check your internet and try again."));
  socket.on("disconnect", () => { if (inGame) { exitGame(); setErr("Disconnected from the server. Tap a button to play again."); } });

  function join(mode) {
    const name = nameIn.value.trim();
    if (!name) { setErr("Enter your name first."); nameIn.focus(); return; }
    if (mode === "join" && codeIn.value.trim().length < 4) { setErr("Enter the 4-letter room code your friend shared."); codeIn.focus(); return; }
    store.set("name", name);
    store.set("district", districtIn.value);
    setErr("");
    document.querySelectorAll(".home-card .btn").forEach((b) => (b.disabled = true));
    socket.emit("join", { mode, name, district: districtIn.value, code: codeIn.value, bots: $("#botsIn").checked }, (res) => {
      document.querySelectorAll(".home-card .btn").forEach((b) => (b.disabled = false));
      if (!res || !res.ok) { setErr(res ? res.error : "Couldn't join. Try again."); return; }
      startGame(res);
    });
  }
  $("#quickBtn").onclick = () => join("quick");
  $("#createBtn").onclick = () => join("create");
  $("#joinBtn").onclick = () => join("join");
  codeIn.addEventListener("keydown", (e) => { if (e.key === "Enter") join("join"); });
  nameIn.addEventListener("keydown", (e) => { if (e.key === "Enter") join("quick"); });

  // ---------------- game state ----------------
  let inGame = false, myId = null, roomCode = "";
  let snaps = [], latest = null, clockOffset = null;
  const me = { x: 0, y: 0, alive: false, a: 0 };
  let effects = [], feed = [], announceQ = [], announceUntil = 0;
  let prevPlaces = new Map(), lastPhase = null, matchKey = null, banked = 0;
  let lastMyAlive = true, killedByText = "";
  let sbOpen = false, sbTab = "players";

  function startGame(res) {
    myId = res.id; roomCode = res.code; inGame = true;
    snaps = []; latest = null; effects = []; feed = []; announceQ = []; prevPlaces = new Map();
    lastPhase = null; banked = 0; matchKey = null; lastMyAlive = true;
    $("#home").classList.add("hidden");
    $("#hud").classList.remove("hidden");
    $("#roomCode").textContent = roomCode;
    $("#feed").innerHTML = "";
    if (isTouch) {
      $("#touch").classList.remove("hidden");
      if (innerHeight > innerWidth) { $("#rotate").classList.remove("hidden"); setTimeout(() => $("#rotate").classList.add("hidden"), 4000); }
    }
    history.replaceState(null, "", "?room=" + roomCode);
    pushFeed(`You joined room <b>${esc(roomCode)}</b>. Share the code with friends!`, "info");
    audioInit();
  }

  function bankCoins() {
    const mine = latest && latest.players.find((p) => p.id === myId);
    if (!mine) return;
    const add = Math.max(0, mine.co - banked);
    if (add) { wallet += add; banked += add; store.set("wallet", wallet); }
  }

  function exitGame() {
    bankCoins();
    inGame = false;
    socket.emit("leave");
    ["#hud", "#death", "#results", "#scoreboard", "#touch"].forEach((s) => $(s).classList.add("hidden"));
    $("#home").classList.remove("hidden");
    $("#walletAmt").textContent = wallet;
    codeIn.value = roomCode;
  }
  $("#leaveBtn").onclick = exitGame;

  $("#copyBtn").onclick = () => {
    const link = `${location.origin}${location.pathname}?room=${roomCode}`;
    const done = () => { $("#copyBtn").textContent = "Copied"; setTimeout(() => ($("#copyBtn").textContent = "Copy"), 1500); };
    if (navigator.clipboard) navigator.clipboard.writeText(link).then(done, done); else done();
  };

  // ---------------- network ----------------
  socket.on("snap", (s) => {
    if (!inGame) return;
    const now = Date.now();
    const sample = s.t - now;
    clockOffset = clockOffset == null ? sample : Math.min(clockOffset + 2, sample) * 0.1 + clockOffset * 0.9;
    s.recv = now;
    snaps.push(s);
    if (snaps.length > 30) snaps.shift();
    latest = s;
    handleEvents(s);
    handlePhase(s);
    updateHud(s);
  });

  function handleEvents(s) {
    for (const e of s.events) {
      switch (e.type) {
        case "shot": {
          effects.push({ k: "flash", x: e.x, y: e.y, t: performance.now(), life: 70 });
          sfx("shot", e.x, e.y);
          break;
        }
        case "spark": effects.push({ k: "spark", x: e.x, y: e.y, t: performance.now(), life: 160 }); break;
        case "blocked": effects.push({ k: "ring", x: e.x, y: e.y, t: performance.now(), life: 250 }); break;
        case "hit":
          effects.push({ k: "dmg", x: e.x + (Math.random() * 20 - 10), y: e.y - 20, txt: "-" + e.dmg, t: performance.now(), life: 700, mine: e.by === myId });
          if (e.id === myId || e.by === myId) sfx("hit");
          break;
        case "pickup":
          effects.push({ k: "dmg", x: e.x, y: e.y - 16, txt: "+25 🥭", heal: true, t: performance.now(), life: 900 });
          if (e.id === myId) sfx("coin");
          break;
        case "kill": onKill(e); break;
        case "new_leader":
          if (s.players.length > 1) queueAnnounce(e.id === myId ? "You're No. 1! 👑" : `${esc(e.name)} is now No. 1! 👑`, esc(e.district));
          break;
        case "joined": pushFeed(`<b>${esc(e.name)}</b> <span class="dist">${esc(e.district)}</span> joined`, "info"); break;
        case "left": pushFeed(`<b>${esc(e.name)}</b> left`, "info"); break;
        case "match_start": banked = 0; break;
      }
    }
  }

  function onKill(e) {
    const v = e.victim, k = e.killer;
    effects.push({ k: "puff", x: 0, y: 0, id: v.id, t: performance.now(), life: 600 });
    const vp = findPlayer(v.id);
    if (vp) Object.assign(effects[effects.length - 1], { x: vp.x, y: vp.y });
    const mineK = k && k.id === myId, mineV = v.id === myId;
    const line = k && k.id !== v.id
      ? `<b style="color:${k.color}">${esc(k.name)}</b> <span class="dist">${esc(k.district)}</span> 🔫 <b style="color:${v.color}">${esc(v.name)}</b> <span class="dist">${esc(v.district)}</span>`
      : `<b>${esc(v.name)}</b> fell`;
    pushFeed(line, mineK || mineV ? "me" : "");
    if (mineV) {
      killedByText = k && k.id !== v.id ? `Taken down by <b>${esc(k.name)}</b> <small>(${esc(k.district)})</small>` : "You fell";
      sfx("die");
    }
    if (mineK) {
      sfx("kill");
      queueAnnounce(`+${C.KILL_POINTS} points`, `+${C.KILL_COINS} coins`);
      for (const b of e.bonus) queueAnnounce(b.label + "!", `+${b.coins} bonus coins`);
    }
  }

  function findPlayer(id) { return latest && latest.players.find((p) => p.id === id); }

  function handlePhase(s) {
    if (s.phase !== lastPhase) {
      if (s.phase === "results") showResults(s);
      else { $("#results").classList.add("hidden"); if (lastPhase === "results") queueAnnounce("New match! Fight!", "Everyone starts at 0"); }
      lastPhase = s.phase;
    }
    if (s.phase === "results") $("#nextIn").textContent = Math.ceil(s.timeLeft / 1000);
  }

  // ---------------- input ----------------
  const keys = new Set();
  const mouse = { x: innerWidth / 2, y: innerHeight / 2, down: false };
  const touchIn = { mx: 0, my: 0, aimX: 0, aimY: 0, aiming: false };
  let wantReload = false;

  addEventListener("keydown", (e) => {
    if (!inGame) return;
    keys.add(e.code);
    if (e.code === "KeyR") wantReload = true;
    if (e.code === "Tab") { e.preventDefault(); openSb(true); }
  });
  addEventListener("keyup", (e) => { keys.delete(e.code); if (e.code === "Tab") openSb(false); });
  addEventListener("blur", () => { keys.clear(); mouse.down = false; });
  const cv = $("#game");
  cv.addEventListener("mousemove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
  cv.addEventListener("mousedown", (e) => { if (e.button === 0) mouse.down = true; audioInit(); });
  addEventListener("mouseup", () => (mouse.down = false));
  cv.addEventListener("contextmenu", (e) => e.preventDefault());

  // touch sticks
  const sticks = { L: { id: null, el: $("#stickL") }, R: { id: null, el: $("#stickR") } };
  function stickCenter(el) { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, rad: r.width / 2 }; }
  function moveKnob(st, dx, dy) { st.el.firstElementChild.style.transform = `translate(${dx}px, ${dy}px)`; }
  function stickUpdate(st, t) {
    const c = stickCenter(st.el);
    let dx = t.clientX - c.x, dy = t.clientY - c.y;
    const d = Math.hypot(dx, dy), max = c.rad;
    if (d > max) { dx = (dx / d) * max; dy = (dy / d) * max; }
    moveKnob(st, dx, dy);
    return { nx: dx / max, ny: dy / max };
  }
  addEventListener("touchstart", (e) => {
    if (!inGame) return;
    audioInit();
    for (const t of e.changedTouches) {
      if (t.target.closest && t.target.closest("button")) continue;
      const side = t.clientX < innerWidth / 2 ? "L" : "R";
      if (sticks[side].id == null) { sticks[side].id = t.identifier; onStick(side, t); }
    }
  }, { passive: true });
  addEventListener("touchmove", (e) => {
    if (!inGame) return;
    for (const t of e.changedTouches) for (const side of ["L", "R"]) if (sticks[side].id === t.identifier) onStick(side, t);
  }, { passive: true });
  const endTouch = (e) => {
    for (const t of e.changedTouches) for (const side of ["L", "R"]) if (sticks[side].id === t.identifier) {
      sticks[side].id = null; moveKnob(sticks[side], 0, 0);
      if (side === "L") { touchIn.mx = 0; touchIn.my = 0; } else touchIn.aiming = false;
    }
  };
  addEventListener("touchend", endTouch);
  addEventListener("touchcancel", endTouch);
  function onStick(side, t) {
    const v = stickUpdate(sticks[side], t);
    if (side === "L") { touchIn.mx = v.nx; touchIn.my = v.ny; }
    else { if (Math.hypot(v.nx, v.ny) > 0.25) { touchIn.aimX = v.nx; touchIn.aimY = v.ny; } touchIn.aiming = Math.hypot(v.nx, v.ny) > 0.4; }
  }
  $("#reloadBtn").onclick = () => (wantReload = true);
  $("#scoreBtn").onclick = () => openSb(!sbOpen);

  function readInput() {
    let mx = 0, my = 0, fire = false, a = me.a;
    if (keys.has("KeyW") || keys.has("ArrowUp")) my -= 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) my += 1;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) mx -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) mx += 1;
    if (isTouch && (touchIn.mx || touchIn.my)) { mx = touchIn.mx; my = touchIn.my; }
    if (isTouch && (touchIn.aimX || touchIn.aimY)) { a = Math.atan2(touchIn.aimY, touchIn.aimX); fire = touchIn.aiming; }
    else {
      const wx = cam.x + (mouse.x - innerWidth / 2) / cam.z, wy = cam.y + (mouse.y - innerHeight / 2) / cam.z;
      a = Math.atan2(wy - me.y, wx - me.x);
      fire = mouse.down;
    }
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    return { mx, my, a, fire };
  }

  // ---------------- audio ----------------
  let actx = null, muted = store.get("muted", false);
  function audioInit() { if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch { actx = null; } } else if (actx.state === "suspended") actx.resume(); }
  addEventListener("keydown", (e) => { if (e.code === "KeyM") { muted = !muted; store.set("muted", muted); } });
  function sfx(kind, x, y) {
    if (!actx || muted) return;
    let vol = 0.25;
    if (x != null) { const d = Math.hypot(x - me.x, y - me.y); vol = 0.22 * Math.max(0, 1 - d / 1100); if (vol < 0.01) return; }
    const t = actx.currentTime;
    const g = actx.createGain(); g.connect(actx.destination);
    if (kind === "shot") {
      const len = 0.09, buf = actx.createBuffer(1, actx.sampleRate * len, actx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
      const src = actx.createBufferSource(); src.buffer = buf;
      const f = actx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 2200;
      src.connect(f).connect(g); g.gain.value = vol; src.start(t);
      return;
    }
    const tones = { hit: [[300, 0.05]], kill: [[660, 0.08], [990, 0.12]], coin: [[1200, 0.06], [1600, 0.08]], die: [[220, 0.12], [140, 0.2]] }[kind] || [[440, 0.1]];
    let at = t;
    for (const [freq, dur] of tones) {
      const o = actx.createOscillator(); o.type = kind === "die" ? "sawtooth" : "square"; o.frequency.value = freq;
      const og = actx.createGain(); og.gain.setValueAtTime(0.0001, at); og.gain.exponentialRampToValueAtTime(vol * 0.5, at + 0.01); og.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      o.connect(og).connect(actx.destination); o.start(at); o.stop(at + dur + 0.02); at += dur * 0.8;
    }
  }

  // ---------------- map pre-render ----------------
  const mapCv = document.createElement("canvas");
  mapCv.width = WORLD.w; mapCv.height = WORLD.h;
  const miniCv = document.createElement("canvas");
  const sprites = {};

  function roundRect(g, x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }

  function renderMap() {
    const g = mapCv.getContext("2d");
    seed = 7;
    // grass
    g.fillStyle = "#5c9a48"; g.fillRect(0, 0, WORLD.w, WORLD.h);
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = srand() < 0.5 ? "rgba(40,90,30,0.18)" : "rgba(160,200,90,0.14)";
      g.beginPath(); g.arc(srand() * WORLD.w, srand() * WORLD.h, 4 + srand() * 18, 0, Math.PI * 2); g.fill();
    }
    // road (mud)
    g.fillStyle = "#b9814f"; g.fillRect(ROAD.x, ROAD.y, ROAD.w, ROAD.h);
    g.fillStyle = "rgba(90,50,20,0.25)"; g.fillRect(0, ROAD.y + 18, WORLD.w, 6); g.fillRect(0, ROAD.y + ROAD.h - 24, WORLD.w, 6);
    for (let i = 0; i < 160; i++) { g.fillStyle = "rgba(255,230,190,0.18)"; g.fillRect(srand() * WORLD.w, ROAD.y + srand() * ROAD.h, 3, 3); }
    // padam (paddy field) with varambu (bunds)
    g.fillStyle = "#86b85a"; g.fillRect(PADAM.x, PADAM.y, PADAM.w, PADAM.h);
    g.fillStyle = "rgba(90,140,170,0.25)"; g.fillRect(PADAM.x, PADAM.y, PADAM.w, PADAM.h);
    g.strokeStyle = "#2f6a2c"; g.lineWidth = 3;
    for (let y = PADAM.y + 14; y < PADAM.y + PADAM.h; y += 16) for (let x = PADAM.x + 8; x < PADAM.x + PADAM.w; x += 14) {
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3, y - 7); g.moveTo(x, y); g.lineTo(x + 3, y - 7); g.stroke();
    }
    g.fillStyle = "#9b7445";
    for (let x = PADAM.x; x <= PADAM.x + PADAM.w; x += PADAM.w / 3) g.fillRect(x - 5, PADAM.y, 10, PADAM.h);
    g.fillRect(PADAM.x, PADAM.y + PADAM.h / 2 - 5, PADAM.w, 10);
    g.strokeStyle = "#9b7445"; g.lineWidth = 10; g.strokeRect(PADAM.x, PADAM.y, PADAM.w, PADAM.h);
    // kulam (pond) with kadavu steps
    g.save(); g.translate(KULAM.cx, KULAM.cy);
    g.fillStyle = "#a0582f"; g.beginPath(); g.ellipse(0, 0, KULAM.rx + 16, KULAM.ry + 16, 0, 0, Math.PI * 2); g.fill();
    const grad = g.createRadialGradient(0, 0, 20, 0, 0, KULAM.rx);
    grad.addColorStop(0, "#2c6f8f"); grad.addColorStop(1, "#4b9cbf");
    g.fillStyle = grad; g.beginPath(); g.ellipse(0, 0, KULAM.rx, KULAM.ry, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "rgba(255,255,255,0.25)"; g.lineWidth = 2;
    for (let i = 0; i < 14; i++) { const rx = srand() * KULAM.rx * 1.2 - KULAM.rx * 0.6, ry = srand() * KULAM.ry * 1.2 - KULAM.ry * 0.6; g.beginPath(); g.ellipse(rx, ry, 18 + srand() * 20, 5, 0, 0, Math.PI * 2); g.stroke(); }
    // lotus pads
    for (let i = 0; i < 9; i++) { g.fillStyle = "#3f8f4a"; const lx = srand() * 300 - 150, ly = srand() * 160 - 60; g.beginPath(); g.arc(lx, ly, 9, 0.3, Math.PI * 2); g.lineTo(lx, ly); g.fill(); if (i % 3 === 0) { g.fillStyle = "#f4a7c0"; g.beginPath(); g.arc(lx + 3, ly - 2, 4, 0, Math.PI * 2); g.fill(); } }
    g.restore();
    g.fillStyle = "#b65b34";
    for (let i = 0; i < 4; i++) g.fillRect(KULAM.cx - 70 + i * 6, KULAM.cy - KULAM.ry - 14 + i * 10, 140 - i * 12, 9);
    // tharavadu floor (red oxide) + courtyard
    g.fillStyle = "#9c3a2b"; g.fillRect(1700, 120, 550, 440);
    g.strokeStyle = "rgba(0,0,0,0.12)"; g.lineWidth = 1;
    for (let x = 1700; x < 2250; x += 30) { g.beginPath(); g.moveTo(x, 120); g.lineTo(x, 560); g.stroke(); }
    for (let y = 120; y < 560; y += 30) { g.beginPath(); g.moveTo(1700, y); g.lineTo(2250, y); g.stroke(); }
    g.fillStyle = "#6e8f5a"; g.fillRect(2040, 230, 120, 120); // nadumuttam
    g.fillStyle = "#c8a24a"; g.beginPath(); g.arc(2100, 290, 14, 0, Math.PI * 2); g.fill(); // thulasi thara
    // solid rects
    for (const b of RECTS) {
      if (b.kind === "house") { g.fillStyle = "#5b3420"; g.fillRect(b.x, b.y, b.w, b.h); g.fillStyle = "#7a4a2a"; g.fillRect(b.x + 3, b.y + 3, b.w - 6, b.h - 6); }
      else if (b.kind === "laterite") {
        g.fillStyle = "#a9472c"; g.fillRect(b.x, b.y, b.w, b.h);
        g.strokeStyle = "rgba(60,20,10,0.45)"; g.lineWidth = 1.5;
        const horiz = b.w > b.h;
        for (let i = 0; i < (horiz ? b.w : b.h); i += 26) { g.beginPath(); if (horiz) { g.moveTo(b.x + i, b.y); g.lineTo(b.x + i, b.y + b.h); } else { g.moveTo(b.x, b.y + i); g.lineTo(b.x + b.w, b.y + i); } g.stroke(); }
        g.fillStyle = "rgba(60,20,10,0.25)"; for (let i = 0; i < 12; i++) g.fillRect(b.x + srand() * b.w, b.y + srand() * b.h, 2, 2);
      } else if (b.kind === "shop") {
        g.fillStyle = "#7a2f1f"; g.fillRect(b.x - 8, b.y - 8, b.w + 16, b.h + 16);
        g.fillStyle = "#c0502f"; g.fillRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8);
        g.strokeStyle = "rgba(80,20,10,0.5)"; g.lineWidth = 2;
        for (let y = b.y; y < b.y + b.h; y += 12) { g.beginPath(); g.moveTo(b.x - 4, y); g.lineTo(b.x + b.w + 4, y); g.stroke(); }
        g.fillStyle = "#3b2a1a"; g.fillRect(b.x - 4, b.y + b.h / 2 - 3, b.w + 8, 6);
        roundRect(g, b.x + 20, b.y + b.h + 10, b.w - 40, 0, 0);
        g.fillStyle = "#fbf3df"; roundRect(g, b.x + 25, b.y + 34, b.w - 50, 60, 8); g.fill();
        g.fillStyle = "#2b1d12"; g.textAlign = "center"; g.font = "700 26px 'Baloo Chettan 2', sans-serif";
        g.fillText("ചായക്കട", b.x + b.w / 2, b.y + 66);
        g.font = "600 15px 'Baloo Chettan 2', sans-serif"; g.fillText("CHAYAKADA", b.x + b.w / 2, b.y + 86);
      } else if (b.kind === "bench") { g.fillStyle = "#6b4426"; g.fillRect(b.x, b.y, b.w, b.h); g.fillStyle = "#8a5a33"; g.fillRect(b.x, b.y + 3, b.w, 5); }
      else if (b.kind === "auto") {
        g.fillStyle = "rgba(0,0,0,0.25)"; roundRect(g, b.x + 4, b.y + 6, b.w, b.h, 14); g.fill();
        g.fillStyle = b.color; roundRect(g, b.x, b.y, b.w, b.h, 14); g.fill();
        g.fillStyle = "#1c1c1c"; roundRect(g, b.x + 22, b.y + 3, b.w - 26, b.h - 6, 8); g.fill();
        g.fillStyle = "#cfe8ff"; g.fillRect(b.x + 12, b.y + 8, 8, b.h - 16);
      }
    }
    // tree trunks
    for (const t of TREES) { g.fillStyle = "rgba(0,0,0,0.25)"; g.beginPath(); g.arc(t.x + 5, t.y + 6, t.r, 0, Math.PI * 2); g.fill(); g.fillStyle = t.kind === "mango" ? "#5a3b22" : "#7a5a3a"; g.beginPath(); g.arc(t.x, t.y, t.r, 0, Math.PI * 2); g.fill(); }

    // minimap
    miniCv.width = 180; miniCv.height = 120;
    miniCv.getContext("2d").drawImage(mapCv, 0, 0, 180, 120);

    // canopy sprites
    sprites.coconut = makeSprite(160, (g, c) => {
      for (let i = 0; i < 9; i++) {
        const ang = (i / 9) * Math.PI * 2;
        g.save(); g.translate(c, c); g.rotate(ang);
        g.fillStyle = i % 2 ? "#2f7a34" : "#3f9443";
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(36, -16, 74, 0); g.quadraticCurveTo(36, 14, 0, 0); g.fill();
        g.strokeStyle = "rgba(20,60,20,0.6)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(4, 0); g.lineTo(70, 0); g.stroke();
        g.restore();
      }
      g.fillStyle = "#6b4a1f";
      [[-6, -4], [5, -5], [0, 6], [-7, 6], [7, 5]].forEach(([dx, dy]) => { g.beginPath(); g.arc(c + dx, c + dy, 6, 0, Math.PI * 2); g.fill(); });
    });
    sprites.mango = makeSprite(250, (g, c) => {
      const rnd = () => srand();
      for (let i = 0; i < 22; i++) {
        const a = rnd() * Math.PI * 2, d = rnd() * 70;
        g.fillStyle = i % 3 ? "#2c6b2f" : "#3d8240";
        g.beginPath(); g.arc(c + Math.cos(a) * d, c + Math.sin(a) * d, 36 + rnd() * 18, 0, Math.PI * 2); g.fill();
      }
      for (let i = 0; i < 9; i++) { const a = rnd() * Math.PI * 2, d = rnd() * 80; g.fillStyle = "#f2b632"; g.beginPath(); g.ellipse(c + Math.cos(a) * d, c + Math.sin(a) * d, 6, 8, a, 0, Math.PI * 2); g.fill(); }
    });
  }
  function makeSprite(size, draw) { const c = document.createElement("canvas"); c.width = c.height = size; draw(c.getContext("2d"), size / 2); return c; }
  const treeRot = TREES.map((t, i) => (i * 1.7) % (Math.PI * 2));

  // ---------------- render ----------------
  const ctx = cv.getContext("2d");
  const cam = { x: WORLD.w / 2, y: WORLD.h / 2, z: 1 };
  let dpr = 1;
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    cam.z = Math.max(0.5, Math.min(1.25, Math.max(innerWidth, innerHeight) / (isTouch ? 1050 : 1350)));
  }
  addEventListener("resize", resize);
  resize();

  // interpolate other players ~100ms in the past
  function interpPlayers() {
    if (!snaps.length) return [];
    const renderT = Date.now() + (clockOffset || 0) - 100;
    let a = snaps[0], b = snaps[snaps.length - 1];
    for (let i = snaps.length - 1; i > 0; i--) if (snaps[i - 1].t <= renderT) { a = snaps[i - 1]; b = snaps[i]; break; }
    const t = b.t === a.t ? 1 : Math.max(0, Math.min(1, (renderT - a.t) / (b.t - a.t)));
    const prev = new Map(a.players.map((p) => [p.id, p]));
    return latest.players.map((p) => {
      const bp = b.players.find((q) => q.id === p.id) || p, ap = prev.get(p.id);
      if (!ap || !ap.al || !bp.al) return { ...p, x: bp.x, y: bp.y, a: bp.a };
      return { ...p, x: lerp(ap.x, bp.x, t), y: lerp(ap.y, bp.y, t), a: lerpAng(ap.a, bp.a, t) };
    });
  }

  let lastFrame = performance.now(), lastSend = 0;
  function frame(nowP) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (nowP - lastFrame) / 1000);
    lastFrame = nowP;
    if (!inGame || !latest) { drawIdle(); return; }

    const mine = latest.players.find((p) => p.id === myId);
    const inp = readInput();
    me.a = inp.a;
    // local prediction
    if (mine) {
      if (!mine.al || latest.phase !== "playing") { me.x = mine.x; me.y = mine.y; }
      else {
        if (!lastMyAlive) { me.x = mine.x; me.y = mine.y; }
        const pos = SK.step(me.x, me.y, inp.mx, inp.my, dt);
        me.x = pos.x; me.y = pos.y;
        const ex = mine.x - me.x, ey = mine.y - me.y, err = Math.hypot(ex, ey);
        if (err > 110) { me.x = mine.x; me.y = mine.y; }
        else if (!inp.mx && !inp.my && err > 2) { me.x += ex * 0.15; me.y += ey * 0.15; }
      }
      updateDeath(mine);
    }
    if (nowP - lastSend > 33) {
      socket.emit("input", { mx: +inp.mx.toFixed(2), my: +inp.my.toFixed(2), a: +inp.a.toFixed(3), fire: inp.fire && !sbOpen, reload: wantReload });
      wantReload = false; lastSend = nowP;
    }

    cam.x = lerp(cam.x, me.x, Math.min(1, dt * 10));
    cam.y = lerp(cam.y, me.y, Math.min(1, dt * 10));
    draw(nowP, interpPlayers());
    drawMinimap();
  }
  requestAnimationFrame(frame);

  function drawIdle() {
    if (!mapCv.width) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const t = performance.now() / 20000;
    cam.x = WORLD.w / 2 + Math.cos(t) * 500; cam.y = WORLD.h / 2 + Math.sin(t) * 300;
    ctx.setTransform(dpr * cam.z, 0, 0, dpr * cam.z, (innerWidth / 2 - cam.x * cam.z) * dpr, (innerHeight / 2 - cam.y * cam.z) * dpr);
    ctx.fillStyle = "#3f7d45"; ctx.fillRect(-2000, -2000, WORLD.w + 4000, WORLD.h + 4000);
    ctx.drawImage(mapCv, 0, 0);
    drawCanopies(null);
  }

  function draw(nowP, players) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#2c5a31"; ctx.fillRect(0, 0, innerWidth, innerHeight);
    ctx.setTransform(dpr * cam.z, 0, 0, dpr * cam.z, (innerWidth / 2 - cam.x * cam.z) * dpr, (innerHeight / 2 - cam.y * cam.z) * dpr);
    ctx.drawImage(mapCv, 0, 0);
    ctx.strokeStyle = "rgba(0,0,0,0.35)"; ctx.lineWidth = 8; ctx.strokeRect(-4, -4, WORLD.w + 8, WORLD.h + 8);

    // pickups
    for (const [, x, y] of latest.pickups) {
      const bob = Math.sin(nowP / 250 + x) * 3;
      ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.beginPath(); ctx.ellipse(x + 2, y + 9, 9, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f2b632"; ctx.beginPath(); ctx.ellipse(x, y + bob, 9, 12, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#e0662a"; ctx.beginPath(); ctx.ellipse(x + 3, y + bob + 3, 5, 7, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#3f9443"; ctx.beginPath(); ctx.ellipse(x - 4, y + bob - 12, 6, 3, -0.6, 0, Math.PI * 2); ctx.fill();
    }

    // bullets (extrapolated from latest snapshot)
    const since = (Date.now() - latest.recv) / 1000;
    ctx.lineCap = "round";
    for (const [x, y, a] of latest.bullets) {
      const bx = x + Math.cos(a) * WEAPONS.pistol.speed * since, by = y + Math.sin(a) * WEAPONS.pistol.speed * since;
      ctx.strokeStyle = "rgba(255,240,150,0.5)"; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(bx - Math.cos(a) * 22, by - Math.sin(a) * 22); ctx.lineTo(bx, by); ctx.stroke();
      ctx.strokeStyle = "#fff6c8"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(bx - Math.cos(a) * 12, by - Math.sin(a) * 12); ctx.lineTo(bx, by); ctx.stroke();
    }

    // players
    const list = players.filter((p) => p.al).map((p) => (p.id === myId ? { ...p, x: me.x, y: me.y, a: me.a } : p));
    list.sort((a, b) => a.y - b.y);
    for (const p of list) drawPlayer(p, nowP);

    const mine = list.find((p) => p.id === myId);
    drawCanopies(mine);

    // effects
    effects = effects.filter((e) => nowP - e.t < e.life);
    for (const e of effects) {
      const k = (nowP - e.t) / e.life;
      if (e.k === "flash") { ctx.fillStyle = `rgba(255,220,120,${1 - k})`; ctx.beginPath(); ctx.arc(e.x, e.y, 10 + k * 8, 0, Math.PI * 2); ctx.fill(); }
      else if (e.k === "spark") { ctx.strokeStyle = `rgba(255,230,160,${1 - k})`; ctx.lineWidth = 2; for (let i = 0; i < 5; i++) { const a = i * 1.26; ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + Math.cos(a) * (4 + k * 14), e.y + Math.sin(a) * (4 + k * 14)); ctx.stroke(); } }
      else if (e.k === "ring") { ctx.strokeStyle = `rgba(255,215,90,${1 - k})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(e.x, e.y, C.PLAYER_R + 6 + k * 10, 0, Math.PI * 2); ctx.stroke(); }
      else if (e.k === "puff") { for (let i = 0; i < 7; i++) { const a = i * 0.9; ctx.fillStyle = `rgba(240,235,220,${0.8 * (1 - k)})`; ctx.beginPath(); ctx.arc(e.x + Math.cos(a) * k * 34, e.y + Math.sin(a) * k * 34, 12 * (1 - k * 0.5), 0, Math.PI * 2); ctx.fill(); } }
      else if (e.k === "dmg") {
        ctx.font = `800 ${e.mine ? 22 : 17}px 'Baloo Chettan 2', sans-serif`; ctx.textAlign = "center";
        ctx.lineWidth = 4; ctx.strokeStyle = `rgba(0,0,0,${0.6 * (1 - k)})`; ctx.strokeText(e.txt, e.x, e.y - k * 30);
        ctx.fillStyle = e.heal ? `rgba(140,240,120,${1 - k})` : e.mine ? `rgba(255,210,70,${1 - k})` : `rgba(255,255,255,${1 - k})`;
        ctx.fillText(e.txt, e.x, e.y - k * 30);
      }
    }

    // names on top of everything
    for (const p of list) drawLabel(p);
  }

  function drawPlayer(p, nowP) {
    const R = C.PLAYER_R;
    ctx.save(); ctx.translate(p.x, p.y);
    if (SK.inKulam(p.x, p.y)) { // swimming: only head shows, ripples
      ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 16 + Math.sin(nowP / 200) * 3, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "#8d5a3b"; ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#1b1410"; ctx.beginPath(); ctx.arc(-Math.cos(p.a) * 2, -Math.sin(p.a) * 2, 8, 0, Math.PI * 2); ctx.fill();
      ctx.restore(); return;
    }
    ctx.fillStyle = "rgba(0,0,0,0.28)"; ctx.beginPath(); ctx.ellipse(4, 7, R + 2, R - 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(p.a);
    // gun + hands
    ctx.fillStyle = "#2a2a2a"; ctx.fillRect(10, -4, 26, 8);
    ctx.fillStyle = "#8d5a3b"; ctx.beginPath(); ctx.arc(14, 0, 5.5, 0, Math.PI * 2); ctx.fill();
    // shoulders (white banian) + thorthu (towel) in the player's colour
    ctx.fillStyle = "#f4f1e6"; ctx.beginPath(); ctx.ellipse(0, 0, R * 0.72, R, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.25)"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = p.c; ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, R * 0.72, R, 0, 0, Math.PI * 2); ctx.clip();
    ctx.rotate(0.6); ctx.fillRect(-4, -R - 2, 9, R * 2 + 4); ctx.restore();
    // head
    ctx.fillStyle = "#8d5a3b"; ctx.beginPath(); ctx.arc(2, 0, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1b1410"; ctx.beginPath(); ctx.arc(-1, 0, 9, Math.PI * 0.55, Math.PI * 1.45); ctx.fill();
    ctx.restore();
    if (p.sh) {
      ctx.strokeStyle = `rgba(255,215,90,${0.6 + Math.sin(nowP / 90) * 0.3})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, R + 7, 0, Math.PI * 2); ctx.stroke();
    }
  }

  function drawLabel(p) {
    const isMe = p.id === myId, leader = latest.leaderId === p.id;
    const y = p.y - C.PLAYER_R - (p.hp < C.MAX_HP && !isMe ? 22 : 14);
    ctx.textAlign = "center"; ctx.lineJoin = "round";
    if (p.hp < C.MAX_HP && !isMe) {
      ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillRect(p.x - 20, p.y - C.PLAYER_R - 14, 40, 6);
      ctx.fillStyle = p.hp > 35 ? "#6fd36a" : "#ff6a4a"; ctx.fillRect(p.x - 19, p.y - C.PLAYER_R - 13, 38 * (p.hp / C.MAX_HP), 4);
    }
    ctx.font = "700 11px 'Baloo Chettan 2', sans-serif";
    ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,0.65)"; ctx.strokeText(p.d, p.x, y);
    ctx.fillStyle = "#f3d27a"; ctx.fillText(p.d, p.x, y);
    ctx.font = "800 14px 'Baloo Chettan 2', sans-serif";
    const nm = isMe ? `${p.n} (you)` : p.n;
    ctx.lineWidth = 4; ctx.strokeText(nm, p.x, y - 13);
    ctx.fillStyle = isMe ? "#ffe08a" : "#ffffff"; ctx.fillText(nm, p.x, y - 13);
    if (leader) { ctx.font = "22px serif"; ctx.fillText("👑", p.x, y - 30); }
  }

  function drawCanopies(mine) {
    for (let i = 0; i < TREES.length; i++) {
      const t = TREES[i], sp = sprites[t.kind];
      if (!sp) continue;
      const under = mine && Math.hypot(mine.x - t.x, mine.y - t.y) < t.canopy;
      ctx.globalAlpha = under ? 0.4 : 0.95;
      ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(treeRot[i]);
      ctx.drawImage(sp, -sp.width / 2, -sp.height / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  const mm = $("#minimap"), mmx = mm.getContext("2d");
  let mmLast = 0;
  function drawMinimap() {
    if (isTouch || performance.now() - mmLast < 100) return;
    mmLast = performance.now();
    mmx.drawImage(miniCv, 0, 0);
    const sx = 180 / WORLD.w, sy = 120 / WORLD.h;
    for (const [, x, y] of latest.pickups) { mmx.fillStyle = "#f2b632"; mmx.fillRect(x * sx - 1.5, y * sy - 1.5, 3, 3); }
    const leader = latest.players.find((p) => p.id === latest.leaderId && p.al && p.id !== myId);
    if (leader) { mmx.font = "12px serif"; mmx.textAlign = "center"; mmx.fillText("👑", leader.x * sx, leader.y * sy + 4); }
    mmx.fillStyle = "#fff"; mmx.strokeStyle = "#b4472e"; mmx.lineWidth = 2;
    mmx.beginPath(); mmx.arc(me.x * sx, me.y * sy, 4, 0, Math.PI * 2); mmx.fill(); mmx.stroke();
    mmx.strokeStyle = "rgba(255,255,255,0.6)"; mmx.lineWidth = 1;
    mmx.strokeRect((cam.x - innerWidth / 2 / cam.z) * sx, (cam.y - innerHeight / 2 / cam.z) * sy, (innerWidth / cam.z) * sx, (innerHeight / cam.z) * sy);
  }

  // ---------------- HUD ----------------
  function updateHud(s) {
    const mine = s.players.find((p) => p.id === myId);
    if (!mine) return;
    // timer
    const secs = Math.ceil(s.timeLeft / 1000);
    const hurry = s.phase === "playing" && secs <= 30;
    $("#timer").textContent = s.phase === "playing" ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}` : "0:00";
    $("#timer").classList.toggle("hurry", hurry);
    $("#board").classList.toggle("hurry", hurry);
    // hp / ammo / coins
    $("#hpFill").style.width = `${Math.max(0, mine.hp)}%`;
    $("#hpFill").classList.toggle("low", mine.hp <= 35);
    $("#hpTxt").textContent = Math.max(0, mine.hp);
    const ammo = $("#ammoTxt");
    ammo.textContent = mine.rl ? "Reloading…" : SK.inKulam(me.x, me.y) ? "Swimming" : `${mine.am} / ${WEAPONS.pistol.mag}`;
    ammo.classList.toggle("reload", !!mine.rl);
    $("#coinTxt").textContent = mine.co;
    // leaderboard
    const ranked = [...s.players].sort(rankSort);
    const crowned = !!s.leaderId;
    const myIdx = ranked.findIndex((p) => p.id === myId);
    const rows = [];
    const row = (p, i) => {
      const prev = prevPlaces.get(p.id);
      const moved = prev != null && i < prev;
      return `<li class="${i === 0 ? "first" : ""} ${p.id === myId ? "me" : ""} ${moved ? "moved" : ""}">
        <span class="place">${placeLabel(i, crowned)}</span>
        <span class="who">${p.id === myId ? "▶ " : ""}${esc(p.n)}${p.b ? " 🤖" : ""}<small>${esc(p.d)}</small></span>
        <span class="k">${p.k}</span></li>`;
    };
    ranked.slice(0, 5).forEach((p, i) => rows.push(row(p, i)));
    if (myIdx >= 5) { rows.push('<li class="sep"></li>'); rows.push(row(ranked[myIdx], myIdx)); }
    $("#boardList").innerHTML = rows.join("");
    prevPlaces = new Map(ranked.map((p, i) => [p.id, i]));
    if (sbOpen) renderSb();
  }

  function updateDeath(mine) {
    const dead = !mine.al && latest.phase === "playing";
    $("#death").classList.toggle("hidden", !dead);
    if (dead) {
      $("#killedBy").innerHTML = killedByText || "You were taken down";
      const left = Math.max(0, mine.ra - (Date.now() + (clockOffset || 0)));
      $("#respawnCount").textContent = Math.ceil(left / 1000) || 1;
    }
    if (!lastMyAlive && mine.al) killedByText = "";
    lastMyAlive = !!mine.al;
  }

  function pushFeed(html, cls) {
    const el = document.createElement("div");
    el.className = `feed-item ${cls || ""}`;
    el.innerHTML = html;
    const box = $("#feed");
    box.prepend(el);
    while (box.children.length > 5) box.lastElementChild.remove();
    setTimeout(() => el.remove(), 6000);
  }

  function queueAnnounce(big, small) {
    announceQ.push({ big, small });
    if (performance.now() > announceUntil) nextAnnounce();
  }
  function nextAnnounce() {
    const a = announceQ.shift(), el = $("#announce");
    if (!a) { el.classList.remove("show"); return; }
    el.innerHTML = `${a.big}${a.small ? `<small>${a.small}</small>` : ""}`;
    el.classList.remove("show"); void el.offsetWidth; el.classList.add("show");
    announceUntil = performance.now() + 1800;
    setTimeout(nextAnnounce, 1800);
  }

  // scoreboard (Tab / trophy)
  function openSb(open) {
    sbOpen = open;
    $("#scoreboard").classList.toggle("hidden", !open);
    if (open) renderSb();
  }
  document.querySelectorAll("[data-sb]").forEach((b) => (b.onclick = () => {
    sbTab = b.dataset.sb;
    document.querySelectorAll("[data-sb]").forEach((x) => x.classList.toggle("active", x === b));
    renderSb();
  }));
  $("#sbClose").onclick = () => openSb(false);

  function playersTable(list, opts = {}) {
    return `<table><thead><tr><th>Place</th><th>Player</th><th class="num">Kills</th><th class="num">Deaths</th><th class="num">Points</th><th class="num">Coins</th></tr></thead><tbody>
      ${list.map((p, i) => `<tr class="${i === 0 && opts.crown ? "first" : ""} ${p.id === myId ? "me" : ""}">
        <td>${placeLabel(i, opts.crown)}</td>
        <td><span class="sw" style="background:${p.color}"></span>${esc(p.name)}${p.bot ? " 🤖" : ""} <small>${esc(p.district)}</small></td>
        <td class="num">${p.kills}</td><td class="num">${p.deaths}</td><td class="num">${p.points}</td><td class="num">${p.coins}</td></tr>`).join("")}
      </tbody></table>`;
  }
  function districtsTable(list) {
    return `<table><thead><tr><th>Place</th><th>District</th><th class="num">Players</th><th class="num">Kills</th></tr></thead><tbody>
      ${list.map((d, i) => `<tr class="${i === 0 && d.kills > 0 ? "first" : ""}"><td>${placeLabel(i, d.kills > 0)}</td><td>${esc(d.district)}</td><td class="num">${d.players}</td><td class="num">${d.kills}</td></tr>`).join("")}
      </tbody></table>`;
  }
  function liveDistricts(players) {
    const m = new Map();
    for (const p of players) { const d = m.get(p.d) || { district: p.d, players: 0, kills: 0 }; d.players++; d.kills += p.k; m.set(p.d, d); }
    return [...m.values()].sort((a, b) => b.kills - a.kills || b.players - a.players);
  }
  function renderSb() {
    if (!latest) return;
    const ranked = [...latest.players].sort(rankSort);
    $("#sbBody").innerHTML = sbTab === "players"
      ? playersTable(ranked.map((p) => ({ id: p.id, name: p.n, district: p.d, kills: p.k, deaths: p.de, points: p.pt, coins: p.co, color: p.c, bot: p.b })), { crown: !!latest.leaderId })
      : districtsTable(liveDistricts(latest.players));
  }

  // results
  function showResults(s) {
    const r = s.results;
    if (!r) return;
    $("#death").classList.add("hidden");
    openSb(false);
    const top = r.players[0];
    $("#resTitle").textContent = top && top.kills > 0 ? (top.id === myId ? "You win! 👑" : `${top.name} wins! 👑`) : "Match over";
    const d0 = r.districts[0];
    $("#resDistrict").textContent = d0 && d0.kills > 0 ? `${d0.district} wins this round! 🏆` : "";
    const order = [1, 0, 2];
    $("#podium").innerHTML = order.map((i) => {
      const p = r.players[i];
      if (!p) return "";
      return `<div class="pod p${i + 1}"><div class="avatar" style="background:${p.color}">${i === 0 ? "👑" : ""}</div>
        <div class="nm">${esc(p.name)}</div><div class="ds">${esc(p.district)}</div><div class="kk">${p.kills} ${p.kills === 1 ? "kill" : "kills"}</div>
        <div class="block">${i + 1}</div></div>`;
    }).join("");
    $("#resPlayers").innerHTML = playersTable(r.players, { crown: !!(top && top.kills > 0) });
    $("#resDistricts").innerHTML = districtsTable(r.districts);
    const mine = r.players.find((p) => p.id === myId);
    const key = roomCode + ":" + s.t;
    if (mine && matchKey !== key) {
      matchKey = key;
      const add = Math.max(0, mine.coins - banked);
      wallet += add; banked += add; store.set("wallet", wallet);
      $("#resEarned").textContent = `You finished ${ordinal(mine.place)}, earned ${mine.coins} coins. Wallet: ${wallet} coins`;
    }
    $("#results").classList.remove("hidden");
  }

  // pre-render the map once fonts are ready (for the Malayalam sign)
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(renderMap, renderMap);
  // safety: render anyway if fonts take too long
  setTimeout(() => { if (!sprites.coconut) renderMap(); }, 2500);
})();
