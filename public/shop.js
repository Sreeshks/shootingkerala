/* Shop: buy guns, traditional dress and extras with coins. Shows a rotating 3D preview. */
import * as THREE from "three";
import { buildPerson, animatePerson, buildGun } from "./person3d.js";

const SK = window.SK;
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem("sk-" + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("sk-" + k, JSON.stringify(v)); } catch { /* private mode */ } },
};

const owned = {
  w: new Set(store.get("owned-w", ["pistol"])),
  o: new Set(store.get("owned-o", ["mundu"])),
  // accessories: older saves only had the cooling glass as true/false
  x: new Set(store.get("owned-x", store.get("owned-g", false) ? ["glasses"] : [])),
};
owned.w.add("pistol"); owned.o.add("mundu");
const eq = {
  w: owned.w.has(store.get("eq-w", "pistol")) ? store.get("eq-w", "pistol") : "pistol",
  o: owned.o.has(store.get("eq-o", "mundu")) ? store.get("eq-o", "mundu") : "mundu",
  x: SK.parseExtras(store.get("eq-x", store.get("eq-g", false) ? "glasses" : "")).filter((id) => owned.x.has(id)),
};
let tab = "guns", confirming = null, previewW = null, previewX = null;
// logging in brings your saved things from the server: pick them up
window.addEventListener("profile-loaded", () => {
  owned.w = new Set(store.get("owned-w", ["pistol"])); owned.o = new Set(store.get("owned-o", ["mundu"])); owned.x = new Set(store.get("owned-x", []));
  owned.w.add("pistol"); owned.o.add("mundu");
  eq.w = owned.w.has(store.get("eq-w", "pistol")) ? store.get("eq-w", "pistol") : "pistol";
  eq.o = owned.o.has(store.get("eq-o", "mundu")) ? store.get("eq-o", "mundu") : "mundu";
  eq.x = SK.parseExtras(store.get("eq-x", "")).filter((id) => owned.x.has(id));
});
// wearing something takes off whatever was in that slot
function wear(id) { const slot = SK.EXTRAS[id].slot; eq.x = eq.x.filter((x) => SK.EXTRAS[x].slot !== slot); eq.x.push(id); }
const extrasStr = (list) => SK.cleanExtras(list.join(","));

// coupon codes: percent off every item in the shop
const COUPONS = { SREESH: 100 };
let coupon = COUPONS[store.get("coupon", "")] ? store.get("coupon", "") : "";
const off = () => COUPONS[coupon] || 0;
const cost = (item) => Math.round(item.price * (1 - off() / 100));
function priceTag(item) {
  const c = cost(item);
  if (!item.price) return "Free";
  return off() ? `<s>🪙 ${item.price}</s> ${c ? "🪙 " + c : "FREE"}` : `🪙 ${item.price}`;
}

export function loadout() { return { weapon: eq.w, weapons: [...owned.w], outfit: eq.o, glasses: extrasStr(eq.x), oc: store.get("oc", "") || "" }; }
// your own colours for the shirt and the mundu / trousers
const SWATCH = ["#f4f1e6", "#ffffff", "#1b1b1b", "#c8302a", "#e67e22", "#f2c12e", "#3fae4a", "#1f6f4a", "#2f7fd0", "#16386e", "#8e44ad", "#e98bb0", "#8a6a4a", "#b59a5b", "#7f8c8d", "#00a8a8"];
function colorPanel() {
  const O = SK.OUTFITS[eq.o] || SK.OUTFITS.mundu, [t, b] = String(store.get("oc", "") || "").split(",");
  const row = (which, cur) => `<div class="cswatch">${SWATCH.map((c) => `<button type="button" class="csw ${c === cur ? "on" : ""}" data-oc="${which}:${c}" style="background:${c}" aria-label="${c}"></button>`).join("")}</div>`;
  return `<div class="scolors"><b>🎨 Your colours for ${esc(O.name)}</b>
    <p class="muted small">Shirt / top</p>${row("t", t || O.top)}
    <p class="muted small">Mundu / bottom</p>${row("b", b || O.bottom)}
    <button type="button" class="sbtn" data-oc="reset">Back to the shop colours</button></div>`;
}
const wallet = () => store.get("wallet", 0);
function setWallet(v) { store.set("wallet", v); const w = $("#walletAmt"); if (w) w.textContent = v; $("#shopWallet").textContent = v; }
function save() {
  store.set("owned-w", [...owned.w]); store.set("owned-o", [...owned.o]); store.set("owned-x", [...owned.x]);
  store.set("eq-w", eq.w); store.set("eq-o", eq.o); store.set("eq-x", extrasStr(eq.x));
  window.dispatchEvent(new Event("loadout-change"));
}

// ---------------- cards ----------------
function bar(label, v) { return `<span class="sbar"><em>${label}</em><i style="--v:${Math.round(Math.max(0.06, Math.min(1, v)) * 100)}%"></i></span>`; }

