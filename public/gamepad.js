/* Xbox and PlayStation controllers. On foot and at the wheel the sticks and triggers feed the game;
   everything else is sent as the key it stands for, so each mode keeps its own rules. In menus the
   d-pad moves from button to button; on boards and the map the right stick moves a pointer. */
const B = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, MENU: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const NAMES = { xbox: ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "View", "Menu", "L3", "R3"], ps: ["✕", "○", "□", "△", "L1", "R1", "L2", "R2", "Create", "Options", "L3", "R3"] };
const PID = 777, DEAD = 0.17;
const ROOTS = ["#chatBox", "#hudEdit", "#acctUi", "#help", "#shop", "#gameMenu", "#storeUi", "#fullmap", "#phone", "#storyMenu", "#gtaWheel", "#results", "#hmDeco", "#hmList"];

export function createPad(d) {
  const out = { mx: 0, my: 0, run: false, fire: false, th: 0, st: 0, on: false, ps: false };
  const was = new Array(17).fill(false), down = new Map(), $ = (s) => document.querySelector(s);
  let last = 0, lastPad = null, rootWas = null, focus = null, navAt = 0, navDir = "", viewAt = 0, board = false, cx = 0, cy = 0, holding = false, capture = null, idle = 0;
  const cur = document.createElement("div"); cur.id = "padCursor"; cur.className = "hidden"; document.body.appendChild(cur);
  const toastEl = document.createElement("div"); toastEl.id = "padToast"; toastEl.setAttribute("role", "status"); document.body.appendChild(toastEl); let toastT = 0;
  const toast = (t) => { toastEl.textContent = t; toastEl.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove("on"), 3500); };
  // the made-up pointer cannot be captured by the browser: remember who wanted it
  const cap = Element.prototype.setPointerCapture; Element.prototype.setPointerCapture = function (id) { if (id === PID) { capture = this; return; } return cap.call(this, id); };

  const shown = (e) => !!e && !e.classList.contains("hidden") && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden";
  const key = (code, on) => document.body.dispatchEvent(new KeyboardEvent(on ? "keydown" : "keyup", { code, key: code === "Escape" || code === "Enter" ? code : "", bubbles: true, cancelable: true }));
  const press = (b, code) => { if (down.has(b)) key(down.get(b), false); down.set(b, code); key(code, true); };
  const release = (b) => { if (down.has(b)) { key(down.get(b), false); down.delete(b); } };
  const tap = (code) => { key(code, true); key(code, false); };
  const freeKeys = () => { for (const b of [...down.keys()]) release(b); };
  function set(on) { if (out.on === on) return; out.on = on; document.body.classList.toggle("pad-on", on); if (!on) { hideCursor(); mark(null); } }
  for (const t of ["mousedown", "touchstart", "keydown"]) addEventListener(t, (e) => { if (e.isTrusted) set(false); }, { capture: true, passive: true });
  addEventListener("gamepadconnected", (e) => { idle = 29; out.ps = isPs(e.gamepad); toast(`🎮 ${out.ps ? "PlayStation" : "Xbox"} കൺട്രോളർ കണക്ട് ആയി`); });
  addEventListener("gamepaddisconnected", () => { clear(); set(false); toast("🎮 കൺട്രോളർ പോയി"); });
  const isPs = (g) => /054c|playstation|dualshock|dualsense|^wireless controller/i.test(g.id);

  // ---------------- menus ----------------
  function root() {
    for (const s of ROOTS) { const e = $(s); if (shown(e)) return e; }
    for (const e of document.querySelectorAll(".overlay:not(.hidden)")) if (!["blind", "death", "scoreboard"].includes(e.id) && shown(e)) return e;
    return d.inGame() ? null : document.body;
  }
  const useful = (r) => [...r.querySelectorAll("button, a[href], input, select, textarea, [role=button], [data-k]")].filter((e) => {
    if (e.disabled || e.type === "hidden" || e.closest("[aria-hidden=true]")) return false; const q = e.getBoundingClientRect(); if (q.width < 4 || q.height < 4 || getComputedStyle(e).visibility === "hidden") return false;
    const x = q.left + q.width / 2, y = q.top + q.height / 2; if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return true; const t = document.elementFromPoint(x, y); return !t || e.contains(t) || t.contains(e) || scrolledOut(e, x, y); });
  const scrolledOut = (e, x, y) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (p.scrollHeight > p.clientHeight + 4) { const r = p.getBoundingClientRect(); if (y < r.top || y > r.bottom || x < r.left || x > r.right) return true; } return false; };
  let words = "", lostAt = 0;
  function mark(e) { if (focus && focus !== e) focus.classList.remove("pad-focus"); focus = e; words = e ? e.textContent : ""; if (!e) return; e.classList.add("pad-focus"); e.scrollIntoView({ block: "nearest", inline: "nearest" }); }
  function nav(r, dir) {
    if (focus && focus.matches("input[type=range], select") && (dir === "LEFT" || dir === "RIGHT")) { const s = dir === "RIGHT" ? 1 : -1; if (focus.tagName === "SELECT") focus.selectedIndex = Math.max(0, Math.min(focus.options.length - 1, focus.selectedIndex + s)); else if (s > 0) focus.stepUp(2); else focus.stepDown(2); focus.dispatchEvent(new Event("input", { bubbles: true })); focus.dispatchEvent(new Event("change", { bubbles: true })); return; }
    const L = useful(r); if (!L.length) return; if (!focus || !L.includes(focus)) return mark(first(r, L)); const a = focus.getBoundingClientRect(), h = dir === "LEFT" || dir === "RIGHT", s = dir === "RIGHT" || dir === "DOWN" ? 1 : -1; let best = null, bd = 1e9;
    for (const e of L) { if (e === focus || focus.contains(e) || e.contains(focus)) continue; const q = e.getBoundingClientRect(), along = h ? (s > 0 ? q.left - a.right : a.left - q.right) : (s > 0 ? q.top - a.bottom : a.top - q.bottom), mid = h ? (q.left + q.right - a.left - a.right) / 2 * s : (q.top + q.bottom - a.top - a.bottom) / 2 * s; if (mid < 3 || along < -Math.min(h ? a.width : a.height, h ? q.width : q.height) * 0.6) continue;
      const side = h ? Math.max(0, q.top - a.bottom, a.top - q.bottom) + Math.abs(q.top + q.bottom - a.top - a.bottom) * 0.08 : Math.max(0, q.left - a.right, a.left - q.right) + Math.abs(q.left + q.right - a.left - a.right) * 0.08, v = Math.max(0, along) + side * 2.6; if (v < bd) { bd = v; best = e; } }
    if (best) mark(best);
  }
  const first = (r, L) => (r.id === "help" && $("#helpClose")) || L.find((e) => e.matches("#quickBtn, #gmResume, .go, .on, .active")) || L.find((e) => !e.matches("[aria-label*=lose], .close")) || L[0];
  const click = (e) => { if (!e || !e.isConnected) return; if (e.matches("input:not([type=checkbox]):not([type=radio]):not([type=button]), textarea")) { e.focus(); return; } e.click(); };
  function back(r) { if (r === document.body) return; if (r.id === "chatBox") return d.closeChat(); const x = [...r.querySelectorAll("button")].find((e) => e.getClientRects().length && e.matches(".close, .gm-x, .acct-x, #fmClose, [data-x], [data-d=x], [aria-label^=Close]")); if (x) x.click(); else if (r.id === "gtaWheel") r.classList.add("hidden"); else tap("Escape"); }

  // ---------------- the pointer ----------------
  const showCursor = () => { if (cur.classList.contains("hidden")) { const r = $("#hmDeco"), deco = shown(r); cx = innerWidth * (deco ? 0.64 : 0.5); cy = innerHeight * 0.5; cur.classList.remove("hidden"); moveCursor(0, 0); } };
  function hideCursor() { if (holding) hold(false); cur.classList.add("hidden"); }
  const send = (type, t) => { const o = { clientX: cx, clientY: cy, pointerId: PID, pointerType: "mouse", isPrimary: true, button: type.endsWith("move") ? -1 : 0, buttons: holding ? 1 : 0, bubbles: true, cancelable: true }; (t || document.body).dispatchEvent(type.startsWith("pointer") ? new PointerEvent(type, o) : new MouseEvent(type, o)); };
  const under = () => document.elementFromPoint(cx, cy) || document.body; let downOn = null;
  function moveCursor(x, y) { cx = Math.max(2, Math.min(innerWidth - 2, cx + x)); cy = Math.max(2, Math.min(innerHeight - 2, cy + y)); cur.style.transform = `translate(${cx}px, ${cy}px)`; if (x || y) send("pointermove", holding ? capture || downOn : under()); }
  function hold(on) { if (on === holding) return; if (on) { holding = true; downOn = under(); send("pointerdown", downOn); } else { const t = capture || downOn; holding = false; send("pointerup", t); capture = null; if (downOn && under() === downOn) send("click", downOn); downOn = null; } cur.classList.toggle("on", on); }

  const clear = () => { out.mx = out.my = out.th = out.st = 0; out.fire = out.run = false; freeKeys(); hideCursor(); };
  const stick = (x, y) => { const q = Math.hypot(x, y); if (q < DEAD) return [0, 0]; const k = Math.min(1, (q - DEAD) / (0.95 - DEAD)) / q; return [x * k, y * k]; };

  function tick(now) {
    requestAnimationFrame(tick); const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!lastPad && ++idle % 30) return;
    let g = null; try { for (const q of navigator.getGamepads ? navigator.getGamepads() : []) if (q && q.connected && q.axes.length >= 4 && q.buttons.length >= 10) { if (!g || q.timestamp > g.timestamp) g = q; } } catch (e) { void e; }
    if (!g || document.hidden) { if (lastPad) { lastPad = null; clear(); } return; } lastPad = g; out.ps = isPs(g);
    const val = (i) => (g.buttons[i] ? (g.buttons[i].pressed ? Math.max(g.buttons[i].value, 0.01) : g.buttons[i].value) : 0), is = was.map((_, i) => (i === B.LT || i === B.RT ? val(i) > 0.3 : !!(g.buttons[i] && g.buttons[i].pressed))), hit = (i) => is[i] && !was[i], up = (i) => !is[i] && was[i];
    const [lx, ly] = stick(g.axes[0], g.axes[1]), [rx, ry] = stick(g.axes[2], g.axes[3]); if (is.some(Boolean) || lx || ly || rx || ry) { set(true); }
    if (out.on) act(now, dt, is, hit, up, val, lx, ly, rx, ry); for (let i = 0; i < was.length; i++) was[i] = is[i];
  }
  function dirs(now, is, lx, ly) {     // d-pad or left stick, repeating while held
    let q = is[B.UP] ? "UP" : is[B.DOWN] ? "DOWN" : is[B.LEFT] ? "LEFT" : is[B.RIGHT] ? "RIGHT" : Math.hypot(lx, ly) > 0.55 ? (Math.abs(lx) > Math.abs(ly) ? (lx > 0 ? "RIGHT" : "LEFT") : ly > 0 ? "DOWN" : "UP") : ""; if (q !== navDir) { navDir = q; navAt = now + 360; return q; } if (q && now > navAt) { navAt = now + 120; return q; } return "";
  }
  function act(now, dt, is, hit, up, val, lx, ly, rx, ry) {
    const cls = document.body.classList, r = root(), game = d.inGame() && !r, isBoard = game && d.board(); board = isBoard; for (let i = 0; i < is.length; i++) if (up(i)) release(i);
    if (!game) { out.mx = out.my = out.th = out.st = 0; out.fire = out.run = false; }
    if (r !== rootWas) { rootWas = r; freeKeys(); mark(null); hideCursor(); if (r && r.id !== "fullmap") { const L = useful(r); if (L.length) mark(first(r, L)); } }
    if (cls.contains("ph-shoot")) { if (hit(B.A) || hit(B.RT)) tap("Space"); if (hit(B.B)) tap("Escape"); if (hit(B.Y)) tap("KeyF"); if (hit(B.X)) tap("KeyC"); if (rx || ry || lx) d.photo((rx || lx) * dt * 420, ry * dt * 420); return; }

    if (r) {       // a menu, a shop, the map, the home screen
      const map = r.id === "fullmap", point = map || r.id === "hmDeco" || r.id === "hudEdit";
      if (map) { showCursor(); if (lx || ly) window.MapUI.pad(lx * dt * 900, ly * dt * 900, 0); const z = (is[B.RT] ? 1 : 0) - (is[B.LT] ? 1 : 0); if (z) window.MapUI.pad(0, 0, z * dt * 2.2); if (rx || ry) moveCursor(rx * dt * 620, ry * dt * 620); if (hit(B.A)) hold(true); if (up(B.A)) hold(false); if (hit(B.B) || hit(B.VIEW)) back(r); return; }
      if ((!focus || !focus.isConnected || !focus.getClientRects().length) && now - lostAt > 180) { lostAt = now; const L = useful(r), same = words && L.find((e) => e.textContent === words); if (L.length) mark(same || first(r, L)); }
      const q = dirs(now, is, lx, ly); if (q) { nav(r, q); d.sfx("hop"); }
      if (point) { if (rx || ry) { showCursor(); moveCursor(rx * dt * 620, ry * dt * 620); } if (hit(B.RT)) { showCursor(); hold(true); } if (up(B.RT)) hold(false); if (hit(B.X)) tap("KeyR"); }
      else if (ry) { let p = focus || r; while (p && p !== document.body && p.scrollHeight <= p.clientHeight + 4) p = p.parentElement; (p && p !== document.body ? p : document.scrollingElement).scrollTop += ry * dt * 900; }
      if (hit(B.A)) { if (focus && focus.isConnected && focus.getClientRects().length) click(focus); else { const L = useful(r); if (L.length) mark(first(r, L)); } setTimeout(() => { if (out.on && focus && !focus.isConnected) { const z = root(); if (z) { const L = useful(z); if (L.length) mark(first(z, L)); } } }, 60); }
      if (hit(B.B) || (hit(B.MENU) && r.id === "gameMenu")) back(r); else if (hit(B.MENU) && d.inGame() && r.id !== "gameMenu") back(r); return;
    }
    if (hit(B.MENU)) { $("#menuBtn").click(); return; }
    // the view button: a tap opens the map, holding it shows the scores
    if (hit(B.VIEW)) viewAt = now; if (is[B.VIEW] && viewAt && now - viewAt > 350) { viewAt = 0; press(B.VIEW, "Tab"); } if (up(B.VIEW) && viewAt) { const short = now - viewAt < 350; viewAt = 0; if (short) { tap("KeyM"); return; } }

    if (isBoard) {
      const A = { UP: "ArrowUp", DOWN: "ArrowDown", LEFT: "ArrowLeft", RIGHT: "ArrowRight" }; for (const [n, on] of [["UP", is[B.UP] || ly < -0.5], ["DOWN", is[B.DOWN] || ly > 0.5], ["LEFT", is[B.LEFT] || lx < -0.5], ["RIGHT", is[B.RIGHT] || lx > 0.5]]) { const id = "b" + n; if (on && !down.has(id)) press(id, A[n]); else if (!on) release(id); }
      if (hit(B.A)) press(B.A, "Space"); if (hit(B.X)) press(B.X, "KeyB"); if (hit(B.B)) press(B.B, "KeyS"); if (rx || ry) { showCursor(); moveCursor(rx * dt * 560, ry * dt * 560); } if (hit(B.RT)) { showCursor(); hold(true); } if (up(B.RT)) hold(false); return;
    }
    if (!cur.classList.contains("hidden")) hideCursor();
    const mode = d.mode(), adv = mode === "adventure", drive = mode === "race" || cls.contains("driving");
    if (drive) {
      out.mx = out.my = 0; out.fire = false; out.th = Math.max(-1, Math.min(1, val(B.RT) - val(B.LT))); if (Math.abs(out.th) < 0.06) out.th = 0; out.st = Math.abs(lx) < 0.02 ? (is[B.RIGHT] && mode === "race" ? 1 : is[B.LEFT] && mode === "race" ? -1 : 0) : Math.sign(lx) * Math.pow(Math.abs(lx), 1.35);
      if (hit(B.A)) press(B.A, mode === "race" ? "KeyW" : "ShiftLeft"); if (hit(B.Y)) tap("KeyE"); if (hit(B.X)) tap(mode === "race" ? "KeyR" : "KeyX"); if (hit(B.B) && adv) tap("KeyB"); if (hit(B.R3)) tap("KeyV"); if (mode === "police" && hit(B.RB)) tap("KeyQ"); if (adv) pads(hit); return;
    }
    out.th = out.st = 0; out.mx = lx; out.my = ly; if (!lx && !ly) out.run = false; else if (hit(B.L3)) out.run = !out.run; out.fire = is[B.RT];
    if (rx || ry) { const c = (v) => Math.sign(v) * Math.pow(Math.abs(v), 1.6); d.look(c(rx) * dt * 3.3, c(ry) * dt * 1.9); }
    if (hit(B.A)) press(B.A, "Space"); if (hit(B.Y)) tap("KeyE"); if (hit(B.RB)) tap("KeyQ"); if (hit(B.R3)) tap("KeyV");
    if (adv) { if (hit(B.X)) tap(d.jailed() ? "KeyF" : d.hands() ? "KeyZ" : "KeyR"); if (hit(B.B)) tap(d.hands() ? "KeyC" : "KeyR"); if (hit(B.LT)) d.second(); if (hit(B.LB)) tap("KeyG"); pads(hit); }
    else { if (hit(B.X)) tap("KeyR"); if (hit(B.B)) tap("KeyQ"); if (hit(B.LB) && mode !== "hide") tap("KeyG"); if (mode === "hide") { if (hit(B.LEFT)) d.disguise(-1); if (hit(B.RIGHT)) d.disguise(1); } }
  }
  // the d-pad in Adventure: phone, radio, story (or yes to an invitation), and the thing of the moment
  function pads(hit) {
    if (hit(B.UP)) tap("KeyO"); if (hit(B.RIGHT)) tap("KeyU"); if (hit(B.LEFT)) { const b = [...document.querySelectorAll(".ph-come button")].find((e) => e.getClientRects().length); if (b) b.click(); else tap("KeyL"); } if (hit(B.DOWN)) tap(document.body.classList.contains("in-home") ? "KeyB" : d.mission() ? "KeyG" : "KeyJ");
  }
  requestAnimationFrame(tick);

  const label = (i) => NAMES[out.ps ? "ps" : "xbox"][i], drv = () => document.body.classList.contains("driving");
  return Object.assign(out, {
    label, here: () => !!lastPad,
    // what a key is called on the controller, for the hints on screen
    glyph(t) { if (!out.on) return t; if (board) return t === "Space" ? label(0) : t === "B" ? label(2) : t === "S" ? label(1) : t; const M = drv() ? { E: 3, Shift: 0, X: 2, B: 1, V: 11 } : { E: 3, Space: 0, V: 11, C: 1, Z: 2, Q: 5, R: 2 }; return t in M ? label(M[t]) : { O: "D-pad ▲", U: "D-pad ▶", L: "D-pad ◀", J: "D-pad ▼", M: label(8) }[t] || t; },
    rumble(s = 0.5, ms = 160) { const v = out.on && lastPad && lastPad.vibrationActuator; if (v && v.playEffect) v.playEffect("dual-rumble", { duration: ms, strongMagnitude: s, weakMagnitude: s * 0.7 }).catch(() => {}); },
    help(mode) {
      const b = (i) => `<kbd>${label(i)}</kbd>`, menu = [["Map · scores", `${b(8)} tap · hold`], ["Menu", b(9)], ["In menus", `D-pad moves, ${b(0)} picks, ${b(1)} goes back`]];
      if (["carrom", "gotti", "ludo", "snakes", "mono", "onam", "vallam", "kutti"].includes(mode)) return [["Roll / hit / row", b(0)], ["Move", "Left stick or D-pad"], ["Pointer", `Right stick, ${b(7)} to press and drag`], ...(mode === "mono" ? [["Buy · skip", `${b(2)} · ${b(1)}`]] : []), ...menu];
      const car = [["Drive", `${b(7)} gas · ${b(6)} brake · left stick`]]; if (mode === "race") return [...car, ["Back on the track", b(2)], ...menu];
      const foot = [["Move · look", "Left stick · right stick"], ["Run", `Push the stick right out, or ${b(10)}`], [mode === "adventure" ? "Fight / shoot" : mode === "hide" ? "Catch" : "Shoot", b(7)], ["Jump", b(0)]];
      if (mode === "adventure") return [...foot, ["Enter, sit, buy…", b(3)], ["Kick / reload · chappal", `${b(2)} · ${b(1)}`], ["Slap / throw", b(6)], ["Next weapon · choose", `${b(5)} · ${b(4)}`], ...car, ["Boost · horn · get out", `${b(0)} · ${b(2)} · ${b(3)}`], ["D-pad", "▲ phone · ▶ radio · ◀ story / yes · ▼ Pooram / arrange house"], ...menu];
      if (mode === "police") return [...foot.slice(0, 2), ["Steal / jeep", b(3)], ["Whistle · sprint", b(5)], ...car, ...menu]; if (mode === "hide") return [...foot, ["Turn into an object", "D-pad ◀ ▶"], ...menu];
      return [...foot, ["Reload", b(2)], ["Switch weapon", b(5)], ...menu];
    },
  });
}
