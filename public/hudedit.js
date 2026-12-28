/* Your own screen layout: move, resize, fade or hide every button and panel. Saved on the device
   (and with your account). Phones and computers keep separate layouts. */
const TOUCH = [
  ["stick", "#stickL", "🕹️", "നടത്തം", "walk"], ["fire", "#fireBtn", "👊", "അടി / വെടി", "walk"], ["jump", "#jumpBtn", "⤒", "ചാട്ടം", "walk"], ["chap", "#chapBtn,#reloadBtn", "🩴", "ചെരുപ്പ് / റീലോഡ്", "walk"], ["throw", "#throwBtn", "🎯", "എറിയുക", "walk"],
  ["swap", "#swapBtn", "🔫", "ആയുധം മാറ്റുക", "walk"], ["act", "#carBtn", "👉", "ചെയ്യുക (E)", "both"], ["view", "#rideCam", "📷", "കാഴ്ച", "walk"],
  ["gas", "#gasBtn", "GAS", "ഗ്യാസ്", "drive"], ["brake", "#brakeBtn", "🛑", "ബ്രേക്ക്", "drive"], ["left", "#steerL", "◀", "ഇടത്തോട്ട്", "drive"], ["right", "#steerR", "▶", "വലത്തോട്ട്", "drive"],
  ["menu", ".top-left", "☰", "മെനു", "both"], ["chat", "#chatBtn", "💬", "ചാറ്റ്", "both"], ["phone", "#phoneBtn", "📱", "ഫോൺ", "both"], ["story", ".st-goal", "📖", "കഥ", "both"], ["board", ".board", "🏆", "ലീഡർബോർഡ്", "both"], ["health", ".bottom-left", "⚡", "ആരോഗ്യം, നാണയം", "both"], ["compass", "#compass", "🧭", "ദിശ", "both"], ["stars", "#starsHud", "⭐", "പോലീസ് സ്റ്റാർ", "both"], ["tip", "#carTip", "ℹ️", "അറിയിപ്പ്", "both"], ["job", "#jobHud", "🧰", "ജോലി", "both"],
];
const DESK = [["board", ".board", "🏆", "Leaderboard", "both"], ["map", "#minimap", "🗺️", "Small map", "both"], ["health", ".bottom-left", "⚡", "Energy, coins", "both"], ["guns", "#gtaGuns", "🔫", "Weapons", "both"], ["compass", "#compass", "🧭", "Compass", "both"], ["stars", "#starsHud", "⭐", "Police stars", "both"], ["tip", "#carTip", "ℹ️", "Hints", "both"], ["job", "#jobHud", "🧰", "Job", "both"], ["chat", "#chatBtn", "💬", "Chat", "both"], ["phone", "#phoneBtn", "📱", "Phone", "both"], ["story", ".st-goal", "📖", "Story", "both"], ["feed", "#feed", "📰", "News feed", "both"], ["menu", ".top-left", "☰", "Top buttons", "both"]];
const KEEP = new Set(["menu", "stick"]);       // without these you couldn't come back or move