function card(kind, item) {
  const id = item.id;
  const has = kind === "w" ? owned.w.has(id) : kind === "o" ? owned.o.has(id) : owned.x.has(id);
  const on = kind === "w" ? eq.w === id : kind === "o" ? eq.o === id : eq.x.includes(id);
  let btn;
  if (has) btn = kind === "g"
    ? `<button class="sbtn ${on ? "on" : ""}" data-act="toggle-g" data-id="${id}">${on ? "Wearing ✓ · Take off" : "Wear"}</button>`
    : `<button class="sbtn ${on ? "on" : ""}" data-act="equip" data-kind="${kind}" data-id="${id}" ${on ? "disabled" : ""}>${on ? "Equipped ✓" : "Equip"}</button>`;
  else if (confirming === kind + id) btn = `<button class="sbtn buy confirm" data-act="buy" data-kind="${kind}" data-id="${id}">${cost(item) ? `Spend ${cost(item)} coins?` : "Get it free?"}</button>`;
  else if (wallet() >= cost(item)) btn = `<button class="sbtn buy" data-act="buy" data-kind="${kind}" data-id="${id}">Buy · ${priceTag(item)}</button>`;
  else btn = `<span class="sneed">🔒 ${priceTag(item)} · need ${cost(item) - wallet()} more</span>`;
  let stats = "";
  if (kind === "w") {
    const dps = (item.dmg * (item.pellets || 1)) / (item.interval / 1000);
    stats = `<div class="sstats">${bar("Damage", (item.dmg * (item.pellets || 1)) / 100)}${bar("Speed", 1 - item.interval / 2600)}${bar("Range", item.range / 1600)}${bar("Power", dps / 140)}</div>`;
  }
  return `<div class="scard ${on ? "on" : ""} ${has ? "" : "locked"}" data-preview="${kind}:${id}">
    <div class="sem">${item.emoji}</div>
    <div class="sinfo"><b>${esc(item.name)}</b> <span lang="ml">${esc(item.ml)}</span><small>${esc(item.desc)}</small>${stats}${btn}</div>
  </div>`;
}

function render() {
  $("#shopWallet").textContent = wallet();
  $("#couponMsg").textContent = off() ? `✅ ${coupon} applied: ${off() === 100 ? "everything is FREE!" : off() + "% off everything"}` : "";
  $("#couponIn").value = coupon;
  document.querySelectorAll("[data-stab]").forEach((b) => b.classList.toggle("active", b.dataset.stab === tab));
  const byPrice = (a, b) => a.price - b.price;
  const list = tab === "guns" ? Object.values(SK.WEAPONS).filter((w) => !w.hidden).sort(byPrice).map((w) => card("w", w))
    : tab === "colors" ? [colorPanel()]
    : tab === "dress" ? Object.values(SK.OUTFITS).filter((o) => !o.hidden).sort(byPrice).map((o) => card("o", o))
      : Object.values(SK.EXTRAS).sort(byPrice).map((x) => card("g", x));
  $("#shopList").innerHTML = list.join("");
  $("#shopEquipped").innerHTML = `Wearing <b>${esc(SK.OUTFITS[eq.o].name)}</b>${eq.x.map((x) => " " + SK.EXTRAS[x].emoji).join("")} · Carrying <b>${SK.WEAPONS[eq.w].emoji} ${esc(SK.WEAPONS[eq.w].name)}</b>${eq.w !== "pistol" ? " + 🔫 Pistol" : ""}`;
  rebuildPreview();
}

document.addEventListener("click", (e) => {
  const oc = e.target.closest("[data-oc]");
  if (oc && !$("#shop").classList.contains("hidden")) {
    const O = SK.OUTFITS[eq.o] || SK.OUTFITS.mundu, [t, b] = String(store.get("oc", "") || "").split(",");
    if (oc.dataset.oc === "reset") store.set("oc", "");
    else { const [w, c] = oc.dataset.oc.split(":"); store.set("oc", w === "t" ? `${c},${b || O.bottom}` : `${t || O.top},${c}`); }
    window.dispatchEvent(new Event("loadout-change")); render(); return;
  }
  const t = e.target.closest("[data-stab]");
  if (t) { tab = t.dataset.stab; confirming = null; previewW = null; previewX = null; render(); return; }
  const b = e.target.closest("[data-act]");
  if (!b || !$("#shop") || $("#shop").classList.contains("hidden")) return;
  const { act, kind, id } = b.dataset;
  if (act === "buy") {
    const item = kind === "w" ? SK.WEAPONS[id] : kind === "o" ? SK.OUTFITS[id] : SK.EXTRAS[id];
    if (wallet() < cost(item)) return;
    if (confirming !== kind + id) { confirming = kind + id; render(); return; }
    setWallet(wallet() - cost(item));
    if (kind === "w") { owned.w.add(id); eq.w = id; }
    else if (kind === "o") { owned.o.add(id); eq.o = id; }
    else { owned.x.add(id); wear(id); }
    confirming = null; save(); render();
    flash(`${item.emoji} ${item.name} is yours!`);
  } else if (act === "equip") {
    if (kind === "w") eq.w = id; else eq.o = id;
    save(); render();
  } else if (act === "toggle-g") { if (eq.x.includes(id)) eq.x = eq.x.filter((x) => x !== id); else wear(id); save(); render(); }
});
document.addEventListener("mouseover", (e) => {
  const c = e.target.closest && e.target.closest("[data-preview]");
  if (!c || $("#shop").classList.contains("hidden")) return;
  const [kind, id] = c.dataset.preview.split(":");
  const want = kind === "w" ? id : null;
  if (kind === "g") { if (previewX !== id) { previewX = id; rebuildPreview(); } return; }
  if (kind === "o" && previewO !== id) { previewO = id; rebuildPreview(); }
  else if (want !== previewW) { previewW = want; rebuildPreview(); }
});
let previewO = null;

