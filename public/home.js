/* Your own house from the inside: the door and its bell, sitting, sleeping, tea and TV,
   visitors, and arranging furniture (a view from above, drag things where you like). */
import * as THREE from "three";
import { buildInterior, furniture, place, shade, blob, drawTv, CHANNELS } from "./home3d.js";
const SK = window.SK, H = SK.HOME, LV = H.LV;
const WHY = { far: "വാതിലിന്റെ അടുത്തേക്ക് നിൽക്കൂ", wanted: "🚓 പോലീസ് പിന്നാലെയുണ്ട്! ഇപ്പോൾ കയറാൻ പറ്റില്ല", shut: "🔒 വീട് പൂട്ടിയിരിക്കുന്നു. ബെൽ അടിക്കൂ", away: "🔔 വീട്ടിൽ ആരുമില്ല", wait: "ഒരു നിമിഷം…", busy: "ഇപ്പോൾ പറ്റില്ല", old: "ക്ഷണം കഴിഞ്ഞുപോയി", taken: "അവിടെ ആളുണ്ട്", full: "വയർ നിറഞ്ഞു! കുറച്ചു കഴിഞ്ഞ് മതി", money: "കോയിൻ തികയില്ല", room: "ഇവിടെ വെക്കാൻ സ്ഥലമില്ല", max: `ഒരു വീട്ടിൽ ${H.MAX} സാധനങ്ങൾ വരെ`, gone: "ആള് പോയി", here: "ആള് ഇവിടെത്തന്നെയുണ്ട്" };

