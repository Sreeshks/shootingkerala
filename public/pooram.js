/* Playing at the Pooram: the invitation, drumming on the beat, copying umbrellas on the elephant,
   lighting the fireworks. The server decides; this shows it and sends taps. */
import { createPooram, drummer } from "./pooram3d.js";
const SK = window.SK, { KUDA_COLS } = SK.POORAM, NAMES = ["Red", "Green", "Gold", "Blue", "Violet"];
const kuda = (c, n) => `<svg viewBox="0 0 48 44" aria-hidden="true"><path d="M24 3C12 3 4 11 2 23h44C44 11 36 3 24 3z" fill="${c}"/><path d="M2 23q5.500 7 11 0 5.500 7 11 0 5.500 7 11 0 5.500 7 11 0" fill="${c}" stroke="#ffe08a" stroke-width="2.200"/><path d="M24 3v-2M24 24v18" stroke="#ffe08a" stroke-width="2.600" stroke-linecap="round"/></svg>${n != null ? `<kbd>${n}</kbd>` : ""}`;

export function pooramGame(d) {
  const { socket, isTouch, scene, sfx, announce, pushFeed, serverNow, $ } = d, el = document.createElement("div"); el.id = "pooramHud"; el.className = "hidden"; el.innerHTML = `
    <div class="pm-call hidden"><span class="pm-txt"></span><button type="button" class="pm-go"></button><button type="button" class="pm-x" aria-label="Hide">✕</button></div>
    <div class="pm-score hidden"><b class="pm-a"></b><span class="pm-time"></span><b class="pm-b"></b></div>
    <div class="pm-seq hidden"></div>
    <div class="pm-drum hidden"><div class="pm-lane"><i class="pm-line"></i></div><button type="button" class="pm-hit" aria-label="Beat the drum">🥁</button><span class="pm-rate" aria-live="polite"></span></div>
    <div class="pm-kudas hidden">${KUDA_COLS.map((c, i) => `<button type="button" data-c="${i}" aria-label="${NAMES[i]} umbrella">${kuda(c, isTouch ? null : i + 1)}</button>`).join("")}</div>`; $("#hud").appendChild(el);
  const q = (s) => el.querySelector(s), call = q(".pm-call"), score = q(".pm-score"), seq = q(".pm-seq"), dr = q(".pm-drum"), lane = q(".pm-lane"), ks = q(".pm-kudas"), rate = q(".pm-rate"), show = (e, on) => e.classList.toggle("hidden", !on);
  const W = createPooram(scene, d); let pm = null, mine = null, hideCall = "", me = null, step = 0, callN = 0, combo = 0, lastBeat = -1, pts = 0, dots = [], wrongAt = 0;
  const T = () => d.map().thrissur, at = () => (T() ? Math.hypot(me.x - T().cx, me.y - T().cy - 930) : 1e9), act = (w, v, o, cb) => socket.emit("pooram", w, v, o, cb || (() => {})), left = () => Math.max(0, Math.ceil((pm.t[1] - serverNow()) / 1000)), clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const say = (t, c) => { rate.textContent = t; rate.className = "pm-rate " + c; void rate.offsetWidth; rate.classList.add("pop"); };
  function go() { act("go", 0, 0, (r) => { if (r.ok) { announce("🐘 തൃശ്ശൂർ പൂരം", "You are at the south gate of Vadakkunnathan"); sfx("bell"); } else pushFeed(r.why === "car" ? "🐘 Get out of the vehicle first" : r.why === "wanted" ? "🚓 Not while the police are after you" : "🐘 You can't go right now", "info"); }); }
  function beat() {
    if (!mine || !mine.ml || !pm || pm.p !== "melam" || !W.beats) return; const e = serverNow() - pm.t[0]; let b = -1, bd = 1e9; for (let i = 0; i < W.beats.length; i++) { const x = Math.abs(W.beats[i] - e); if (x < bd) { bd = x; b = i; } else if (W.beats[i] > e + 500) break; }
    sfx("drum"); q(".pm-hit").classList.remove("hit"); void q(".pm-hit").offsetWidth; q(".pm-hit").classList.add("hit"); if (b === lastBeat) return; if (bd > 190) { combo = 0; say("താളം തെറ്റി", "bad"); return; }
    lastBeat = b; combo++; act("beat", b, Math.round(bd), (r) => { if (r.ok) pts = r.c; }); say(bd < 95 ? `കിടിലം! ${combo > 2 ? "×" + combo : ""}` : `കൊള്ളാം ${combo > 2 ? "×" + combo : ""}`, bd < 95 ? "top" : "ok"); if (isTouch && navigator.vibrate) navigator.vibrate(12);
  }
  function pick(c) {
    if (!mine || mine.el == null || !pm || pm.p !== "kuda" || !pm.c) return; const n = pm.c[0], want = pm.c[1], s = callN === n ? step : 0; if (s >= want.length || performance.now() - wrongAt < 350) return; const b = ks.children[c];
    if (want[s] !== c) { step = 0; wrongAt = performance.now(); act("kuda", c); b.classList.remove("no"); void b.offsetWidth; b.classList.add("no"); sfx("hop"); paint(); return; }
    callN = n; step = s + 1; sfx("note", null, null, [392, 440, 523, 587, 659][c]); b.classList.remove("yes"); void b.offsetWidth; b.classList.add("yes"); act("kuda", c, 0, (r) => { if (r.got) announce(`☂️ +${r.got}`, step > 1 ? "All of them, in the right order!" : "Right umbrella!"); }); paint();
  }
  let seqKey = "";
  function paint() { const c = pm && pm.p === "kuda" && pm.c, ride = mine && mine.el != null; show(seq, !!c); if (!c) { seqKey = ""; return; } if (callN !== c[0]) { step = 0; } const s = callN === c[0] ? step : 0, k = c[0] + ":" + s + ride; if (k === seqKey) return; if (seqKey.split(":")[0] !== String(c[0])) sfx("bell", null, null, 0.1); seqKey = k; callN = c[0]; seq.innerHTML = c[1].map((x, i) => `<span class="${ride && i < s ? "done" : ride && i === s ? "now" : ""}">${kuda(KUDA_COLS[x])}</span>`).join("") + (ride && s >= c[1].length ? "<b>✓</b>" : "") + `<i style="animation-duration:${Math.max(0.2, (c[2] - serverNow()) / 1000)}s"></i>`; }
  const press = (e, f) => { e.preventDefault(); e.stopPropagation(); f(); };
  q(".pm-hit").addEventListener("pointerdown", (e) => press(e, beat)); ks.addEventListener("pointerdown", (e) => { const b = e.target.closest("[data-c]"); if (b) press(e, () => pick(+b.dataset.c)); }); q(".pm-go").onclick = () => { if (mine && mine.pb && !pm) act("back"); else go(); }; q(".pm-x").onclick = () => { hideCall = pm ? pm.p : "back"; };
  function lanes() {
    const B = W.beats; if (!B || !pm) return; const e = serverNow() - pm.t[0], w = lane.clientWidth || 260, ahead = 1700; let n = 0;
    for (let i = 0; i < B.length; i++) { const u = B[i] - e; if (u < -220) continue; if (u > ahead) break; let s = dots[n]; if (!s) { s = dots[n] = document.createElement("i"); s.className = "pm-dot"; lane.appendChild(s); } s.style.transform = `translateX(${(38 + (w - 50) * u / ahead).toFixed(1)}px)`; s.style.opacity = i === lastBeat ? 0 : u < 0 ? 0.35 : 1; n++; } for (; n < dots.length; n++) dots[n].style.opacity = 0;
  }
  return {
    W, setMap: (m) => W.setMap(m), drummer,
    get playing() { return !!(mine && pm && (mine.ml || mine.el != null)); },
    go, launch: (s) => W.launch(s),
    key(code) { if (code === "KeyJ" && pm && at() > 1500) { go(); return true; } if (!mine || !pm) return false; if (mine.ml && code === "Space") { beat(); return true; } if (mine.el != null) { const m = /^(?:Digit|Numpad)([1-5])$/.exec(code); if (m) { pick(+m[1] - 1); return true; } if (code === "Space") return true; } return false; },
    tap() { if (mine && mine.ml) beat(); },
    // what the E button does here: returns [text, button, action] or null
    prompt(k) {
      if (!pm || !T() || !mine || at() > 900) return null; const t = T(); if (mine.el != null) return [`${mine.el < 7 ? "🔴 <b>Thiruvambady</b>" : "🟢 <b>Paramekkavu</b>"} · ${pm.p === "kuda" ? `copy the umbrellas${isTouch ? "" : " with " + k("1") + "–" + k("5")}` : "the kudamattam starts soon"} · ${k("E")} to get down`, "⬇️ Get down", () => act("down")];
      if (pm.p === "melam") { if (mine.ml) return [`🥁 ${isTouch ? "Tap the drum" : k("Space")} when the dot reaches the line · ${pts} 🪙 · ${k("E")} to stop`, "✋ Stop", () => act("drum")]; if (Math.hypot(me.x - t.cx, me.y - t.cy - 930) < 175) return [`🥁 <span lang="ml">മേളം</span> · ${k("E")} to play the chenda`, "🥁 Play chenda", () => act("drum", 0, 0, (r) => { if (r.ok) { combo = 0; pts = 0; lastBeat = -1; } })]; }
      if (pm.p === "vedi" && Math.hypot(me.x - t.cx + 380, me.y - t.cy - 930) < 130) return [`🎆 <span lang="ml">വെടിക്കെട്ട്</span> · ${k("E")} to light a rocket`, "🎆 Light it", () => act("fire", 0, 0, (r) => { if (r.ok) sfx("hop"); })];
      if (pm.p !== "vedi" && pm.p !== "dusk") { let b = -1, bd = 105; t.elephants.forEach((e, i) => { if (Math.abs(i % 7 - 3) > 2) return; const x = Math.hypot(e.x - me.x, e.y - me.y); if (x < bd) { bd = x; b = i; } }); if (b >= 0) return [`🐘 ${k("E")} to climb up for the kudamattam · ${b < 7 ? "🔴 Thiruvambady" : "🟢 Paramekkavu"}`, "🐘 Climb up", () => act("up", b, 0, (r) => { if (r.ok) { d.look(t.elephants[b].a); sfx("coin"); } else if (r.why === "taken") pushFeed("🐘 Someone is already on this elephant", "info"); })]; }
      return null;
    },
    event(e) {
      if (e.type === "vedi") { W.launch(e.s); return; } if (e.type === "pooram_win") { if (at() < 4000) announce(e.win < 0 ? "🤝 കുടമാറ്റം സമനില!" : `🏆 ${e.win ? "പാറമേക്കാവ്" : "തിരുവമ്പാടി"} ജയിച്ചു!`, `🔴 ${e.s[0]} · ${e.s[1]} 🟢`); return; }
      if (e.type === "pooram_pay") { if (e.id === d.myId()) { sfx("coin"); pushFeed(`🐘 +${e.c} 🪙 ${e.why === "win" ? "Your side won the kudamattam!" : e.why === "kuda" ? "Thanks for the kudamattam" : "You were at the Pooram"}`, "me"); } return; }
      const A = { gather: ["🐘 തൃശ്ശൂർ പൂരം!", "The Pooram starts soon at Vadakkunnathan. Everyone is invited"], melam: ["🥁 ഇലഞ്ഞിത്തറ മേളം", "Join the drummers and keep the beat"], kuda: ["☂️ കുടമാറ്റം!", "Climb an elephant and copy the umbrellas"], vedi: ["🎆 വെടിക്കെട്ട്!", "Look up! You can light a rocket yourself"] }[e.ph]; hideCall = ""; if (A && (e.ph === "gather" || e.ph === "vedi" || at() < 4000)) announce(...A);
    },
    frame(dt, p, m, P, nowP) {
      me = p; mine = m; pm = P || null; W.tick(dt, p, pm, serverNow(), nowP); const back = !pm && m && m.pb, on = !!(pm || back); show(el, on); if (!on) document.body.classList.remove("pooram-near"); document.body.classList.toggle("pooram-play", !!(pm && m && (m.ml || m.el != null))); if (!on) return; const far = pm && at() > 1500;
      const c = !m || !m.al || m.cr ? false : pm ? far && hideCall !== pm.p : hideCall !== "back"; show(call, c); if (c) { const tx = pm ? `🐘 <b lang="ml">പൂരം</b> ${{ gather: "starts in", melam: "🥁", kuda: "☂️", dusk: "🎆 soon", vedi: "🎆" }[pm.p]} ${clock(left())}` : "🐘 The Pooram is over", gt = pm ? (isTouch ? "പോകാം" : "Go there (J)") : "↩️ Take me back"; if (call.dataset.k !== tx + gt) { call.dataset.k = tx + gt; q(".pm-txt").innerHTML = tx; q(".pm-go").textContent = gt; } }
      const here = pm && !far; show(score, !!here); document.body.classList.toggle("pooram-near", !!here); if (here) { const kd = pm.p === "kuda"; score.classList.toggle("vs", kd); q(".pm-a").textContent = kd ? `🔴 ${pm.s[0]}` : ""; q(".pm-b").textContent = kd ? `${pm.s[1]} 🟢` : ""; q(".pm-time").textContent = `${{ gather: "🐘 Starts in", melam: "🥁 Melam", kuda: "☂️", dusk: "🎆 Soon", vedi: "🎆 Vedikettu" }[pm.p]} ${clock(left())}`; }
      show(dr, !!(pm && pm.p === "melam" && m && m.ml)); if (pm && m && m.ml) lanes(); show(ks, !!(pm && m && m.el != null && pm.p === "kuda")); if (here) paint(); else show(seq, false);
    },
  };
}
