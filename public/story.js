/* Story mode on the screen: people of the story, goons, talking scenes with their own camera,
   the goal line, "mission passed", and the list of missions. Rules are on the server (server/story.js). */
import * as THREE from "three";
import { buildPerson, animatePerson } from "./person3d.js";
const SK = window.SK, ST = window.STORY, { WHO, THUGS, MISSIONS, CHAPTERS } = ST, P = SK.PEOPLE;

export function storyMode(d) {
  const { socket, isTouch, scene, store, sfx, pushFeed, esc, speak, comic, avatar, $ } = d, k = (x) => `<kbd>${x}</kbd>`;
  const el = document.createElement("div"); el.id = "storyHud"; el.innerHTML = `
    <div class="st-chip hidden"><span></span><button type="button" class="st-go"></button><button type="button" class="st-x" aria-label="Hide">✕</button></div>
    <div class="st-goal hidden"><div class="st-t"></div><div class="st-l" lang="ml"></div><div class="st-m"></div><div class="st-bar"><i></i></div><div class="st-b"><button type="button" class="st-skip hidden">⏩ യാത്ര ഒഴിവാക്കുക</button><button type="button" class="st-quit">നിർത്തുക</button></div></div>
    <div class="st-talk hidden" role="dialog" aria-live="polite"><div class="st-say"><b></b><p lang="ml"></p><span class="st-next"></span></div><button type="button" class="st-all">ഒഴിവാക്കുക ⏭</button></div>
    <div class="st-hp hidden">❤️<span><i></i></span></div>
    <div class="st-card hidden"><small></small><h2 lang="ml"></h2><p lang="ml"></p></div>`; $("#hud").appendChild(el);
  const menu = document.createElement("div"); menu.id = "storyMenu"; menu.className = "overlay hidden"; document.body.appendChild(menu);
  const q = (s) => el.querySelector(s), show = (e, on) => e.classList.toggle("hidden", !on), act = (w, v, p, cb) => socket.emit("story", w, v, p, cb || (() => {})), done = () => Math.max(0, Math.min(MISSIONS.length, +store.get("story", 0) || 0));
  let S = null, me = null, mine = null, talk = null, hide = false, npcs = [], npcKey = "", goons = new Map(), near = null, cardT = 0, busy = 0;
  // ---------------- people ----------------
  function person(look, x, z, a) { const g = buildPerson(look, "#c22", "", { hi: !isTouch }); g.scale.setScalar(P); g.position.set(x, SK.heightAt(d.map(), x, z), z); g.rotation.y = -a; g.traverse((o) => { o.userData.keep = true; }); scene.add(g); return g; }
  const drop = (g) => { scene.remove(g); g.userData.gone = true; if (g.userData.human) g.userData.human.dispose(); };
  const mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"); g.font = "900 58px sans-serif"; g.textAlign = "center"; g.lineWidth = 9; g.strokeStyle = "#5a3200"; g.strokeText("!", 32, 53); g.fillStyle = "#ffd34a"; g.fillText("!", 32, 53); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })(), depthTest: false, transparent: true })); mark.scale.set(26, 26, 1); mark.renderOrder = 21; mark.visible = false; scene.add(mark);
  const dots = [0, 1, 2, 3].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true })); s.scale.set(24, 24, 1); s.visible = false; scene.add(s); return s; }), itemTex = new Map(); function itemMap(t) { if (!itemTex.has(t)) { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"); g.font = "46px serif"; g.textAlign = "center"; g.fillText(t, 32, 48); const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; itemTex.set(t, x); } return itemTex.get(t); }
  function cast() {       // who stands there in this step
    const st = S && MISSIONS[S.m].steps[S.i], key = S && st.who ? `${S.m}.${S.i}` : ""; if (key === npcKey) return; npcKey = key; npcs.forEach((n) => drop(n.g)); npcs = []; if (!key) return;
    [st.who, ...(st.also ? st.also.split(",") : [])].forEach((w, i) => { const x = S.a[0] + (i ? (i % 2 ? 34 : -34) : 0), z = S.a[1] + (i ? 14 : 0), g = person(WHO[w].look, x, z, Math.atan2(me.y - z, me.x - x)); npcs.push({ w, g, x, z, mad: st.mad }); });
  }
  class Goon {
    constructor(t) { this.g = person(typeof t[5] === "string" ? WHO[t[5]].look : THUGS[t[5] % THUGS.length], t[1], t[2], t[3]); this.x = t[1]; this.y = t[2]; this.a = t[3]; this.phase = 0; this.down = 0; this.boss = typeof t[5] === "string"; if (this.boss) this.g.scale.setScalar(P * 1.08); const c = (this.cv = document.createElement("canvas")); c.width = 128; c.height = 20; this.tx = new THREE.CanvasTexture(c); this.bar = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tx, transparent: true, depthWrite: false })); this.bar.scale.set(this.boss ? 60 : 40, this.boss ? 9.4 : 6.2, 1); this.bar.position.y = 108; this.g.add(this.bar); this.hp = -1; }
    set(t, dt) {
      const px = this.x, py = this.y, e = Math.min(1, dt * 10); this.x += (t[1] - this.x) * e; this.y += (t[2] - this.y) * e; let da = t[3] - this.a; da = Math.atan2(Math.sin(da), Math.cos(da)); this.a += da * Math.min(1, dt * 9); const mv = Math.hypot(this.x - px, this.y - py); this.phase += mv * 0.085 / P; if (t[4] !== this.hp) { this.hp = t[4]; const g = this.cv.getContext("2d"); g.clearRect(0, 0, 128, 20); g.fillStyle = "rgba(0,0,0,0.65)"; g.fillRect(0, 0, 128, 20); g.fillStyle = t[6] ? "#ff5a3c" : "#ffb03c"; g.fillRect(3, 3, 122 * this.hp / 100, 14); this.tx.needsUpdate = true; }
      const far = Math.hypot(this.x - me.x, this.y - me.y) > 1500, g = this.g; g.visible = !far; if (far) return; const dead = t[4] <= 0; this.down = Math.max(0, Math.min(1, this.down + (dead ? dt * 3.2 : -dt * 3))); this.bar.visible = !dead; g.position.set(this.x, SK.heightAt(d.map(), this.x, this.y) + this.down * 5, this.y); g.rotation.order = "YZX"; g.rotation.y = -this.a; g.rotation.z = this.down * Math.PI / 2; animatePerson(g, this.phase, mv > dt * 14 && !dead, false, dt);
    }
    drop() { this.tx.dispose(); this.bar.material.dispose(); drop(this.g); }
  }
  // ---------------- talking ----------------
  function line() {
    const L = talk.say[talk.n], me1 = L[0] === "me", w = WHO[L[0]]; q(".st-say b").textContent = me1 ? (mine && mine.n) || "നീ" : w.ml; q(".st-say").classList.toggle("st-me", me1); q(".st-next").textContent = isTouch ? "തൊടുക ▸" : "Space ▸"; talk.t = 0; talk.txt = [...L[1]]; q(".st-say p").textContent = ""; speak(L[1]);
  }
  function next() { if (!talk || talk.end) return; if (talk.t * 34 < talk.txt.length) { talk.t = 99; return; } if (++talk.n >= talk.say.length) finish(); else { sfx("note", null, null, 330); line(); } }
  function finish() { if (!talk || talk.end) return; talk.end = 1; act("heard", 0, 0, () => stop()); setTimeout(stop, 1500); } function stop() { if (!talk) return; talk = null; show(q(".st-talk"), false); document.body.classList.remove("st-cine"); try { speechSynthesis.cancel(); } catch { /* no speech */ } }
  function begin() { if (busy > performance.now()) return; busy = performance.now() + 600; act("talk", 0, 0, (r) => { if (!r.ok) return; talk = { say: MISSIONS[r.m].steps[r.i].say, n: 0, t: 0, txt: [] }; show(q(".st-talk"), true); document.body.classList.add("st-cine"); line(); }); }
  q(".st-talk").addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); if (e.target.closest(".st-all")) finish(); else next(); });
  // ---------------- cards, menu ----------------
  function card(a, b, c, ms, cls) { const e = q(".st-card"); e.className = "st-card " + (cls || ""); e.children[0].textContent = a; e.children[1].textContent = b; e.children[2].textContent = c; void e.offsetWidth; e.classList.add("in"); cardT = performance.now() + ms; }
  function start(m) { menu.classList.add("hidden"); act("start", m, m < done() ? 1 : 0, (r) => { if (r.ok) { hide = false; const M = MISSIONS[m]; card(`${ST.title} · ${m + 1}/${MISSIONS.length}`, M.ml, M.brief, 5200); sfx("bell"); } else pushFeed(r.why === "wanted" ? "🚓 Lose the police first" : "📖 The story can't start right now", "info"); }); }
  function open() {
    if (document.pointerLockElement) document.exitPointerLock(); const n = done(); let ch = 0; menu.innerHTML = `<div class="st-sheet kasavu"><header><div><h2 lang="ml">${ST.title}</h2><span>${ST.sub} · ${n}/${MISSIONS.length}</span></div><button type="button" class="st-close" aria-label="Close">✕</button></header><div class="st-list">${MISSIONS.map((M, i) => `${M.ch !== ch ? ((ch = M.ch), `<h3 lang="ml">${CHAPTERS[ch]}</h3>`) : ""}<button type="button" data-m="${i}" ${i > n ? "disabled" : ""} class="${i < n ? "done" : i === n ? "now" : ""}"><b lang="ml">${i > n ? "🔒" : i < n ? "✓" : "▶"} ${M.ml}</b><span>${M.name}${i < n ? " · again" : ` · ${M.pay} 🪙`}</span></button>`).join("")}</div></div>`; menu.classList.remove("hidden"); const c = menu.querySelector(".now"); if (c) c.scrollIntoView({ block: "center" });
  }
  menu.addEventListener("click", (e) => { const b = e.target.closest("[data-m]"); if (b && !b.disabled) start(+b.dataset.m); else if (e.target === menu || e.target.closest(".st-close")) menu.classList.add("hidden"); });
  q(".st-go").onclick = () => open(); q(".st-x").onclick = () => { hide = true; }; q(".st-skip").onclick = () => act("skip", 0, 0, (r) => { if (!r.ok) pushFeed("⏩ Not right now", "info"); }); q(".st-quit").onclick = () => act("quit");
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
  return {
    open, get talking() { return !!talk; }, get on() { return !!S; }, goons,
    key(c) { if (talk) { if (c === "Space" || c === "Enter" || c === "KeyE") next(); else if (c === "Escape") finish(); return true; } if (!menu.classList.contains("hidden") && c === "Escape") { menu.classList.add("hidden"); return true; } if (c === "KeyL") { if (menu.classList.contains("hidden")) open(); else menu.classList.add("hidden"); return true; } return false; },
    click() { if (talk) next(); },
    prompt(kk) { if (!S || S.k !== "talk" || talk || !mine || !mine.al) return null; const dd = Math.hypot(S.x - me.x, S.y - me.y); if (dd > S.r + 10) return null; if (mine.cr) return [`🚶 Get out to talk · ${kk("E")}`, "🚶 Get out", null]; const w = WHO[MISSIONS[S.m].steps[S.i].who]; return [`💬 <b lang="ml">${w.ml}</b> · ${kk("E")} to talk`, "💬 Talk", begin]; },
    event(e) {
      const my = e.id === d.myId();
      if (e.type === "th_strike") { const t = goons.get(e.id); if (t) { t.g.userData.strike = e.k; sfx("swish", t.x, t.y); } return; }
      if (e.type === "th_hit") { const t = goons.get(e.id); if (t && !e.down) t.g.userData.strike = "ouch"; sfx(e.k === "slap" || e.k === "chap" || e.k === "chappal" ? "slap" : "punch", e.x, e.y); comic(e.x, e.y); if (e.by === d.myId()) d.hitMarker(e.down); if (e.down && Math.random() < 0.4) speak("അയ്യോ, തല്ലല്ലേ!", { x: e.x, y: e.y }); return; }
      if (!my) return;
      if (e.type === "st_step") sfx("bell", null, null, 0.12); else if (e.type === "st_got") { sfx("coin"); pushFeed(`${e.k === "deliver" ? "☕" : MISSIONS[S ? S.m : 0].steps[S ? S.i : 0]?.item || "📄"} ${e.n}/${e.of}`, "me"); }
      else if (e.type === "st_seen") { pushFeed("👀 They have seen you!", "me"); sfx("whistle", null, null); } else if (e.type === "st_chap") card("🩴", "ചെരുപ്പ് കൊണ്ട് അവസാന അടി!", isTouch ? "🩴 അമർത്തി ചെരുപ്പൂരി അടിക്കൂ" : "C അമർത്തി ചെരുപ്പൂരി അടിക്കൂ", 3600, "warn");
      else if (e.type === "st_fail") { card("ഒന്നുകൂടി ശ്രമിക്കാം", { dead: "വീണുപോയി!", time: "സമയം തീർന്നു!", away: "രക്ഷപ്പെട്ടു പോയി!", jail: "പോലീസ് പിടിച്ചു!" }[e.why] || "പരാജയം", "ഇതേ ഭാഗത്ത് നിന്ന് വീണ്ടും തുടങ്ങും", 3400, "bad"); sfx("die"); }
      else if (e.type === "st_done") { const n = done(); if (e.m >= n) { store.set("story", e.m + 1); d.saved(); } const last = e.m === MISSIONS.length - 1; card(last ? "കഥ പൂർത്തിയായി · The End" : "മിഷൻ പാസ്സ്! · Mission passed", MISSIONS[e.m].ml, e.pay ? `+${e.pay} 🪙` : "വീണ്ടും കളിച്ചതിന് നന്ദി", last ? 9000 : 5000, "win"); sfx("kill"); hide = false; }
    },
    // the camera of a talking scene: over the shoulder of the one who listens
    camera(cam, dt) {
      if (!talk || !npcs.length || !me) return false; const n0 = npcs[0], sp = talk.say[Math.min(talk.n, talk.say.length - 1)][0], n = npcs.find((x) => x.w === sp) || n0, f = SK.heightAt(d.map(), me.x, me.y), h = 1.55 * 32, mineTalk = sp === "me", A = mineTalk ? [me.x, me.y] : [n.x, n.z], B = mineTalk ? [n0.x, n0.z] : [me.x, me.y], dx = B[0] - A[0], dz = B[1] - A[1], l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, sd = mineTalk ? -1 : 1, D = Math.min(40, l * 0.62);
      v1.set(A[0] + ux * D - uz * 25 * sd, f + h + 4, A[1] + uz * D + ux * 25 * sd); v2.set(A[0] + uz * 5 * sd, f + h - 4, A[1] - ux * 5 * sd); if (talk.cut !== talk.n) { talk.cut = talk.n; talk.push = 0; } talk.push += dt; v1.addScaledVector(v2.clone().sub(v1).normalize(), Math.min(5, talk.push * 0.9)); cam.position.copy(v1); cam.lookAt(v2); return true;
    },
    frame(dt, p, m, L, nowP) {
      me = p; mine = m; S = (L && L.story) || null; if (S && S.k === "talk" && S.a === undefined) S.a = [S.x, S.y]; cast(); if (talk && (!S || S.k !== "talk")) stop();
      const st = S && MISSIONS[S.m].steps[S.i], seen = new Set(); for (const t of (L && L.th) || []) { seen.add(t[0]); let g = goons.get(t[0]); if (!g) goons.set(t[0], (g = new Goon(t))); g.set(t, dt); } for (const [i, g] of goons) if (!seen.has(i)) { g.drop(); goons.delete(i); }
      for (const n of npcs) { const dd = Math.hypot(n.x - p.x, n.z - p.y); n.g.visible = dd < 1600; if (!n.g.visible) continue; if (dd < 420) { let e = -Math.atan2(p.y - n.z, p.x - n.x) - n.g.rotation.y; e = Math.atan2(Math.sin(e), Math.cos(e)); n.g.rotation.y += e * Math.min(1, dt * 5); } const sp = talk && talk.say[Math.min(talk.n, talk.say.length - 1)][0]; animatePerson(n.g, 0, false, false, dt, sp === n.w ? (n.mad ? "angry" : "talk") : undefined); }
      mark.visible = !!(npcs.length && !talk && npcs[0].g.visible); if (mark.visible) mark.position.set(npcs[0].x, npcs[0].g.position.y + 72 + Math.sin(nowP / 260) * 3, npcs[0].z);
      dots.forEach((s, i) => { const t = S && S.pts && i >= (S.n || 0) ? S.pts[i] : null; s.visible = !!t; if (t) { const im = itemMap(st.item || "☕"); if (s.material.map !== im) { s.material.map = im; s.material.needsUpdate = true; } s.position.set(t[0], SK.heightAt(d.map(), t[0], t[1]) + 34 + Math.sin(nowP / 300 + i) * 4, t[1]); } });
      if (talk) { const av = avatar(); if (av && npcs[0]) av.strikeFace(Math.atan2(npcs[0].z - p.y, npcs[0].x - p.x)); talk.t += dt; const n = Math.min(talk.txt.length, Math.floor(talk.t * 34)); if (n !== talk.sn || talk.sl !== talk.n) { talk.sn = n; talk.sl = talk.n; q(".st-say p").textContent = talk.txt.slice(0, n).join(""); } }
      const hp = m && m.al && !talk ? m.hp : 100; show(q('.st-hp'), hp < 100); if (hp < 100) { q('.st-hp i').style.width = `${hp}%`; q('.st-hp').classList.toggle('low', hp < 35); }
      if (cardT && nowP > cardT) { cardT = 0; show(q(".st-card"), false); }
      const n = done(), chip = !S && !hide && !talk && m && m.al && !m.cr && n < MISSIONS.length && !cardT; show(q(".st-chip"), chip); if (chip) { const t = n ? `📖 അടുത്തത്: ${MISSIONS[n].ml}` : `📖 സ്റ്റോറി മോഡ്: ${ST.title}`; if (el.dataset.c !== t) { el.dataset.c = t; q(".st-chip span").textContent = t; q(".st-go").textContent = n ? "തുടരുക" : "തുടങ്ങാം"; } }
      const G = q(".st-goal"); show(G, !!S && !talk); document.body.classList.toggle("st-on", !!S); if (!S || talk) return; const dd = Math.hypot(S.x - p.x, S.y - p.y), mt = Math.round(dd / 32), boss = S.k === "chase" || S.k === "evade";
      q(".st-t").textContent = `📖 ${MISSIONS[S.m].ml} · ${S.i + 1}/${MISSIONS[S.m].steps.length}`; q(".st-l").textContent = st.lb + (S.of ? ` ${S.n || 0}/${S.of}` : ""); const far = ["go", "drive", "talk"].includes(S.k) && dd > 1800; show(q(".st-skip"), far && !(m && m.wn));
      const tl = S.end ? Math.ceil(S.end / 1000) : 0; q(".st-m").textContent = S.f ? "…" : S.k === "evade" ? "⭐ വണ്ടിയെടുത്ത് ദൂരേക്ക് പോകൂ" : `${tl ? `⏱ ${tl}s · ` : ""}${mt > 1200 ? (mt / 1000).toFixed(1) + " km" : mt + " m"}${S.k === "drive" && m && !m.cr && dd > S.r ? " · 🚗 വണ്ടിയിൽ കയറൂ" : ""}`; q(".st-m").classList.toggle("hot", !!tl && tl < 15); show(q(".st-bar"), boss); if (boss) q(".st-bar i").style.width = `${Math.round((S.pr || 0) * 100)}%`;
    },
    clear() { stop(); npcs.forEach((x) => drop(x.g)); npcs = []; npcKey = ""; for (const g of goons.values()) g.drop(); goons.clear(); mark.visible = false; dots.forEach((s) => (s.visible = false)); S = null; hide = false; menu.classList.add("hidden"); },
  };
}