export function createHud({ isTouch, store, onToggle }) {
  const ITEMS = isTouch ? TOUCH : DESK, KEY = isTouch ? "hud-ph" : "hud-pc", el = (s) => document.querySelector(s);
  let L = {}, open = false, sel = null, tab = "walk", back = null; const load = () => { const v = store.get(KEY, {}); L = v && typeof v === "object" ? JSON.parse(JSON.stringify(v)) : {}; };
  const W = () => innerWidth, H = () => innerHeight;
  function put([id, s]) { const c = L[id]; for (const e of document.querySelectorAll(s)) { e.style.translate = c && (c.x || c.y) ? `${(c.x * W()).toFixed(1)}px ${(c.y * H()).toFixed(1)}px` : ""; e.style.scale = c && c.s && c.s !== 1 ? c.s : ""; e.style.setProperty("--hud-o", c && c.o != null ? c.o : 1); e.classList.toggle("hud-fade", !!(c && c.o != null && c.o < 1)); e.classList.toggle("hud-off", !!(c && c.h) && !KEEP.has(id)); } }
  const apply = () => { load(); ITEMS.forEach(put); };
  // where a thing would be, even if the game is not showing it right now
  function rectOf([id, s]) {
    const e = el(s); if (!e) return null; const cls = e.className, st = e.getAttribute("style"), par = []; for (let p = e; p && p !== document.body; p = p.parentElement) par.push([p, p.className]);
    for (const [p] of par) p.classList.remove("hidden", "hud-off"); e.style.translate = "none"; e.style.scale = "none"; if (getComputedStyle(e).display === "none") e.style.setProperty("display", id === "board" || id === "health" ? "flex" : "block", "important");
    const r = e.getBoundingClientRect(), out = { x: r.left, y: r.top, w: Math.max(r.width, 44), h: Math.max(r.height, 30) }; for (const [p, c] of par) p.className = c; e.className = cls; if (st == null) e.removeAttribute("style"); else e.setAttribute("style", st);
    if (out.w > W() * 0.62) { out.x += (out.w - W() * 0.4) / 2; out.w = W() * 0.4; } out.h = Math.min(out.h, H() * 0.42); return out;
  }
  const root = document.createElement("div"); root.id = "hudEdit"; root.className = "hidden"; root.innerHTML = `<div class="he-boxes"></div><div class="he-bar" role="dialog" aria-label="Edit screen"><div class="he-top"><i class="he-grip" aria-hidden="true">⠿</i><b class="he-name"></b>${isTouch ? `<span class="he-tabs"><button type="button" data-t="walk">🚶 നടപ്പ്</button><button type="button" data-t="drive">🚗 വണ്ടി</button></span>` : ""}<button type="button" class="he-x" data-a="cancel" aria-label="Close without saving">✕</button></div>
    <div class="he-row"><button type="button" data-a="hide">👁 മറയ്ക്കുക</button><label>വലുപ്പം <input type="range" min="0.6" max="1.8" step="0.05" data-r="s"></label><label>തെളിച്ചം <input type="range" min="0.25" max="1" step="0.05" data-r="o"></label><button type="button" data-a="one">↺ പഴയപടി</button></div>
    <div class="he-row he-end"><button type="button" data-a="reset">എല്ലാം പഴയപടി</button><button type="button" class="he-save" data-a="save">✔ സേവ് ചെയ്യുക</button></div></div>`; document.body.appendChild(root);
  const boxes = root.querySelector(".he-boxes"), bar = root.querySelector(".he-bar"), name = root.querySelector(".he-name"), rs = root.querySelector("[data-r=s]"), ro = root.querySelector("[data-r=o]"), hb = root.querySelector("[data-a=hide]");
  const cur = () => (L[sel] = L[sel] || { x: 0, y: 0, s: 1, o: 1 });
  let B = {};
  function lay(id) { const b = B[id], c = L[id] || {}, s = c.s || 1; b.d.style.left = `${b.r.x + (c.x || 0) * W() + b.r.w / 2 * (1 - s)}px`; b.d.style.top = `${b.r.y + (c.y || 0) * H() + b.r.h / 2 * (1 - s)}px`; b.d.style.width = `${b.r.w * s}px`; b.d.style.height = `${b.r.h * s}px`; b.d.style.opacity = c.h ? 0.42 : Math.max(0.35, c.o ?? 1); b.d.classList.toggle("off", !!c.h); b.d.classList.toggle("on", id === sel); }
  function bars() { const it = ITEMS.find((i) => i[0] === sel), c = (sel && L[sel]) || {}; name.textContent = it ? `${it[2]} ${it[3]}` : isTouch ? "ഒരു ബട്ടൺ തൊട്ട് നീക്കൂ" : "Drag anything to move it"; for (const x of [rs, ro, hb, root.querySelector("[data-a=one]")]) x.disabled = !it; rs.value = c.s || 1; ro.value = c.o ?? 1; hb.disabled = !it || KEEP.has(sel); hb.textContent = c.h ? "👁 കാണിക്കുക" : "🚫 മറയ്ക്കുക"; root.querySelectorAll("[data-t]").forEach((t) => t.classList.toggle("on", t.dataset.t === tab)); }
  function draw() {
    boxes.innerHTML = ""; B = {}; const drv = document.body.classList.contains("driving"); if (isTouch) document.body.classList.toggle("driving", tab === "drive");
    for (const it of ITEMS) { if (isTouch && it[4] !== "both" && it[4] !== tab) continue; const r = rectOf(it); if (!r) continue; const d = document.createElement("div"); d.className = "he-box"; d.dataset.id = it[0]; d.innerHTML = `<span>${it[2]}</span><small>${it[3]}</small>`; if (it[0] === "stick" || it[0] === "fire") d.classList.add("round"); boxes.appendChild(d); B[it[0]] = { d, r }; lay(it[0]); }
    document.body.classList.toggle("driving", drv); if (!B[sel]) sel = null; bars();
  }
  let drag = null;
  boxes.addEventListener("pointerdown", (e) => { const d = e.target.closest(".he-box"); if (!d) { sel = null; bars(); Object.keys(B).forEach(lay); return; } sel = d.dataset.id; const c = cur(); drag = { id: sel, px: e.clientX, py: e.clientY, x: c.x, y: c.y }; d.setPointerCapture(e.pointerId); Object.keys(B).forEach(lay); bars(); });
  boxes.addEventListener("pointermove", (e) => { if (!drag) return; const c = cur(), b = B[drag.id], s = c.s || 1, w = b.r.w * s, h = b.r.h * s; let nx = b.r.x + b.r.w / 2 + drag.x * W() + e.clientX - drag.px, ny = b.r.y + b.r.h / 2 + drag.y * H() + e.clientY - drag.py; nx = Math.max(Math.min(w / 2, W() / 2), Math.min(W() - Math.min(w / 2, W() / 2), nx)); ny = Math.max(Math.min(h / 2, H() / 2), Math.min(H() - Math.min(h / 2, H() / 2), ny)); c.x = +((nx - b.r.x - b.r.w / 2) / W()).toFixed(4); c.y = +((ny - b.r.y - b.r.h / 2) / H()).toFixed(4); lay(drag.id); bar.classList.add("dim"); });
  // the panel itself can be pulled out of the way
  const top = root.querySelector(".he-top"); let bd = null, bx = 0, by = 0; top.addEventListener("pointerdown", (e) => { if (e.target.closest("button")) return; bd = [e.clientX - bx, e.clientY - by]; top.setPointerCapture(e.pointerId); });
  top.addEventListener("pointermove", (e) => { if (!bd) return; bx = Math.max(-W() * 0.45, Math.min(W() * 0.45, e.clientX - bd[0])); by = Math.max(-H() * 0.4, Math.min(H() * 0.4, e.clientY - bd[1])); bar.style.translate = `${bx}px ${by}px`; }); for (const n of ["pointerup", "pointercancel"]) top.addEventListener(n, () => (bd = null));
  const drop = () => { drag = null; bar.classList.remove("dim"); }; boxes.addEventListener("pointerup", drop); boxes.addEventListener("pointercancel", drop);
  rs.oninput = () => { if (sel) { cur().s = +rs.value; lay(sel); } }; ro.oninput = () => { if (sel) { cur().o = +ro.value; lay(sel); } };
  root.addEventListener("click", (e) => { const t = e.target.closest("[data-t]"), a = e.target.closest("[data-a]"); if (t) { tab = t.dataset.t; sel = null; draw(); return; } if (!a) return; const k = a.dataset.a;
    if (k === "hide" && sel) { const c = cur(); c.h = c.h ? 0 : 1; lay(sel); bars(); } else if (k === "one" && sel) { delete L[sel]; lay(sel); bars(); } else if (k === "reset") { L = {}; Object.keys(B).forEach(lay); bars(); } else if (k === "save") { for (const i in L) { const c = L[i]; if (!c.x && !c.y && (c.s || 1) === 1 && (c.o ?? 1) === 1 && !c.h) delete L[i]; } store.set(KEY, L); close(); } else if (k === "cancel") close(); });
  function close() { open = false; root.classList.add("hidden"); document.body.classList.remove("hud-editing"); apply(); onToggle && onToggle(false); if (back) back(); back = null; }
  addEventListener("resize", () => { if (open) draw(); else ITEMS.forEach(put); });
  apply();
  return { apply, get open() { return open; }, edit(done) { load(); back = done; open = true; sel = null; tab = document.body.classList.contains("driving") ? "drive" : "walk"; root.classList.remove("hidden"); document.body.classList.add("hud-editing"); onToggle && onToggle(true); draw(); }, close };
}