export function homeApp(d) {
  const { socket, isTouch, esc, sfx, $, view, renderer } = d, emit = (m, cb) => socket.emit("home", m, cb || (() => {})), show = (e, on) => e.classList.toggle("hidden", !on);
  const say = (r, ok) => { if (r && r.ok) { if (ok) d.feed(ok); } else d.feed(WHY[r && r.why] || "ഇപ്പോൾ പറ്റില്ല"); return !!(r && r.ok); };
  let i = -1, data = null, asking = 0, S = null, objs = [], me = null, mine = null, snap = null, deco = null, near = null, tvT = 0, tAt = 0, swingT = 0;

  // ---------------- on screen ----------------
  const bar = document.createElement("div"); bar.id = "hmBar"; bar.className = "hidden"; $("#hud").appendChild(bar);
  const list = document.createElement("div"); list.id = "hmList"; list.className = "hidden"; $("#hud").appendChild(list);
  const el = document.createElement("div"); el.id = "hmDeco"; el.className = "hidden"; el.innerHTML = `<div class="hd-pad"></div><aside class="hd-side"><header><b>വീട് ഒരുക്കാം</b><span class="hd-w"></span><button type="button" data-d="x" aria-label="Close">✕</button></header><nav></nav><div class="hd-grid"></div></aside><div class="hd-tools hidden"></div><p class="hd-tip"></p>`; $("#hud").appendChild(el);
  const pad = el.querySelector(".hd-pad"), grid = el.querySelector(".hd-grid"), nav = el.querySelector("nav"), tools = el.querySelector(".hd-tools"), tipEl = el.querySelector(".hd-tip");
  const people = () => ((snap && snap.players) || []).filter((p) => p.id !== d.myId() && !p.b);
  let barKey = "";
  function drawBar() { const on = !!(data && mine && mine.lv >= LV && !deco), key = on ? `${data.i}|${data.mine}|${data.open}|${data.owner}` : ""; if (key === barKey) return; barKey = key; show(bar, on); if (!on) { show(list, false); return; } bar.innerHTML = `<b lang="ml">🏡 ${esc(data.ml)}</b>` + (data.mine ? `<button type="button" data-h="deco">🛋️ ഒരുക്കാം</button><button type="button" data-h="ask">👋 വിളിക്കാം</button><button type="button" data-h="door">${data.open ? "🔓 തുറന്നു" : "🔒 പൂട്ടി"}</button>` : `<span>${esc(data.owner || "")}-ന്റെ വീട്</span>`); }
  bar.addEventListener("click", (e) => { const a = e.target.closest("[data-h]")?.dataset.h; if (a === "deco") decorate(true); else if (a === "ask") { show(list, list.classList.contains("hidden")); drawList(); } else if (a === "door") emit({ t: "door", o: !data.open }, (r) => { if (r.ok) { data.open = r.open; sfx("thock"); drawBar(); d.feed(r.open ? "🔓 ആർക്കും കയറാം" : "🔒 ബെൽ അടിക്കുന്നവരെ മാത്രം കയറ്റാം"); } }); });
  function drawList() { const P = people(); list.innerHTML = `<header><b>കൂട്ടുകാർ</b><button type="button" data-x aria-label="Close">✕</button></header>` + (P.length ? P.map((p) => `<div><span>${esc(p.n)}</span>${p.lv === mine.lv ? `<button type="button" data-out="${esc(p.id)}">യാത്രയാക്കാം</button>` : `<button type="button" data-ask="${esc(p.id)}">വിളിക്കാം</button>`}</div>`).join("") : `<p>ഈ റൂമിൽ വേറെ കൂട്ടുകാർ ഇല്ല. റൂം കോഡ് <b>${esc(d.code())}</b> അയച്ചുകൊടുക്കൂ.</p>`); }
  list.addEventListener("click", (e) => { const s = e.target.closest("button")?.dataset; if (!s) return; if (s.x != null) return show(list, false); if (s.ask) emit({ t: "ask", id: s.ask }, (r) => say(r, "👋 ക്ഷണം അയച്ചു")); if (s.out) emit({ t: "out", id: s.out }, () => setTimeout(drawList, 400)); });

  // a card with yes and no: the bell, or an invitation
  function card(html, yes, go, ms = 45000) { document.querySelectorAll(".hm-card").forEach((x) => x.remove()); const r = document.createElement("div"); r.className = "ph-come hm-card"; r.innerHTML = `<span>${html}</span><button type="button">${yes}</button><button type="button" aria-label="No">✕</button>`; const off = setTimeout(() => r.remove(), ms); r.children[1].onclick = () => { clearTimeout(off); r.remove(); go(); }; r.children[2].onclick = () => { clearTimeout(off); r.remove(); }; $("#hud").appendChild(r); if (document.pointerLockElement && !isTouch) d.feed("Y = " + yes); card.yes = () => { if (r.isConnected) { r.children[1].click(); return true; } return false; }; }
  const bell = () => { sfx("bell", null, null, 0.2); setTimeout(() => sfx("note", null, null, 1320), 260); };
  socket.on("home", (m) => {
    if (!d.inGame() || !m) return;
    if (m.t === "ring") { bell(); card(`🔔 <b>${esc(m.n)}</b> വാതിൽക്കൽ (${esc(m.name)})`, "കയറി വാ", () => emit({ t: "let", id: m.id, i: m.i }, (r) => say(r))); }
    else if (m.t === "ask") { bell(); card(`🏡 <b>${esc(m.n)}</b> വീട്ടിലേക്ക് വിളിക്കുന്നു`, "പോകാം", () => { d.fade(m.ml, "വീട്ടിലേക്ക്"); emit({ t: "go", i: m.i }, (r) => { if (!say(r)) d.fade(null); }); }); }
    else if (m.t === "in") d.fade("🏡", "വാതിൽ തുറന്നു"); else if (m.t === "out") d.feed("👋 വീണ്ടും വരൂ!");
  });

  // ---------------- the door, from outside ----------------
  function prompt(k) {
    const p = d.me(), P = (d.map().plots || []).find((q) => Math.abs(q.door[0] - p.x) < 75 && Math.abs(q.door[1] - p.y) < 75 && Math.hypot(q.door[0] - p.x, q.door[1] - p.y) < 68); if (!P) return null; const owner = d.owner(P.id); if (!owner) return null; const n = d.map().plots.indexOf(P), own = d.isMe(owner);
    const enter = () => { d.fade(P.ml, own ? "വീട്ടിലേക്ക്" : `${owner}-ന്റെ വീട്`); emit({ t: "enter", i: n }, (r) => { if (!r.ok) { d.fade(null); if (r.why === "shut") { bell(); emit({ t: "ring", i: n }, (q) => say(q, "🔔 ബെൽ അടിച്ചു. വാതിൽ തുറക്കുന്നത് കാത്തിരിക്കൂ")); } else say(r); } else sfx("thock"); }); };
    return own ? [`🏡 <b lang="ml">${esc(P.ml)}</b> · ${k("E")} അകത്ത് കയറാം`, "🚪 അകത്തേക്ക്", enter] : [`🏡 <b>${esc(owner)}</b>-ന്റെ വീട് · ${k("E")} കയറാം / ബെൽ അടിക്കാം`, "🔔 ബെൽ", enter];
  }

  // ---------------- the rooms ----------------
  const screenCv = document.createElement("canvas"); screenCv.width = 320; screenCv.height = 180; const sg = screenCv.getContext("2d"); let X = null;
  function makeScene() {
    const scene = new THREE.Scene(); scene.background = new THREE.Color("#1a1512"); const hemi = new THREE.HemisphereLight("#fff6e6", "#a58a70", 1.6), sun = new THREE.DirectionalLight("#fff3dc", 1.3), a = new THREE.PointLight("#ffd9a0", 1, 420, 1), b = new THREE.PointLight("#ffd9a0", 1, 380, 1); sun.position.set(-160, 400, 240); a.position.set(-80, 80, 50); b.position.set(150, 80, 50); const room = buildInterior(), at = new THREE.Group(); at.add(room.g, sun, sun.target, a, b); scene.add(hemi, at);
    const tex = new THREE.CanvasTexture(screenCv); tex.colorSpace = THREE.SRGBColorSpace; X = { screen: new THREE.MeshBasicMaterial({ map: tex }), shade: new THREE.MeshBasicMaterial({ color: "#ffe2a8", side: THREE.DoubleSide }), tex }; const pick = new THREE.Mesh(new THREE.BoxGeometry(1, 0.6, 1), new THREE.MeshBasicMaterial({ color: "#3ddc6a", transparent: true, opacity: 0.38, depthWrite: false })); pick.visible = false; pick.renderOrder = 3; at.add(pick);
    S = { scene, hemi, sun, a, b, room, at, pick };
  }
  const addItem = (it, n) => { const g = new THREE.Group(), f = furniture(it[0], X), s = shade(it); g.add(f); if (s) g.add(s); g.userData = { n, f }; place(g, it); S.at.add(g); return g; };
  function fill() { for (const o of objs) S.at.remove(o); objs = data.items.map(addItem); if (!d.map().homes) d.map().homes = new Map(); d.map().homes.set(data.i, H.solids(data.items)); S.room.paint(data.wall, data.floor); backdrop(); }
  const backdrop = () => S.scene.background.set(deco ? "#1a1512" : H.PAINT[data.wall][0]).multiplyScalar(deco ? 1 : 0.5);      // what shows past an open side
  function load(k) { if (performance.now() - asking < 700) return; asking = performance.now(); emit({ t: "get", i: k }, (r) => { asking = 0; if (!r.ok) return; const fresh = !data || data.i !== r.i, same = data && !fresh && JSON.stringify(data.items) === JSON.stringify(r.items) && data.wall === r.wall && data.floor === r.floor; data = r; if (!S) makeScene(); const P = H.at(r.i); S.at.position.set(P.x, 0, P.y); if (!same) fill(); if (deco) { if (deco.n != null && !data.items[deco.n]) pickNone(); refresh(); } if (fresh) { view.yaw = -Math.PI / 2; view.pitch = 0.16; setTimeout(() => d.fade(null), 150); if (r.mine && !d.store.get("hm-seen", 0)) { d.store.set("hm-seen", 1); d.announce("🏡 സ്വന്തം വീട്!", "“ഒരുക്കാം” എന്നതിൽ തൊട്ട് സോഫയും ടിവിയും വാങ്ങൂ"); } } }); }

  // what is close enough to use: [text, button, what to do]
  function usable(k) {
    const P = H.at(data.i), u = me.x - P.x, v = me.y - P.y, tv = data.items.some((q) => H.ITEMS[q[0]].use === "tv"), nextTv = () => { const c = (snap.hi[2] + 1) % CHANNELS.length; emit({ t: "tv", c }); sfx("hop"); }, chan = tv ? `📺 ${snap.hi[2] ? CHANNELS[snap.hi[2]] : "ഓഫ്"}` : "";
    if (mine.hs) { const it = data.items[mine.hs[0]], lie = it && H.ITEMS[it[0]].lie; return lie ? ["😴 ഉറങ്ങുന്നു… ഊർജം കൂടുന്നു. എഴുന്നേൽക്കാൻ നടക്കൂ", "🧍 എഴുന്നേൽക്കാം", () => emit({ t: "up" })] : tv ? [`${chan} · ${k("E")} ചാനൽ മാറ്റാം · എഴുന്നേൽക്കാൻ നടക്കൂ`, "📺 ചാനൽ", nextTv] : ["എഴുന്നേൽക്കാൻ നടക്കൂ", "🧍 എഴുന്നേൽക്കാം", () => emit({ t: "up" })]; }
    if (Math.hypot(u - H.DOOR[0], v - H.DOOR[1]) < 46) return [`🚪 ${k("E")} പുറത്തേക്ക്`, "🚪 പുറത്തേക്ക്", () => { d.fade("🌴", "പുറത്തേക്ക്"); sfx("thock"); emit({ t: "leave" }); }];
    let best = null, bd = 34; const busy = new Set(snap.players.filter((p) => p.hs && p.lv === mine.lv && p.id !== d.myId()).map((p) => p.hs.join()));
    data.items.forEach((it, n) => { const q = H.ITEMS[it[0]], L = q.seat || q.lie; if (!L && !q.use) return; const b = H.box(it), dx = Math.max(b[0] - u, 0, u - b[2]), dy = Math.max(b[1] - v, 0, v - b[3]); if (Math.hypot(dx, dy) > 32) return; if (L) L.forEach((_, s) => { if (busy.has(n + "," + s)) return; const t = H.seatOf(it, s), e = Math.hypot(t.u - u, t.v - v) * (t.lie ? 0.55 : 0.75); if (e < bd + 12 && (!best || e < best.e)) best = { e, it, n, s, lie: t.lie }; }); else { const e = Math.hypot(dx, dy); if (e < bd && (!best || e < best.e)) best = { e, it, n, use: q.use }; } });
    if (Math.hypot(u + 180, v + 118) < 40 && (!best || best.e > 20)) return [`☕ ${k("E")} ചായ ഉണ്ടാക്കാം`, "☕ ചായ", () => emit({ t: "use", n: "stove" }, (r) => { if (say(r, "☕ നല്ല ചൂടു ചായ! +15 ⚡")) sfx("coin"); })];
    if (!best) return null; const nm = H.ITEMS[best.it[0]].ml, n = best.n;
    if (best.use === "tv") return [`${chan} · ${k("E")} ചാനൽ മാറ്റാം`, "📺 ചാനൽ", nextTv]; if (best.use === "eat") return [`🍛 ${k("E")} എന്തെങ്കിലും കഴിക്കാം`, "🍛 കഴിക്കാം", () => emit({ t: "use", n }, (r) => { if (say(r, "🍛 ചോറും മീൻകറിയും! +35 ⚡")) sfx("coin"); })];
    if (best.use === "music") return [`🎵 ${k("E")} പാട്ട് മാറ്റാം`, "🎵 പാട്ട്", d.radio]; if (best.use === "dress") return [`👕 ${k("E")} ഡ്രസ്സ് മാറാം`, "👕 ഡ്രസ്സ്", d.dress];
    return [`${best.lie ? "🛏️" : "🪑"} ${nm} · ${k("E")} ${best.lie ? "കിടക്കാം" : "ഇരിക്കാം"}`, best.lie ? "🛏️ കിടക്കാം" : "🪑 ഇരിക്കാം", () => emit({ t: "sit", n, s: best.s }, (r) => { if (!r.ok) say(r); })];
  }

  // ---------------- arranging ----------------
  // deco: { cat, it (the thing in hand), n (its place in the list, null = new), g (its mesh), ok, drag }
  const PW = () => el.querySelector(".hd-side").getBoundingClientRect().width || 260, ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hitP = new THREE.Vector3(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  function decorate(on) { if (on && (!data || !data.mine)) return; if (!on && deco) pickNone(); deco = on ? { cat: (deco && deco.cat) || "seat", it: null, n: null } : null; document.body.classList.toggle("home-deco", !!on); show(el, !!on); barKey = "-"; drawBar(); if (on) { if (document.pointerLockElement) document.exitPointerLock(); d.push(); drawSide(); refresh(); } else { d.camera.clearViewOffset(); d.camera.far = 60000; } S.room.fans.forEach((f) => (f.visible = !on)); backdrop(); }
  const thumbs = new Map(), wants = new Set();
  function drawSide() {
    nav.innerHTML = [...H.CATS, ["paint", "പെയിന്റും തറയും", "🎨"]].map(([k, t, e]) => `<button type="button" data-c="${k}" class="${deco.cat === k ? "on" : ""}" title="${t}" aria-label="${t}">${e}</button>`).join("");
    if (deco.cat === "paint") grid.innerHTML = `<h4>ചുമർ · ${H.PAINT_COST} 🪙</h4><div class="hd-sw">${H.PAINT.map(([c, t], q) => `<button type="button" data-wall="${q}" class="${data.wall === q ? "on" : ""}"><i style="background:${c}"></i>${t}</button>`).join("")}</div><h4>തറ · ${H.FLOOR_COST} 🪙</h4><div class="hd-sw">${H.FLOORS.map((t, q) => `<button type="button" data-floor="${q}" class="${data.floor === q ? "on" : ""}"><i style="background:${["#7f2a22", "#e9e7e0", "#96603a", "repeating-conic-gradient(#8f2f27 0 25%, #efe2bd 0 50%) 0 0/50% 50%"][q]}"></i>${t}</button>`).join("")}</div>`;
    else { const w = d.wallet(); grid.innerHTML = `<div class="hd-items">${Object.entries(H.ITEMS).filter(([, q]) => q.cat === deco.cat).map(([k, q]) => `<button type="button" data-k="${k}" class="${w < q.price ? "poor" : ""}"><img alt="" data-t="${k}" ${thumbs.has(k) ? `src="${thumbs.get(k)}"` : ""}><b>${q.ml}</b><span>${q.price} 🪙</span></button>`).join("")}</div>`; for (const [k, q] of Object.entries(H.ITEMS)) if (q.cat === deco.cat && !thumbs.has(k)) wants.add(k); }
    el.querySelector(".hd-w").textContent = `${d.wallet()} 🪙`;
  }
  // little pictures of the furniture, drawn once with the same models
  let shot = null;
  function thumb(k) {
    if (!shot) { const s = new THREE.Scene(), l = new THREE.DirectionalLight("#fff", 2.4); l.position.set(40, 90, 70); s.add(new THREE.HemisphereLight("#fff", "#b9a78c", 2), l); shot = { s, c: new THREE.PerspectiveCamera(28, 1.25, 1, 900), t: new THREE.WebGLRenderTarget(200, 160, { samples: 4 }), b: new Uint8Array(200 * 160 * 4) }; }
    const g = furniture(k, { shade: new THREE.MeshBasicMaterial({ color: "#ffe2a8", side: THREE.DoubleSide }) }), q = H.ITEMS[k]; shot.s.add(g); const bb = new THREE.Box3().setFromObject(g), c = bb.getCenter(new THREE.Vector3()), r = bb.getSize(new THREE.Vector3()).length() / 2, dir = q.wall ? new THREE.Vector3(0.25, 0.1, 1) : q.flat ? new THREE.Vector3(0.3, 1.5, 1) : new THREE.Vector3(0.62, 0.52, 1); shot.c.position.copy(c).addScaledVector(dir.normalize(), r / Math.sin(14 * Math.PI / 180) * 0.92); shot.c.lookAt(c);
    const col = new THREE.Color(), al = renderer.getClearAlpha(); renderer.getClearColor(col); const old = renderer.getRenderTarget(); renderer.setRenderTarget(shot.t); renderer.setClearColor("#000", 0); renderer.clear(); renderer.render(shot.s, shot.c); renderer.readRenderTargetPixels(shot.t, 0, 0, 200, 160, shot.b); renderer.setRenderTarget(old); renderer.setClearColor(col, al); shot.s.remove(g);
    const cv = document.createElement("canvas"); cv.width = 200; cv.height = 160; const x = cv.getContext("2d"), im = x.createImageData(200, 160); for (let y = 0; y < 160; y++) for (let a = 0; a < 200; a++) { const f = ((159 - y) * 200 + a) * 4, t = (y * 200 + a) * 4; for (let e = 0; e < 3; e++) im.data[t + e] = 255 * Math.pow(shot.b[f + e] / 255, 0.4545); im.data[t + 3] = shot.b[f + 3]; } x.putImageData(im, 0, 0); const u = cv.toDataURL(); thumbs.set(k, u); grid.querySelectorAll(`[data-t="${k}"]`).forEach((e) => (e.src = u));
  }
  const others = () => data.items, price = () => H.ITEMS[deco.it[0]].price;
  function refresh() {        // colour under the thing in hand, and its buttons
    if (!deco) return; const it = deco.it; S.pick.visible = !!it; show(tools, !!it); tipEl.textContent = it ? "വിരൽ കൊണ്ട് നീക്കി വെക്കൂ" : isTouch ? "സാധനത്തിൽ തൊട്ടാൽ നീക്കാം, തിരിക്കാം, വിൽക്കാം" : "Click a thing to move it, R to turn it"; if (!it) return;
    deco.ok = H.fits(others(), it, deco.n == null ? undefined : deco.n); place(deco.g, it); const q = H.ITEMS[it[0]], w = it[3] % 2; S.pick.material.color.set(deco.ok ? "#3ddc6a" : "#ff4a3c"); if (q.wall) { S.pick.position.set(it[1], q.y - 22, it[2]); S.pick.scale.set(w ? 5 : q.w + 4, 6, w ? q.w + 4 : 5); } else { const b = H.box(it); S.pick.position.set(it[1], 1.4, it[2]); S.pick.scale.set(b[2] - b[0] + 5, 1, b[3] - b[1] + 5); }
    const fresh = deco.n == null, key = `${fresh}|${deco.ok}|${it[0]}|${d.wallet() >= price()}`; if (tools.dataset.k === key) return; tools.dataset.k = key;
    tools.innerHTML = `<b>${q.ml}</b>${q.wall ? "" : `<button type="button" data-d="turn">↻ തിരിക്കാം</button>`}${fresh ? `<button type="button" class="go" data-d="buy" ${deco.ok && d.wallet() >= price() ? "" : "disabled"}>✓ ${price()} 🪙</button><button type="button" data-d="none">✕ വേണ്ട</button>` : `<button type="button" class="go" data-d="none">✓ മതി</button><button type="button" class="bad" data-d="sell">വിൽക്കാം +${Math.floor(price() / 2)} 🪙</button>`}`;
  }
  function pickNone() { if (!deco) return; if (deco.it) { if (deco.n == null) S.at.remove(deco.g); else if (data.items[deco.n]) place(deco.g, data.items[deco.n]); } deco.it = null; deco.n = null; deco.g = null; tools.dataset.k = ""; refresh(); }
  function pickOld(n) { pickNone(); deco.n = n; deco.it = [...data.items[n]]; deco.g = objs[n]; refresh(); }
  function pickNew(k) {       // the nearest free place to where you stand
    pickNone(); const P = H.at(data.i), u0 = Math.max(-200, Math.min(200, me.x - P.x)), v0 = Math.max(-130, Math.min(130, me.y - P.y)), q = H.ITEMS[k]; let best = null, bd = 1e9;
    if (q.wall) for (let u = -230; u <= 230; u += 14) for (let v = -160; v <= 160; v += 14) { const s = H.snap(k, u, v, true); if (!s || !H.fits(data.items, s)) continue; const e = Math.hypot(s[1] - u0, s[2] - v0) + (s[3] === 0 ? 0 : 60); if (e < bd) { bd = e; best = s; } }
    else for (let r = 0; r < 4; r++) for (let u = -224; u <= 224; u += 8) for (let v = -152; v <= 152; v += 8) { const e = Math.hypot(u - u0, v - v0) + r * 12; if (e < bd && H.fits(data.items, [k, u, v, r])) { bd = e; best = [k, u, v, r]; } }
    if (!best) return d.feed(WHY.room); deco.it = best; deco.g = addItem(best, null); refresh(); sfx("hop");
  }
  function save() {           // an old thing dropped at a new place
    if (!deco || deco.n == null || !deco.it) return; const n = deco.n, it = [...deco.it], was = data.items[n]; if (it.every((x, q) => x === was[q])) return; if (!deco.ok) { deco.it = [...was]; refresh(); d.feed(WHY.room); return; } data.items[n] = it; sfx("thock"); emit({ t: "move", n, it }, (r) => { if (!r.ok) { data.items[n] = was; say(r); fill(); } });
  }
  function turnIt() { if (!deco || !deco.it || H.ITEMS[deco.it[0]].wall) return; deco.it[3] = (deco.it[3] + 1) % 4; nudge(); refresh(); if (deco.n != null && deco.ok) save(); sfx("hop"); }
  function nudge() { const it = deco.it, b = H.box(it); it[1] += Math.max(0, -H.W + 2 - b[0]) - Math.max(0, b[2] - H.W + 2); it[2] += Math.max(0, -H.D + 2 - b[1]) - Math.max(0, b[3] - H.D + 2); it[1] = Math.round(it[1]); it[2] = Math.round(it[2]); }
  function buy() { const it = [...deco.it]; emit({ t: "buy", it }, (r) => { if (!say(r)) return; d.setWallet(r.wallet); sfx("coin"); d.feed(`✓ ${H.ITEMS[it[0]].ml} വാങ്ങി`); const g = deco && deco.g; if (deco) { deco.it = null; deco.g = null; tools.dataset.k = ""; } if (g) S.at.remove(g); data.items.push(it); fill(); if (deco) { drawSide(); refresh(); } }); }
  function sell() { const n = deco.n; emit({ t: "sell", n }, (r) => { if (!say(r)) return; d.setWallet(r.wallet); sfx("coin"); pickNone(); data.items.splice(n, 1); fill(); drawSide(); refresh(); }); }
  el.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b || !deco) return; const s = b.dataset; if (s.c) { deco.cat = s.c; pickNone(); grid.scrollTop = 0; return drawSide(); } if (s.k) return pickNew(s.k);
    if (s.wall || s.floor) { const k = s.wall ? "wall" : "floor", c = +(s.wall || s.floor); if (data[k] === c) return; return emit({ t: "paint", k, c }, (r) => { if (!say(r)) return; d.setWallet(r.wallet); data[k] = c; S.room.paint(data.wall, data.floor); backdrop(); sfx("coin"); drawSide(); }); }
    ({ x: () => decorate(false), turn: turnIt, buy, none: () => { save(); pickNone(); }, sell })[s.d]?.();
  });
  const floorAt = (e, y) => { ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(ndc, d.camera); plane.constant = -y; const q = ray.ray.intersectPlane(plane, hitP), P = H.at(data.i); return q ? [q.x - P.x, q.z - P.y] : null; };
  const under = (e) => { ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(ndc, d.camera); const L = objs.map((o) => o.userData.f), hit = ray.intersectObjects(deco.g && deco.n == null ? [...L, deco.g] : L, true)[0]; if (!hit) return null; let o = hit.object; while (o && !(o.userData && "n" in o.userData)) o = o.parent; return o; };
  const topY = (it) => (H.ITEMS[it[0]].wall ? H.ITEMS[it[0]].y : 0);
  pad.addEventListener("pointerdown", (e) => { if (!deco || deco.drag) return; e.preventDefault(); const o = under(e); if (o && o.userData.n != null && o.userData.n !== deco.n) { if (deco.n == null && deco.it) { /* keep the new thing in hand */ } else { save(); pickOld(o.userData.n); } } else if (!o && deco.n != null) { const q = floorAt(e, 0), b = H.box(H.ITEMS[deco.it[0]].wall ? ["side", deco.it[1], deco.it[2], 0] : deco.it); if (!q || q[0] < b[0] - 14 || q[0] > b[2] + 14 || q[1] < b[1] - 14 || q[1] > b[3] + 14) { save(); pickNone(); return; } } if (!deco.it) return; const q = floorAt(e, topY(deco.it)); if (!q) return; deco.drag = { id: e.pointerId, u: deco.it[1] - q[0], v: deco.it[2] - q[1] }; if (deco.n == null && Math.hypot(deco.drag.u, deco.drag.v) > 60) deco.drag.u = deco.drag.v = 0; pad.setPointerCapture(e.pointerId); });
  pad.addEventListener("pointermove", (e) => { const D = deco && deco.drag; if (!D || D.id !== e.pointerId || !deco.it) return; const q = floorAt(e, topY(deco.it)); if (!q) return; const u = q[0] + D.u, v = q[1] + D.v, k = deco.it[0]; if (H.ITEMS[k].wall) { const s = H.snap(k, u, v, true); if (s) deco.it = s; } else { deco.it[1] = Math.round(u / 2) * 2; deco.it[2] = Math.round(v / 2) * 2; nudge(); } refresh(); });
  const drop = (e) => { if (!deco || !deco.drag || deco.drag.id !== e.pointerId) return; deco.drag = null; if (deco.n != null) save(); refresh(); }; pad.addEventListener("pointerup", drop); pad.addEventListener("pointercancel", drop);

  // ---------------- every frame ----------------
  const from = new THREE.Vector3(), aim = new THREE.Vector3(), dir = new THREE.Vector3(); let camOk = false; const feet = [];
  const cut = (P, x, y, z) => { const u = x - P.x, v = z - P.y; if (Math.abs(u) > H.W + 26 || Math.abs(v) > H.D + 26) return true; for (const w of H.WALLS) if (u > w[0] - 5 && u < w[2] + 5 && v > w[1] - 5 && v < w[3] + 5) return true; const mineAt = mine.hs ? data.items[mine.hs[0]] : null; for (const it of data.items) { const q = H.ITEMS[it[0]]; if (it === mineAt || q.wall || q.flat || y > q.h + 5) continue; const b = H.box(it); if (u > b[0] - 4 && u < b[2] + 4 && v > b[1] - 4 && v < b[3] + 4) return true; } return false; };
  function camera(c, dt, x, z) {
    const P = H.at(data.i);
    if (deco) { const w = innerWidth, h = innerHeight, f = Math.min(1, (w - PW()) / w), T = 0.728, B = 66, L = Math.max(500 / (T * (w / h) * f), 372 * h / (h - B) / T); if (Math.abs(c.fov - 40) > 0.01) c.fov = 40; c.setViewOffset(w, h, -PW() / 2, B * 0.3, w, h);      // room for the shop on the left and the buttons below
      const t = 68 * Math.PI / 180; c.position.set(P.x, Math.sin(t) * L, P.y + 6 + Math.cos(t) * L); c.lookAt(P.x, 0, P.y - 10); c.updateMatrixWorld(); camOk = false; return; }
    if (c.view && c.view.enabled) c.clearViewOffset(); const fv = innerWidth < innerHeight ? 78 : 66; if (Math.abs(c.fov - fv) > 0.04) { c.fov = fv; c.updateProjectionMatrix(); }
    const s = data.items[mine.hs ? mine.hs[0] : -1], low = s ? (H.ITEMS[s[0]].lie ? 24 : 34) : 52, cp = Math.cos(view.pitch), cy = Math.cos(view.yaw), sy = Math.sin(view.yaw); dir.set(cy * cp, -Math.sin(view.pitch), sy * cp); aim.set(x - sy * 14, low, z + cy * 14); if (cut(P, aim.x, aim.y, aim.z)) aim.set(x, low, z);
    let L = 14; const max = s ? 125 : 118; while (L < max && !cut(P, aim.x - dir.x * (L + 5), aim.y - dir.y * (L + 5), aim.z - dir.z * (L + 5))) L += 4; from.copy(aim).addScaledVector(dir, -L); from.y = Math.max(8, Math.min(92, from.y)); if (!camOk || c.position.distanceTo(from) > 300) { c.position.copy(from); camOk = true; } else c.position.lerp(from, Math.min(1, dt * 16)); c.lookAt(aim.addScaledVector(dir, 300));
  }
  const news = () => { const w = (snap && snap.w) || "clear", n = snap ? snap.players.filter((p) => !p.b).length : 1; return `${{ clear: "സംസ്ഥാനത്ത് തെളിഞ്ഞ കാലാവസ്ഥ", rain: "കനത്ത മഴ തുടരും, കുട കരുതുക", mist: "ഇടുക്കിയിൽ മൂടൽമഞ്ഞ്" }[w]}  ●  ${snap && snap.pm ? "തൃശ്ശൂർ പൂരം ഇപ്പോൾ നടക്കുന്നു" : "പൂരത്തിന് തേക്കിൻകാട് ഒരുങ്ങുന്നു"}  ●  ${esc(d.roomName())} മുറ്റത്ത് ${n} പേർ കളിക്കുന്നു  ●  ${esc(data.owner || "")}-ന്റെ വീട് അതിമനോഹരം എന്ന് നാട്ടുകാർ`; };
  const lookDay = new THREE.Color();
  return {
    get inside() { return !!(data && S && mine && mine.lv >= LV && data.i === mine.lv - LV); }, get decorating() { return !!deco; }, get scene() { return S && S.scene; }, prompt, camera,
    // where a person sits or lies in the house you are in (used by the figures)
    seat(p) { if (!data || !p.hs || p.lv !== LV + data.i) return null; const it = data.items[p.hs[0]], s = it && H.seatOf(it, p.hs[1]); if (!s) return null; const sw = it[0] === "swing" ? Math.sin(swingT * 1.9) : 0, [fx, fz] = H.turn(0, 1, it[3]); return { ...s, hands: it[0] === "pc" || it[0] === "desk", x: H.at(data.i).x + s.u + fx * sw * 12, y: H.at(data.i).y + s.v + fz * sw * 12, up: Math.abs(sw) * 1.1 }; },
    key(c) { if (c === "KeyY" && card.yes && card.yes()) return true; if (deco) { if (c === "Escape") decorate(false); else if (c === "KeyR") turnIt(); else if (c === "Enter" && deco.it && deco.n == null && deco.ok) buy(); else if ((c === "Delete" || c === "Backspace") && deco.n != null) sell(); return true; } if (this.inside && data.mine && c === "KeyB") { decorate(true); return true; } return false; },
    // returns the line for the E button
    frame(dt, p, m, L, k) {
      me = p; mine = m; snap = L; const want = m.lv - LV; if (!data || data.i !== want || (L.hi && L.hi[0] === want && L.hi[1] !== data.ver)) load(want); if (!data || data.i !== want || !S) return null;
      tAt += dt; swingT += dt; S.room.fans.forEach((f, q) => (f.rotation.y += dt * (7 + q)));
      const tod = L.tod ?? 0.3, night = tod > 0.82 || tod < 0.12, dusk = !night && (tod > 0.68 || tod < 0.18); lookDay.set(night ? "#1a2744" : dusk ? "#f0a878" : L.w === "rain" ? "#93a3ab" : "#ffffff"); S.room.view.color.lerp(lookDay, Math.min(1, dt * 2)); const day = night ? 0 : dusk ? 0.55 : 1, e = Math.min(1, dt * 2); S.hemi.intensity += (0.95 + day * 0.75 - S.hemi.intensity) * e; S.sun.intensity += (0.35 + day * 0.95 - S.sun.intensity) * e; S.a.intensity = S.b.intensity = S.a.intensity + ((night ? 95 : dusk ? 60 : 22) - S.a.intensity) * e; X.shade.color.set(night || dusk ? "#ffe2a8" : "#d8c9a8");
      const ch = L.hi ? L.hi[2] : 0; if (tAt - tvT > (isTouch ? 0.11 : 0.06)) { tvT = tAt; if (ch) { drawTv(sg, ch, (d.now() / 1000) % 4000, ch === 1 ? news() : ""); X.tex.needsUpdate = true; } else if (X.was !== 0) { sg.fillStyle = "#07090c"; sg.fillRect(0, 0, 320, 180); X.tex.needsUpdate = true; } if (ch && X.was != null && ch !== X.was && ch === 3) d.feed("🎵 ഓണപ്പാട്ടുകൾ"); X.was = ch; }
      const mins = tod * 1440; for (const o of objs) { const u = o.userData.f.userData; if (u.hands) { u.hands[0].rotation.z = -(mins / 720) * Math.PI * 2; u.hands[1].rotation.z = -(mins / 60) * Math.PI * 2; } if (u.flames) u.flames.children.forEach((f, q) => f.scale.setScalar(0.9 + Math.sin(tAt * 11 + q * 2) * 0.14)); if (u.fish) u.fish.forEach((f, q) => { const a = tAt * (0.5 + q * 0.09) + q * 1.7; f.position.set(Math.sin(a) * 13, 25 + q * 1.7 + Math.sin(a * 2.3) * 1.2, Math.sin(a * 0.7 + q) * 4); f.rotation.y = Math.cos(a) > 0 ? 0 : Math.PI; }); if (u.swing) u.swing.rotation.x = L.players.some((q) => q.hs && q.lv === m.lv && q.hs[0] === o.userData.n) ? -Math.sin(swingT * 1.9) * 0.18 : u.swing.rotation.x * (1 - Math.min(1, dt)); }
      { const P = H.at(data.i); let n = 0; for (const q of L.players) { if (q.lv !== m.lv || q.hs) continue; let f = feet[n]; if (!f) { f = feet[n] = blob(); S.at.add(f); } n++; f.visible = true; f.position.set((q.id === d.myId() ? p.x : q.x) - P.x, 1, (q.id === d.myId() ? p.y : q.y) - P.y); } for (; n < feet.length; n++) feet[n].visible = false; }
      if (deco) { if (!m.al) decorate(false); else if (wants.size) { const w = wants.values().next().value; wants.delete(w); thumb(w); } }
      drawBar(); near = deco ? null : usable(k); return near;
    },
    // back outside
    out() { if (deco) decorate(false); const had = data; data = null; camOk = false; if (d.camera.view && d.camera.view.enabled) d.camera.clearViewOffset(); if (had) d.fade(null); mine = null; drawBar(); show(list, false); },
    clear() { this.out(); document.querySelectorAll(".hm-card").forEach((x) => x.remove()); },
  };
}
