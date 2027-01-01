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
  // A real map viewer: the terrain is drawn once into a sharp offscreen image, then each frame shows
  // the part you're looking at. Labels and markers are drawn at a fixed, readable size and labels
  // that would overlap are skipped (towns first). Drag or one finger to pan, wheel or pinch to zoom,
  // tap to drop a waypoint (Adventure).
  let fmMap = null, fmOpen = false, fmState = null, fmRaf = 0;
  const cam = { x: 0, y: 0, s: 1 };            // world point at the centre, screen px per world unit
  let fit = 1, W = 0, H = 0, dpr = 1;
  const bases = new Map();                       // map id -> { img, k }
  const cv = () => $("#fmLive");

  function baseFor(map) {
    let b = bases.get(map.id);
    if (b) return b;
    const long = 3200, k = long / Math.max(map.world.w, map.world.h);
    const img = document.createElement("canvas");
    img.width = Math.round(map.world.w * k); img.height = Math.round(map.world.h * k);
    MapDraw.drawOverview(map, img, { labels: false });
    b = { img, k };
    bases.set(map.id, b);
    return b;
  }
  function clampCam() {
    cam.s = Math.max(fit * 0.85, Math.min(fit * 150, cam.s));
    const hw = W / 2 / cam.s, hh = H / 2 / cam.s;
    cam.x = Math.max(Math.min(hw, fmMap.world.w / 2), Math.min(fmMap.world.w - Math.min(hw, fmMap.world.w / 2), cam.x));
    cam.y = Math.max(Math.min(hh, fmMap.world.h / 2), Math.min(fmMap.world.h - Math.min(hh, fmMap.world.h / 2), cam.y));
    const rb = $("#fmReset"); if (rb) rb.textContent = cam.s <= fit * 1.05 ? "Whole map" : `${(cam.s / fit).toFixed(1).replace(/\.0$/, "")}×`;
  }
  function zoomAt(f, sx, sy) {
    // keep the world point under (sx, sy) where it is while zooming
    const wx = cam.x + (sx - W / 2) / cam.s, wy = cam.y + (sy - H / 2) / cam.s;
    cam.s *= f; clampCam();
    cam.x = wx - (sx - W / 2) / cam.s; cam.y = wy - (sy - H / 2) / cam.s; clampCam();
  }
  function fitAll() { cam.x = fmMap.world.w / 2; cam.y = fmMap.world.h / 2; cam.s = fit; clampCam(); }
  function centreOnMe(zoomIn) {
    const st = fmState && fmState();
    if (!st || !st.me) return fitAll();
    cam.x = st.me.x; cam.y = st.me.y;
    if (zoomIn) cam.s = Math.max(fit, Math.min(fit * 6, H / (fmMap.world.h * (fmMap.adventure ? 0.16 : 0.6))));
    clampCam();
  }
  function sizeCanvas() {
    const wrap = $("#fmWrap"), r = wrap.getBoundingClientRect();
    W = Math.max(200, Math.round(r.width)); H = Math.max(160, Math.round(r.height));
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const c = cv(); c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); c.style.width = W + "px"; c.style.height = H + "px";
    fit = Math.min(W / fmMap.world.w, H / fmMap.world.h);
  }

  function openFull(map, getState) {
    fmMap = map; fmState = getState; fmOpen = true;
    $("#fmName").textContent = map.name;
    $("#fmMl").textContent = map.ml || "";
    $("#fullmap").classList.remove("hidden");
    baseFor(map);
    sizeCanvas();
    centreOnMe(true);
    cancelAnimationFrame(fmRaf);
    // every frame only while the view moves; standing still, ten times a second is plenty
    let at = 0, was = "";
    const loop = () => { if (!fmOpen) return; const t = performance.now(), k = `${cam.x},${cam.y},${cam.s},${W},${H}`; if (k !== was || t - at > 100) { was = k; at = t; draw(); } fmRaf = requestAnimationFrame(loop); };
    loop();
  }
  function closeFull() { fmOpen = false; $("#fullmap").classList.add("hidden"); cancelAnimationFrame(fmRaf); pointers.clear(); }
  function toggleFull(map, getState) { if (fmOpen) closeFull(); else openFull(map, getState); }

  const toScreen = (x, y) => [(x - cam.x) * cam.s + W / 2, (y - cam.y) * cam.s + H / 2];
  const onScreen = (sx, sy, m = 30) => sx > -m && sy > -m && sx < W + m && sy < H + m;
  function textBox(g, text, x, y, size, weight, col, boxes, force) {
    g.font = `${weight} ${size}px 'Baloo Chettan 2', sans-serif`;
    const w = g.measureText(text).width + 6, h = size + 4;
    const b = [x - w / 2, y - h + 3, w, h];
    if (!force && boxes.some((o) => b[0] < o[0] + o[2] && b[0] + b[2] > o[0] && b[1] < o[1] + o[3] && b[1] + b[3] > o[1])) return false;
    boxes.push(b);
    g.lineWidth = 3.5; g.strokeStyle = "rgba(25,18,8,0.8)"; g.strokeText(text, x, y);
    g.fillStyle = col; g.fillText(text, x, y);
    return true;
  }

  function labelsFn(g, boxes, pass) {
    // place names: towns big, then landmarks, then the rest; skip any that would overlap
    const towns = new Set((fmMap.towns || []).map((t) => t.name));
    const lbl = (fmMap.labels || []).map(([x, y, t]) => ({ x, y, t, p: towns.has(t) ? 0 : (fmMap.landmarks || []).some((l) => l.name === t) ? 1 : 2 })).sort((a, b) => a.p - b.p);
    const zoom = cam.s / fit;
    for (const L of lbl) {
      if (pass === 0 ? L.p !== 0 : L.p === 0) continue;
      if (L.p === 2 && zoom < 2.2) continue;
      if (L.p === 1 && zoom < 1.4 && fmMap.adventure) continue;
      const [px, py] = toScreen(L.x, L.y); if (!onScreen(px, py, 60)) continue;
      textBox(g, L.t, px, py - (L.p === 0 ? 10 : 16), L.p === 0 ? 15 : L.p === 1 ? 12.5 : 11.5, L.p === 0 ? 800 : 700, L.p === 0 ? "#fff6dc" : L.p === 1 ? "#ffe08a" : "#e9f3e0", boxes);
    }
  }
  // Zoomed in past the overview picture's sharpness, the visible part is redrawn as crisp
  // vectors (roads, buildings, trees) a moment after the view settles, and kept while you pan.
  const detail = { cv: document.createElement("canvas"), x: 0, y: 0, s: 0, map: null, at: 0, pend: 0 };
  function wantDetail(b) { return cam.s * dpr > b.k * 1.25; }
  function refreshDetail() {
    const b = baseFor(fmMap);
    if (!wantDetail(b)) { detail.s = 0; return; }
    const now = performance.now();
    const same = detail.map === fmMap.id && Math.abs(detail.s - cam.s) / cam.s < 0.02 && Math.abs(detail.x - cam.x) * cam.s < 2 && Math.abs(detail.y - cam.y) * cam.s < 2;
    if (same) return;
    if (now - detail.pend < 140) return;           // wait until the view has been still a moment
    if (!detail.pend) { detail.pend = now; return; }
    detail.pend = 0;
    const c = detail.cv; c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    const s2 = cam.s * dpr;
    MapDraw.drawView(fmMap, c, cam.x - W / 2 / cam.s, cam.y - H / 2 / cam.s, s2);
    detail.x = cam.x; detail.y = cam.y; detail.s = cam.s; detail.map = fmMap.id;
  }
  let lastCam = "";
  function draw() {
    const c = cv(), g = c.getContext("2d"), st = fmState && fmState();
    const b = baseFor(fmMap);
    const key = `${cam.x.toFixed(1)},${cam.y.toFixed(1)},${cam.s.toFixed(5)}`;
    if (key !== lastCam) { lastCam = key; detail.pend = performance.now(); } else refreshDetail();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = (fmMap.theme && fmMap.theme.outer) || "#2f6a8a"; g.fillRect(0, 0, W, H);
    // the terrain: copy just the visible part of the big image
    const sx0 = (cam.x - W / 2 / cam.s) * b.k, sy0 = (cam.y - H / 2 / cam.s) * b.k, sw = (W / cam.s) * b.k, sh = (H / cam.s) * b.k;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    const cx0 = Math.max(0, sx0), cy0 = Math.max(0, sy0), cx1 = Math.min(b.img.width, sx0 + sw), cy1 = Math.min(b.img.height, sy0 + sh);
    if (fmMap.eastX) {
      // no box round Kerala: the sea runs on to the west and the next state to the east
      const mid = ((fmMap.world.w * 0.98 * b.k - sx0) / sw) * W;
      g.fillStyle = "#3f8eb5"; g.fillRect(0, 0, W, H);
      if (mid < W) { g.fillStyle = "#cfc7ae"; g.fillRect(Math.max(0, mid), 0, W, H); }
    }
    if (cx1 > cx0 && cy1 > cy0) g.drawImage(b.img, cx0, cy0, cx1 - cx0, cy1 - cy0, ((cx0 - sx0) / sw) * W, ((cy0 - sy0) / sh) * H, ((cx1 - cx0) / sw) * W, ((cy1 - cy0) / sh) * H);
    // the sharp layer, moved/scaled to where it belongs while you pan or zoom
    if (detail.s && detail.map === fmMap.id && wantDetail(b)) {
      const k = cam.s / detail.s;
      const dx = (detail.x - W / 2 / detail.s - (cam.x - W / 2 / cam.s)) * cam.s, dy = (detail.y - H / 2 / detail.s - (cam.y - H / 2 / cam.s)) * cam.s;
      g.drawImage(detail.cv, dx, dy, W * k, H * k);
    }
    const boxes = [];
    g.textAlign = "center"; g.lineJoin = "round";
    // me first, so nothing hides my own arrow
    const drawLabels = (pass) => labelsFn(g, boxes, pass);
    let meS = null;
    if (st && st.me) meS = toScreen(st.me.x, st.me.y);
    if (meS) boxes.push([meS[0] - 16, meS[1] - 16, 32, 32]);
    drawLabels(0);
    // live markers
    if (st) {
      for (const [, x, y, k] of st.pickups || []) {
        const [px, py] = toScreen(x, y); if (!onScreen(px, py)) continue;
        g.fillStyle = { coin: "#ffd34a", manga: "#f2a03a", chakka: "#9bb83a", thenga: "#8a5a2a" }[k] || "#fff";
        g.beginPath(); g.arc(px, py, cam.s > fit * 4 ? 3 : 2, 0, Math.PI * 2); g.fill();
      }
      // icons: when zoomed far out only the ones that matter (airports, your job), so the map stays clean
      const far = cam.s / fit < 2;
      const icon = (px, py, t, size) => {
        const bx = [px - size / 2, py - size / 2, size, size];
        if (boxes.some((o) => bx[0] < o[0] + o[2] && bx[0] + bx[2] > o[0] && bx[1] < o[1] + o[3] && bx[1] + bx[3] > o[1]) && t !== "🎯") return;
        boxes.push(bx); g.font = `${size}px serif`; g.fillText(t, px, py + size / 3);
      };
      for (const [x, y, t] of st.icons || []) {
        if (far && !(t === "✈️" || t === "🎯" || t === "🚆")) continue;
        if (t === "🏘️" && cam.s / fit < 4) continue;
        const [px, py] = toScreen(x, y); if (onScreen(px, py)) icon(px, py, t, t === "🎯" ? 20 : 16);
      }
      if (!far || !fmMap.adventure) for (const l of st.landmarks || []) { const [px, py] = toScreen(l.x, l.y); if (onScreen(px, py)) icon(px, py, l.found ? "✅" : "📍", 16); }
    }
    drawLabels(1);
    if (st) {
      for (const o of st.others || []) {
        const [px, py] = toScreen(o.x, o.y); if (!onScreen(px, py)) continue;
        g.fillStyle = o.c; g.strokeStyle = "#fff"; g.lineWidth = 2;
        g.beginPath(); g.arc(px, py, 6, 0, Math.PI * 2); g.fill(); g.stroke();
        if (o.label) textBox(g, o.label, px, py - 9, 11, 700, "#fff", boxes, true);
      }
      if (st.leader) {
        const [px, py] = toScreen(st.leader.x, st.leader.y);
        if (onScreen(px, py)) { g.font = "20px serif"; g.fillText("👑", px, py + 7); textBox(g, st.leader.name, px, py + 24, 12, 700, "#ffe08a", boxes, true); }
      }
      if (meS) {
        const t = performance.now() / 400;
        if (window.advWaypoint) {
          const [wx, wy] = toScreen(window.advWaypoint.x, window.advWaypoint.y);
          g.save(); g.setLineDash([6, 6]); g.strokeStyle = "#00e5ff"; g.lineWidth = 2.5;
          g.beginPath(); g.moveTo(meS[0], meS[1]); g.lineTo(wx, wy); g.stroke(); g.restore();
          g.font = "18px serif"; g.fillText("📍", wx, wy + 5);
        }
        g.strokeStyle = `rgba(255,255,255,${0.45 + Math.sin(t) * 0.3})`; g.lineWidth = 2.5;
        g.beginPath(); g.arc(meS[0], meS[1], 15 + Math.sin(t) * 3, 0, Math.PI * 2); g.stroke();
        g.save(); g.translate(meS[0], meS[1]); g.rotate(st.me.a);
        g.fillStyle = "#fff"; g.strokeStyle = "#b4472e"; g.lineWidth = 2.5;
        g.beginPath(); g.moveTo(13, 0); g.lineTo(-9, -9); g.lineTo(-3, 0); g.lineTo(-9, 9); g.closePath(); g.fill(); g.stroke();
        g.restore();
      }
    }
    // scale bar
    const units = [100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000];
    const u = units.find((v) => v * cam.s > 70) || units[units.length - 1];
    const bw = u * cam.s;
    g.fillStyle = "rgba(0,0,0,0.5)"; g.fillRect(10, H - 24, bw + 62, 16);
    g.fillStyle = "#fff"; g.fillRect(18, H - 17, bw, 3);
    g.font = "700 10px sans-serif"; g.textAlign = "left"; g.fillText(u >= 1000 ? `${u / 1000} km` : `${u} m`, 22 + bw, H - 12);
  }

  // ---- input: buttons, wheel, mouse drag, touch drag and pinch, tap for a waypoint ----
  document.addEventListener("click", (e) => {
    if (e.target.id === "fmClose" || e.target.id === "fullmap") closeFull();
    if (!fmOpen) return;
    if (e.target.id === "fmIn") zoomAt(1.6, W / 2, H / 2);
    if (e.target.id === "fmOut") zoomAt(1 / 1.6, W / 2, H / 2);
    if (e.target.id === "fmReset") fitAll();
    if (e.target.id === "fmMe") centreOnMe(cam.s < fit * 1.5);
  });
  document.addEventListener("wheel", (e) => {
    if (!fmOpen || !e.target.closest("#fmWrap")) return;
    e.preventDefault();
    const r = cv().getBoundingClientRect();
    zoomAt(e.deltaY < 0 ? 1.25 : 0.8, e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });
  const pointers = new Map();
  let gesture = null, lastTap = 0;
  const wrapEl = () => $("#fmWrap");
  document.addEventListener("pointerdown", (e) => {
    if (!fmOpen || !e.target.closest("#fmWrap")) return;
    e.preventDefault();
    wrapEl().setPointerCapture && wrapEl().setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const r = cv().getBoundingClientRect();
    if (pointers.size === 1) gesture = { kind: "pan", sx: e.clientX, sy: e.clientY, cx: cam.x, cy: cam.y, moved: false, t: performance.now(), r };
    else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      gesture = { kind: "pinch", d: Math.hypot(a.x - b.x, a.y - b.y), s: cam.s, mx: (a.x + b.x) / 2 - r.left, my: (a.y + b.y) / 2 - r.top, cx: cam.x, cy: cam.y, moved: true, r };
    }
  }, { passive: false });
  addEventListener("pointermove", (e) => {
    if (!fmOpen || !pointers.has(e.pointerId) || !gesture) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (gesture.kind === "pan" && pointers.size === 1) {
      const dx = e.clientX - gesture.sx, dy = e.clientY - gesture.sy;
      if (Math.hypot(dx, dy) > 6) gesture.moved = true;
      cam.x = gesture.cx - dx / cam.s; cam.y = gesture.cy - dy / cam.s; clampCam();
    } else if (gesture.kind === "pinch" && pointers.size >= 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), r = gesture.r;
      const mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top;
      // the world point that was under the fingers stays under the fingers
      const wx = gesture.cx + (gesture.mx - W / 2) / gesture.s, wy = gesture.cy + (gesture.my - H / 2) / gesture.s;
      cam.s = gesture.s * (d / Math.max(10, gesture.d)); clampCam();
      cam.x = wx - (mx - W / 2) / cam.s; cam.y = wy - (my - H / 2) / cam.s; clampCam();
    }
  });
  const endPointer = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (gesture && gesture.kind === "pan" && !gesture.moved && pointers.size === 0 && fmOpen) {
      const now = performance.now(), r = gesture.r;
      const sx = e.clientX - r.left, sy = e.clientY - r.top;
      if (now - lastTap < 320) { zoomAt(2, sx, sy); lastTap = 0; }             // double tap: zoom in there
      else {
        lastTap = now;
        if (fmMap && fmMap.adventure) {
          const wx = Math.round(cam.x + (sx - W / 2) / cam.s), wy = Math.round(cam.y + (sy - H / 2) / cam.s);
          if (e.button === 2 || (window.advWaypoint && Math.hypot(window.advWaypoint.x - wx, window.advWaypoint.y - wy) < 24 / cam.s * 10)) window.advWaypoint = null;
          else window.advWaypoint = { x: wx, y: wy };
        }
      }
    }
    if (pointers.size === 1) { const [p] = [...pointers.values()]; gesture = { kind: "pan", sx: p.x, sy: p.y, cx: cam.x, cy: cam.y, moved: true, r: cv().getBoundingClientRect() }; }
    else if (!pointers.size) gesture = null;
  };
  addEventListener("pointerup", endPointer);
  addEventListener("pointercancel", endPointer);
  addEventListener("resize", () => { if (fmOpen) { const keep = { ...cam }, f0 = fit; sizeCanvas(); cam.x = keep.x; cam.y = keep.y; cam.s = keep.s * (fit / f0); clampCam(); } });

  window.MapUI = {
    renderCards,
    selected: () => selected,
    onSelect(fn) { onChange = fn; },
    refresh: renderCards,
    openFull, closeFull, toggleFull,
    // a controller: dx, dy in screen pixels, z = how fast to zoom in (+) or out (-)
    pad(dx, dy, z) { if (!fmOpen) return; if (z) zoomAt(Math.exp(z), W / 2, H / 2); cam.x += dx / cam.s; cam.y += dy / cam.s; clampCam(); },
    isFullOpen: () => fmOpen,
  };
})();