function flash(msg) {
  const f = $("#shopFlash"); f.textContent = msg; f.classList.remove("show"); void f.offsetWidth; f.classList.add("show");
}

// ---------------- 3D preview ----------------
let renderer = null, scene, camera, figure = null, raf = 0, spin = 0.6;
function setupPreview() {
  if (renderer) return;
  const cv = $("#shopCanvas");
  renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(32, 1, 1, 1000);
  camera.position.set(0, 70, 230); camera.lookAt(0, 52, 0);
  scene.add(new THREE.HemisphereLight("#fff7e6", "#6b8f4a", 1.4));
  const d = new THREE.DirectionalLight("#ffffff", 1.6); d.position.set(80, 160, 120); scene.add(d);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(46, 50, 6, 40), new THREE.MeshLambertMaterial({ color: "#c9962b" }));
  base.position.y = -3; scene.add(base);
  let dragX = null;
  cv.addEventListener("pointerdown", (e) => { dragX = e.clientX; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener("pointermove", (e) => { if (dragX != null && figure) { figure.rotation.y += (e.clientX - dragX) * 0.02; dragX = e.clientX; } });
  cv.addEventListener("pointerup", () => (dragX = null));
}
let who = null;
function rebuildPreview() {
  if (!renderer) return;
  if (figure) scene.remove(figure);
  figure = new THREE.Group();
  const color = "#e63946";
  const tryOn = previewX && !eq.x.includes(previewX) ? (() => { const keep = eq.x.filter((x) => SK.EXTRAS[x].slot !== SK.EXTRAS[previewX].slot); return [...keep, previewX]; })() : eq.x;
  const oc = String(store.get("oc", "") || ""), O = SK.OUTFITS[previewO || eq.o] || SK.OUTFITS.mundu, [ct, cb] = oc.split(",");
  figure.add(who = buildPerson(oc && !previewO ? { ...O, top: ct || O.top, bottom: cb || O.bottom } : previewO || eq.o, color, extrasStr(tryOn), { hi: true }));
  figure.add(buildGun(previewW || eq.w));
  figure.rotation.y = spin;
  scene.add(figure);
}
function loop() {
  raf = requestAnimationFrame(loop);
  const cv = $("#shopCanvas"), w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * renderer.getPixelRatio())) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  if (figure) { figure.rotation.y += 0.008; spin = figure.rotation.y; }
  if (who && who.userData.human) animatePerson(who, 0, false, true, 1 / 60);     // holding the gun
  renderer.render(scene, camera);
}

export function openShop() {
  $("#shop").classList.remove("hidden");
  setupPreview();
  previewO = null; previewW = null; previewX = null; confirming = null;
  render();
  cancelAnimationFrame(raf); loop();
}
export function closeShop() { $("#shop").classList.add("hidden"); cancelAnimationFrame(raf); }
$("#shopClose").addEventListener("click", closeShop);
function applyCoupon() {
  const code = $("#couponIn").value.trim().toUpperCase().replace(/\s+/g, "");
  if (!code) { coupon = ""; store.set("coupon", ""); confirming = null; render(); return; }
  if (!COUPONS[code]) { $("#couponMsg").textContent = `❌ "${code}" isn't a valid coupon. Check the spelling and try again.`; return; }
  coupon = code; store.set("coupon", code); confirming = null; render();
  flash(off() === 100 ? "🎉 Coupon applied: everything is free!" : `🎉 Coupon applied: ${off()}% off`);
}
$("#couponBtn").addEventListener("click", applyCoupon);
$("#couponIn").addEventListener("keydown", (e) => { if (e.key === "Enter") applyCoupon(); });
$("#shop").addEventListener("click", (e) => { if (e.target.id === "shop") closeShop(); });
