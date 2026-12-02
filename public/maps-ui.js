/* Map picker (with coin unlocks) and the full map view. Shared by the 3D and Lite pages. */
(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const store = {
    get(k, d) { try { const v = localStorage.getItem("sk-" + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem("sk-" + k, JSON.stringify(v)); } catch { /* private mode */ } },
  };

  let unlocked = new Set(store.get("maps", ["gramam"]));
  unlocked.add("gramam");
  let selected = store.get("map", "gramam");
  if (!SK.MAPS[selected] || !unlocked.has(selected)) selected = "gramam";
  let confirming = null;
  let onChange = () => {};

  const thumbs = {};
  function thumb(map) {
    if (!thumbs[map.id]) {
      const c = document.createElement("canvas"); c.width = 240; c.height = 160;
      MapDraw.drawOverview(map, c);
      thumbs[map.id] = c.toDataURL("image/jpeg", 0.8);
    }
    return thumbs[map.id];
  }

  function renderCards() {
    const box = $("#mapCards");
    if (!box) return;
    const wallet = store.get("wallet", 0);
    box.innerHTML = SK.MAP_LIST.map((m) => {
      const open = unlocked.has(m.id), sel = m.id === selected;
      let action = "";
      if (!open) {
        if (confirming === m.id) action = `<button class="map-buy confirm" data-buy="${m.id}">Spend ${m.price} coins?</button>`;
        else if (wallet >= m.price) action = `<button class="map-buy" data-buy="${m.id}">Unlock · ${m.price} coins</button>`;
        else action = `<span class="map-need">🔒 ${m.price} coins · need ${m.price - wallet} more</span>`;
      }
      return `<div class="map-card ${sel ? "sel" : ""} ${open ? "" : "locked"}" data-map="${m.id}" role="button" tabindex="0" aria-pressed="${sel}">
        <div class="map-thumb" style="background-image:url(${thumb(m)})">${open ? "" : '<span class="lock">🔒</span>'}${sel ? '<span class="tick">✓</span>' : ""}</div>
        <div class="map-info"><b>${m.name}</b> <span lang="ml">${m.ml}</span><small>${m.desc}</small>${action}</div>
      </div>`;
    }).join("");
  }

  function select(id) {
    if (!unlocked.has(id)) return;
    selected = id; store.set("map", id); confirming = null;
    renderCards(); onChange(id);
  }

  function buy(id) {
    const m = SK.MAPS[id], wallet = store.get("wallet", 0);
    if (!m || unlocked.has(id) || wallet < m.price) return;
    if (confirming !== id) { confirming = id; renderCards(); return; }
    store.set("wallet", wallet - m.price);
    unlocked.add(id); store.set("maps", [...unlocked]);
    confirming = null;
    const w = $("#walletAmt"); if (w) w.textContent = wallet - m.price;
    select(id);
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-buy]");
    if (b) { e.stopPropagation(); buy(b.dataset.buy); return; }
    const c = e.target.closest("[data-map]");
    if (c) select(c.dataset.map);
  });
  document.addEventListener("keydown", (e) => {
    const c = e.target.closest && e.target.closest("[data-map]");
    if (c && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); select(c.dataset.map); }
  });

  // ---------------- full map view ----------------
  let fmMap = null, fmOpen = false, fmState = null, fmRaf = 0;
  const base = () => $("#fmBase"), live = () => $("#fmLive");

  function sizeFull(map) {
    const maxW = Math.min(innerWidth - 40, 1100), maxH = innerHeight - 130;
    const scale = Math.min(maxW / map.world.w, maxH / map.world.h);
    return { w: Math.round(map.world.w * scale), h: Math.round(map.world.h * scale) };
  }

  function openFull(map, getState) {
    fmMap = map; fmState = getState; fmOpen = true;
    const { w, h } = sizeFull(map);
    for (const c of [base(), live()]) { c.width = w; c.height = h; c.style.width = w + "px"; c.style.height = h + "px"; }
    MapDraw.drawOverview(map, base(), { labels: true });
    $("#fmName").textContent = map.name;
    $("#fmMl").textContent = map.ml;
    $("#fullmap").classList.remove("hidden");
    cancelAnimationFrame(fmRaf);
    const loop = () => { if (!fmOpen) return; drawLive(); fmRaf = requestAnimationFrame(loop); };
    loop();
  }
  function closeFull() { fmOpen = false; $("#fullmap").classList.add("hidden"); cancelAnimationFrame(fmRaf); }
  function toggleFull(map, getState) { if (fmOpen) closeFull(); else openFull(map, getState); }

  function drawLive() {
    const c = live(), g = c.getContext("2d"), st = fmState && fmState();
    g.clearRect(0, 0, c.width, c.height);
    if (!st) return;
    const sx = c.width / fmMap.world.w, sy = c.height / fmMap.world.h;
    for (const [, x, y, k] of st.pickups || []) {
      if (!k || k === "manga" && fmMap.mangoTrees.length < 5) { g.font = "14px serif"; g.textAlign = "center"; g.fillText("🥭", x * sx, y * sy + 5); continue; }
      g.fillStyle = { coin: "#ffd34a", manga: "#f2a03a", chakka: "#9bb83a", thenga: "#8a5a2a" }[k] || "#fff";
      g.beginPath(); g.arc(x * sx, y * sy, 2.2, 0, Math.PI * 2); g.fill();
    }
    g.font = "13px serif"; g.textAlign = "center";
    for (const [x, y, t] of st.icons || []) g.fillText(t, x * sx, y * sy + 5);
    for (const l of st.landmarks || []) {
      g.font = "16px serif"; g.textAlign = "center"; g.fillText(l.found ? "✅" : "📍", l.x * sx, l.y * sy + 6);
    }
    for (const o of st.others || []) {
      g.fillStyle = o.c; g.strokeStyle = "#fff"; g.lineWidth = 2;
      g.beginPath(); g.arc(o.x * sx, o.y * sy, 6, 0, Math.PI * 2); g.fill(); g.stroke();
      if (o.label) { g.font = "700 11px 'Baloo Chettan 2', sans-serif"; g.textAlign = "center"; g.lineWidth = 3; g.strokeStyle = "rgba(0,0,0,0.7)"; g.strokeText(o.label, o.x * sx, o.y * sy - 9); g.fillStyle = "#fff"; g.fillText(o.label, o.x * sx, o.y * sy - 9); }
    }
    if (st.leader) {
      g.font = "20px serif"; g.textAlign = "center"; g.fillText("👑", st.leader.x * sx, st.leader.y * sy + 7);
      g.font = "700 12px 'Baloo Chettan 2', sans-serif"; g.lineWidth = 3; g.strokeStyle = "rgba(0,0,0,0.7)";
      g.strokeText(st.leader.name, st.leader.x * sx, st.leader.y * sy + 22); g.fillStyle = "#ffe08a"; g.fillText(st.leader.name, st.leader.x * sx, st.leader.y * sy + 22);
    }
    if (st.me) {
      const t = performance.now() / 400;
      g.strokeStyle = `rgba(255,255,255,${0.4 + Math.sin(t) * 0.3})`; g.lineWidth = 2;
      g.beginPath(); g.arc(st.me.x * sx, st.me.y * sy, 14 + Math.sin(t) * 3, 0, Math.PI * 2); g.stroke();
      g.save(); g.translate(st.me.x * sx, st.me.y * sy); g.rotate(st.me.a);
      g.fillStyle = "#fff"; g.strokeStyle = "#b4472e"; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(12, 0); g.lineTo(-8, -8); g.lineTo(-3, 0); g.lineTo(-8, 8); g.closePath(); g.fill(); g.stroke();
      g.restore();
    }
  }

  document.addEventListener("click", (e) => { if (e.target.id === "fmClose" || e.target.id === "fullmap") closeFull(); });
  addEventListener("resize", () => { if (fmOpen) openFull(fmMap, fmState); });

  window.MapUI = {
    renderCards,
    selected: () => selected,
    onSelect(fn) { onChange = fn; },
    refresh: renderCards,
    openFull, closeFull, toggleFull,
    isFullOpen: () => fmOpen,
  };
})();
