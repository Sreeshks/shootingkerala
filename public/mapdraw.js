/* Top-down drawing of any map. Used by: Lite (2D) client, the 3D ground texture,
   the minimap and the full map view. */
(function () {
  "use strict";
  let seed = 7;
  const srand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const FONT = "'Baloo Chettan 2', sans-serif";

  function rr(g, x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }

  function zonePath(g, z, grow = 0) {
    g.beginPath();
    if (z.shape === "poly") { z.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); return; }
    if (z.shape === "ellipse") g.ellipse(z.cx, z.cy, z.rx + grow, z.ry + grow, 0, 0, Math.PI * 2);
    else g.rect(z.x - grow, z.y - grow, z.w + grow * 2, z.h + grow * 2);
  }

  // grass, roads, zones, floors (everything you walk ON)
  function drawGround(map, g, opts = {}) {
    const W = map.world.w, H = map.world.h;
    seed = 7;
    g.fillStyle = map.theme.grass; g.fillRect(0, 0, W, H);
    const blobs = opts.noBlobs ? 0 : opts.light ? 900 : 2400;
    for (let i = 0; i < blobs; i++) {
      g.fillStyle = srand() < 0.5 ? "rgba(40,90,30,0.16)" : "rgba(170,210,100,0.13)";
      g.beginPath(); g.arc(srand() * W, srand() * H, 3 + srand() * 16, 0, Math.PI * 2); g.fill();
    }
    for (const r of map.roads) {
      g.fillStyle = "#b9814f"; g.fillRect(r.x, r.y, r.w, r.h);
      g.fillStyle = "rgba(90,50,20,0.22)";
      if (r.w > r.h) { g.fillRect(r.x, r.y + r.h * 0.25, r.w, 5); g.fillRect(r.x, r.y + r.h * 0.7, r.w, 5); }
      else { g.fillRect(r.x + r.w * 0.25, r.y, 5, r.h); g.fillRect(r.x + r.w * 0.7, r.y, 5, r.h); }
      for (let i = 0; i < (r.w * r.h) / 900; i++) { g.fillStyle = "rgba(255,230,190,0.16)"; g.fillRect(r.x + srand() * r.w, r.y + srand() * r.h, 3, 3); }
    }
    // rivers: sand on both banks, then the water
    const flow = (add, col, px) => { g.strokeStyle = col; g.lineCap = "round"; g.lineJoin = "round"; for (const r of map.rivers || []) for (let i = 0; i < r.P.length - 1; i++) { const a = r.P[i], b = r.P[i + 1]; g.lineWidth = Math.max((a.hw + b.hw) + add, 4 * px); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); } };
    for (const z of map.zones) {
      if (z.shape === "river" || z.shape === "deck") continue;
      if (z.type === "paddy") {
        g.fillStyle = "#6f9c5a"; zonePath(g, z); g.fill();
        g.fillStyle = "rgba(90,140,170,0.35)"; zonePath(g, z); g.fill();
        if (opts.flat) {
          g.strokeStyle = "#2f6a2c"; g.lineWidth = 3;
          for (let y = z.y + 14; y < z.y + z.h; y += 16) for (let x = z.x + 8; x < z.x + z.w; x += 14) { g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3, y - 7); g.moveTo(x, y); g.lineTo(x + 3, y - 7); g.stroke(); }
        }
        g.fillStyle = "#9b7445";
        for (let x = z.x; x <= z.x + z.w + 1; x += z.w / 3) g.fillRect(x - 6, z.y, 12, z.h);
        g.fillRect(z.x, z.y + z.h / 2 - 6, z.w, 12);
      } else if (z.type === "tea") {
        g.fillStyle = "#3d7a36"; zonePath(g, z); g.fill();
        g.fillStyle = "rgba(120,80,40,0.35)";
        for (let y = z.y + 10; y < z.y + z.h; y += 24) g.fillRect(z.x, y, z.w, 6);
      } else if (z.type === "water" && z.shape === "poly") {
        g.fillStyle = "#3d8fb5"; zonePath(g, z); g.fill();
        g.strokeStyle = "rgba(255,255,255,0.55)"; g.lineWidth = 10; zonePath(g, z); g.stroke();
      } else if (z.type === "water") {
        g.fillStyle = "#a0582f"; zonePath(g, z, 16); g.fill();
        const grad = z.shape === "ellipse" ? g.createRadialGradient(z.cx, z.cy, 20, z.cx, z.cy, z.rx) : g.createLinearGradient(0, z.y, 0, z.y + z.h);
        if (z.shape === "ellipse") { grad.addColorStop(0, "#2c6f8f"); grad.addColorStop(1, "#4b9cbf"); }
        else { grad.addColorStop(0, "#4b9cbf"); grad.addColorStop(0.5, "#2c6f8f"); grad.addColorStop(1, "#4b9cbf"); }
        g.fillStyle = grad; zonePath(g, z); g.fill();
        if (opts.flat) {
          g.save(); zonePath(g, z); g.clip();
          g.strokeStyle = "rgba(255,255,255,0.25)"; g.lineWidth = 2;
          const cx = z.shape === "ellipse" ? z.cx : z.x + z.w / 2, cy = z.shape === "ellipse" ? z.cy : z.y + z.h / 2;
          const sw = z.shape === "ellipse" ? z.rx : z.w / 2, sh = z.shape === "ellipse" ? z.ry : z.h / 2;
          for (let i = 0; i < (sw * sh) / 3000; i++) { g.beginPath(); g.ellipse(cx + (srand() * 2 - 1) * sw, cy + (srand() * 2 - 1) * sh, 18 + srand() * 20, 5, 0, 0, Math.PI * 2); g.stroke(); }
          g.restore();
        }
      }
    }
    // Kerala's own outline: the land past the eastern border is another state, drawn pale
    const px = 1 / Math.max(0.0001, Math.abs(g.getTransform().a));      // one screen pixel in world units
    if (map.eastX && !opts.treeShadows) {
      const H = map.world.h, W = map.world.w + 4000;
      g.fillStyle = "#cfc7ae"; g.beginPath(); g.moveTo(W, -400);
      for (let y = -400; y <= H + 400; y += 400) g.lineTo(map.eastX(y), y);
      g.lineTo(W, H + 400); g.closePath(); g.fill();
      g.strokeStyle = "#7a5a3a"; g.lineWidth = Math.max(16, 2.2 * px); g.setLineDash([Math.max(90, 9 * px), Math.max(60, 5 * px)]);
      g.beginPath(); for (let y = -400; y <= H + 400; y += 400) g.lineTo(map.eastX(y), y); g.stroke(); g.setLineDash([]);
    }
    const trace = (d) => { g.beginPath(); d.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); };
    g.lineJoin = "round"; g.lineCap = "round";
    if (map.rivers) { if (opts.treeShadows) { flow(120, "#c7ab7c", 0); flow(-10, "#4e7f80", 0); } else { flow(50, "#c7ab7c", px); flow(0, "#3d8fb5", px); } }
    if (map.railway && map.railway.length > 1) {
      trace(map.railway); g.strokeStyle = "#5c4a38"; g.lineWidth = Math.max(22, 2.6 * px); g.stroke();
      g.setLineDash([Math.max(12, 4 * px), Math.max(16, 5 * px)]); g.strokeStyle = "#f0f0ea"; g.lineWidth = Math.max(10, 1.2 * px); g.stroke(); g.setLineDash([]);
    }
    if (map.metro) { trace(map.metro.pts); g.strokeStyle = "#0f9c92"; g.lineWidth = Math.max(60, 4.2 * px); g.stroke(); }
    // far out, highways show as bright lines you can follow; close up they're tarmac
    const far = px > 14;
    for (const pth of [...(map.paths || [])].reverse()) {
      const hw = map.highways && map.paths.indexOf(pth) < map.highways;
      trace(pth.pts);
      if (far && opts.treeShadows) { g.strokeStyle = "#85765a"; g.lineWidth = pth.w + 44; g.stroke(); }      // under the 3D road: only its dusty shoulders
      else if (far) {
        g.strokeStyle = hw ? "#8a5a12" : "#6f6f68"; g.lineWidth = Math.max(pth.w, (hw ? 5.4 : 3) * px); g.stroke();
        g.strokeStyle = hw ? "#ffd257" : "#ffffff"; g.lineWidth = Math.max(pth.w * 0.7, (hw ? 3.6 : 1.8) * px); g.stroke();
      } else {
        g.strokeStyle = "#4f5052"; g.lineWidth = Math.max(pth.w, 3 * px); g.stroke();
        g.setLineDash([30, 40]); g.strokeStyle = "rgba(255,255,255,0.7)"; g.lineWidth = 4; g.stroke(); g.setLineDash([]);
      }
    }
    for (const f of map.floors) {
      if (f.kind === "sandpoly") { g.fillStyle = "#e3cf9a"; g.beginPath(); f.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); }
      if (f.kind === "sand") { g.fillStyle = "#e3cf9a"; g.fillRect(f.x, f.y, f.w, f.h); g.fillStyle = "rgba(180,150,90,0.25)"; for (let i = 0; i < (f.w * f.h) / 1500; i++) g.fillRect(f.x + srand() * f.w, f.y + srand() * f.h, 3, 3); }
      if (f.kind === "maidan") { g.fillStyle = "#6fae4e"; g.beginPath(); g.arc(f.cx, f.cy, f.r, 0, Math.PI * 2); g.fill(); }
      if (f.kind === "apron") { g.fillStyle = "#8d8f90"; g.fillRect(f.x, f.y, f.w, f.h); }
      if (f.kind === "runway") {
        g.fillStyle = "#3c3f44"; g.fillRect(f.x, f.y, f.w, f.h);
        g.strokeStyle = "#f4f4f0"; g.lineWidth = 6;
        g.strokeRect(f.x + 10, f.y + 16, f.w - 20, f.h - 32);
        g.setLineDash([45, 35]); g.beginPath(); g.moveTo(f.x + f.w / 2, f.y + 80); g.lineTo(f.x + f.w / 2, f.y + f.h - 80); g.stroke(); g.setLineDash([]);
        for (let sx = f.x + 26; sx < f.x + f.w - 22; sx += 24) { g.fillStyle = "#f4f4f0"; g.fillRect(sx, f.y + 28, 12, 40); g.fillRect(sx, f.y + f.h - 68, 12, 40); }
      }
      if (f.kind === "helipad") {
        g.fillStyle = "#484c52"; g.beginPath(); g.arc(f.cx, f.cy, f.r, 0, Math.PI * 2); g.fill();
        g.strokeStyle = "#f2c230"; g.lineWidth = 7; g.beginPath(); g.arc(f.cx, f.cy, f.r - 12, 0, Math.PI * 2); g.stroke();
        g.fillStyle = "#f2c230";
        g.fillRect(f.cx - 26, f.cy - 34, 12, 68); g.fillRect(f.cx + 14, f.cy - 34, 12, 68); g.fillRect(f.cx - 14, f.cy - 6, 28, 12);
      }
    }
    for (const r of map.rings || []) {
      g.strokeStyle = "#5a5b5d"; g.lineWidth = r.w; g.beginPath(); g.arc(r.cx, r.cy, r.r, 0, Math.PI * 2); g.stroke();
      g.setLineDash([24, 30]); g.strokeStyle = "rgba(255,255,255,0.7)"; g.lineWidth = 4; g.beginPath(); g.arc(r.cx, r.cy, r.r, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
    }
    if (map.track) drawTrack(map.track, g);
    for (const f of map.floors) {
      if (f.kind === "redoxide") {
        g.fillStyle = "#9c3a2b"; g.fillRect(f.x, f.y, f.w, f.h);
        g.strokeStyle = "rgba(0,0,0,0.12)"; g.lineWidth = 1;
        for (let x = f.x; x < f.x + f.w; x += 30) { g.beginPath(); g.moveTo(x, f.y); g.lineTo(x, f.y + f.h); g.stroke(); }
        for (let y = f.y; y < f.y + f.h; y += 30) { g.beginPath(); g.moveTo(f.x, y); g.lineTo(f.x + f.w, y); g.stroke(); }
      } else if (f.kind === "courtyard") { g.fillStyle = "#6e8f5a"; g.fillRect(f.x, f.y, f.w, f.h); }
      else if (f.kind === "wood") {
        g.fillStyle = "#8a6038"; g.fillRect(f.x, f.y, f.w, f.h);
        g.strokeStyle = "rgba(50,30,10,0.45)"; g.lineWidth = 2;
        const horiz = f.w > f.h;
        for (let i = 0; i < (horiz ? f.h : f.w); i += 14) { g.beginPath(); if (horiz) { g.moveTo(f.x, f.y + i); g.lineTo(f.x + f.w, f.y + i); } else { g.moveTo(f.x + i, f.y); g.lineTo(f.x + i, f.y + f.h); } g.stroke(); }
      }
    }
    if (opts.treeShadows) {
      for (const t of map.trees) {
        const r = t.kind === "mango" ? 110 : t.kind === "euca" ? 45 : 60;
        const gr = g.createRadialGradient(t.x + 20, t.y + 20, 5, t.x + 20, t.y + 20, r);
        gr.addColorStop(0, "rgba(0,0,0,0.26)"); gr.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = gr; g.beginPath(); g.arc(t.x + 20, t.y + 20, r, 0, Math.PI * 2); g.fill();
      }
    }
  }

  function drawTrack(t, g) {
    const d = t.dense;
    const path = () => { g.beginPath(); g.moveTo(d[0][0], d[0][1]); for (let i = 1; i < d.length; i++) g.lineTo(d[i][0], d[i][1]); g.closePath(); };
    g.lineJoin = "round"; g.lineCap = "round";
    // red/white kerbs
    path(); g.strokeStyle = "#f4f1e6"; g.lineWidth = t.width + 22; g.stroke();
    g.setLineDash([26, 26]); path(); g.strokeStyle = "#c8372d"; g.lineWidth = t.width + 22; g.stroke(); g.setLineDash([]);
    // tarmac
    path(); g.strokeStyle = "#4f5052"; g.lineWidth = t.width; g.stroke();
    seed = 77;
    for (let i = 0; i < d.length * 6; i++) { const p = d[(srand() * d.length) | 0]; g.fillStyle = srand() < 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.08)"; g.fillRect(p[0] + (srand() - 0.5) * t.width, p[1] + (srand() - 0.5) * t.width, 4, 4); }
    // centre dashes
    g.setLineDash([30, 40]); path(); g.strokeStyle = "rgba(255,255,255,0.75)"; g.lineWidth = 5; g.stroke(); g.setLineDash([]);
    // chequered start line
    const a = d[0], b = d[1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
    const nx = -dy / l, ny = dx / l, sq = 15;
    g.save(); g.translate(a[0], a[1]); g.rotate(Math.atan2(ny, nx));
    for (let i = -t.width / 2; i < t.width / 2; i += sq) for (let j = 0; j < 2; j++) { g.fillStyle = ((i / sq + j) | 0) % 2 ? "#111" : "#fff"; g.fillRect(i, -sq + j * sq, sq, sq); }
    g.restore();
  }

  // walls, shops, boats, hedges… and tree trunks
  function drawSolids(map, g) {
    seed = 13;
    for (const b of map.rects) {
      switch (b.kind) {
        case "kwall": g.fillStyle = "#a9472c"; g.fillRect(b.x, b.y, b.w, b.h); break;
        case "fwall": g.fillStyle = b.st === "laterite" ? "#9a4a2e" : "#7d7a72"; g.fillRect(b.x, b.y, b.w, b.h); break;
        case "tsr": g.fillStyle = "rgba(0,0,0,0.2)"; g.fillRect(b.x + 6, b.y + 6, b.w, b.h); g.fillStyle = "#c9a27a"; g.fillRect(b.x, b.y, b.w, b.h); break;
        case "bldg": case "home":
          g.fillStyle = "rgba(0,0,0,0.22)"; g.fillRect(b.x + 6, b.y + 6, b.w, b.h);
          g.fillStyle = b.roof === "flat" ? "#d6d1c4" : "#b4472e"; g.fillRect(b.x, b.y, b.w, b.h);
          if (b.roof !== "flat") { g.fillStyle = "rgba(255,255,255,0.15)"; g.fillRect(b.x, b.y, b.w / 2, b.h); }
          break;
        case "house": g.fillStyle = "#5b3420"; g.fillRect(b.x, b.y, b.w, b.h); g.fillStyle = "#efe6d2"; g.fillRect(b.x + 4, b.y + 4, b.w - 8, b.h - 8); break;
        case "laterite": {
          g.fillStyle = "#a9472c"; g.fillRect(b.x, b.y, b.w, b.h);
          g.strokeStyle = "rgba(60,20,10,0.45)"; g.lineWidth = 1.5;
          const horiz = b.w > b.h;
          for (let i = 0; i < (horiz ? b.w : b.h); i += 26) { g.beginPath(); if (horiz) { g.moveTo(b.x + i, b.y); g.lineTo(b.x + i, b.y + b.h); } else { g.moveTo(b.x, b.y + i); g.lineTo(b.x + b.w, b.y + i); } g.stroke(); }
          break;
        }
        case "stone": g.fillStyle = "#8b8f8a"; g.fillRect(b.x, b.y, b.w, b.h); g.fillStyle = "rgba(255,255,255,0.15)"; g.fillRect(b.x, b.y, b.w, 4); break;
        case "hedge": g.fillStyle = "#24592a"; rr(g, b.x, b.y, b.w, b.h, 12); g.fill(); g.fillStyle = "rgba(140,200,90,0.35)"; for (let x = b.x + 8; x < b.x + b.w - 4; x += 16) { g.beginPath(); g.arc(x, b.y + b.h / 2, 6, 0, Math.PI * 2); g.fill(); } break;
        case "crate": g.fillStyle = "#9a6b3c"; g.fillRect(b.x, b.y, b.w, b.h); g.strokeStyle = "#5e3d1e"; g.lineWidth = 3; g.strokeRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4); break;
        case "rail": g.fillStyle = "#5e3d1e"; g.fillRect(b.x, b.y, b.w, b.h); break;
        case "cwall": g.fillStyle = "#b5653f"; g.fillRect(b.x, b.y, b.w, b.h); break;
        case "rock": g.fillStyle = "#7b746b"; rr(g, b.x, b.y, b.w, b.h, 18); g.fill(); g.fillStyle = "rgba(255,255,255,0.12)"; rr(g, b.x + 6, b.y + 6, b.w * 0.5, b.h * 0.4, 10); g.fill(); break;
        case "lighthouse": g.fillStyle = "#c8372d"; g.beginPath(); g.arc(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, 0, Math.PI * 2); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(b.x + b.w / 2, b.y + b.h / 2, b.w / 4, 0, Math.PI * 2); g.fill(); break;
        case "temple": case "gopuram":
          g.fillStyle = "#7a2f1f"; g.fillRect(b.x - 6, b.y - 6, b.w + 12, b.h + 12);
          g.fillStyle = b.kind === "gopuram" ? "#d9c7a0" : "#c0502f"; g.fillRect(b.x, b.y, b.w, b.h);
          g.strokeStyle = "rgba(80,20,10,0.4)"; g.lineWidth = 2; for (let y = b.y; y < b.y + b.h; y += 10) { g.beginPath(); g.moveTo(b.x, y); g.lineTo(b.x + b.w, y); g.stroke(); }
          break;
        case "bench": g.fillStyle = "#6b4426"; g.fillRect(b.x, b.y, b.w, b.h); g.fillStyle = "#8a5a33"; g.fillRect(b.x, b.y + 3, b.w, 5); break;
        case "boat": {
          g.fillStyle = "#5a3a1c"; rr(g, b.x, b.y, b.w, b.h, b.h / 2); g.fill();
          g.fillStyle = "#c9a86a"; rr(g, b.x + b.h * 0.45, b.y + 8, b.w - b.h * 0.9, b.h - 16, 14); g.fill();
          g.strokeStyle = "rgba(90,60,20,0.5)"; g.lineWidth = 2;
          for (let x = b.x + b.h * 0.45 + 12; x < b.x + b.w - b.h * 0.45; x += 14) { g.beginPath(); g.moveTo(x, b.y + 10); g.lineTo(x, b.y + b.h - 10); g.stroke(); }
          break;
        }
        case "auto":
          g.fillStyle = "rgba(0,0,0,0.25)"; rr(g, b.x + 4, b.y + 6, b.w, b.h, 14); g.fill();
          g.fillStyle = b.color || "#f4c430"; rr(g, b.x, b.y, b.w, b.h, 14); g.fill();
          g.fillStyle = "#1c1c1c"; rr(g, b.x + 22, b.y + 3, b.w - 26, b.h - 6, 8); g.fill();
          break;
        case "shop":
          g.fillStyle = "#7a2f1f"; g.fillRect(b.x - 8, b.y - 8, b.w + 16, b.h + 16);
          g.fillStyle = "#c0502f"; g.fillRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8);
          g.strokeStyle = "rgba(80,20,10,0.5)"; g.lineWidth = 2;
          for (let y = b.y; y < b.y + b.h; y += 12) { g.beginPath(); g.moveTo(b.x - 4, y); g.lineTo(b.x + b.w + 4, y); g.stroke(); }
          if (b.sign) {
            g.fillStyle = "#fbf3df"; rr(g, b.x + 20, b.y + b.h / 2 - 32, b.w - 40, 62, 8); g.fill();
            g.fillStyle = "#2b1d12"; g.textAlign = "center";
            g.font = `700 24px ${FONT}`; g.fillText(b.sign[0], b.x + b.w / 2, b.y + b.h / 2 - 2);
            g.font = `600 14px ${FONT}`; g.fillText(b.sign[1], b.x + b.w / 2, b.y + b.h / 2 + 18);
          }
          break;
        default: g.fillStyle = "#7a4a2a"; g.fillRect(b.x, b.y, b.w, b.h);
      }
    }
    for (const p of map.props || []) {
      if (p.kind === "pillar") { g.fillStyle = "#5b3420"; g.beginPath(); g.arc(p.x, p.y, 7, 0, Math.PI * 2); g.fill(); }
      if (p.kind === "thulasi") { g.fillStyle = "#c8a24a"; g.fillRect(p.x - 13, p.y - 13, 26, 26); g.fillStyle = "#3f9443"; g.beginPath(); g.arc(p.x, p.y, 8, 0, Math.PI * 2); g.fill(); }
      if (p.kind === "kuda") { g.fillStyle = ["#e63946", "#f4c430", "#2a9d8f", "#8338ec", "#ff006e"][p.c % 5]; g.beginPath(); g.arc(p.x, p.y, 16, 0, Math.PI * 2); g.fill(); }
      if (p.kind === "aana") { g.fillStyle = "#5d5a57"; rr(g, p.x - 30, p.y - 16, 60, 32, 14); g.fill(); g.fillStyle = "#e0b23a"; g.fillRect(p.x + 22, p.y - 10, 10, 20); }
      if (p.kind === "flag") { g.fillStyle = "#333"; g.beginPath(); g.arc(p.x, p.y, 5, 0, Math.PI * 2); g.fill(); }
      if (p.kind === "falls") { g.fillStyle = "rgba(240,250,255,0.9)"; g.fillRect(p.x - p.w / 2, p.y - 10, p.w, 30); }
      if (p.kind === "cheenavala") { g.strokeStyle = "#5e3d1e"; g.lineWidth = 4; g.beginPath(); g.moveTo(p.x + 60, p.y); g.lineTo(p.x - 40, p.y - 40); g.moveTo(p.x + 60, p.y); g.lineTo(p.x - 40, p.y + 40); g.stroke(); g.strokeStyle = "rgba(255,255,255,0.6)"; g.lineWidth = 1; g.strokeRect(p.x - 60, p.y - 40, 40, 80); }
      if (p.kind === "steps") { g.fillStyle = "#b65b34"; for (let i = 0; i < 4; i++) g.fillRect(p.x - p.w / 2 + i * 6, p.y - 14 + i * 10, p.w - i * 12, 9); }
    }
    for (const t of map.trees) {
      g.fillStyle = "rgba(0,0,0,0.25)"; g.beginPath(); g.arc(t.x + 5, t.y + 6, t.r, 0, Math.PI * 2); g.fill();
      g.fillStyle = t.kind === "mango" || t.kind === "jack" ? "#5a3b22" : t.kind === "euca" ? "#cfc6b4" : t.kind === "palm" ? "#3a3027" : "#7a5a3a";
      g.beginPath(); g.arc(t.x, t.y, t.r, 0, Math.PI * 2); g.fill();
    }
  }

  // canopy sprites for the 2D views
  function makeSprite(size, draw) { const c = document.createElement("canvas"); c.width = c.height = size; draw(c.getContext("2d"), size / 2); return c; }
  let sprites = null;
  function canopySprites() {
    if (sprites) return sprites;
    seed = 31;
    sprites = {
      coconut: makeSprite(160, (g, c) => {
        for (let i = 0; i < 9; i++) {
          g.save(); g.translate(c, c); g.rotate((i / 9) * Math.PI * 2);
          g.fillStyle = i % 2 ? "#2f7a34" : "#3f9443";
          g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(36, -16, 74, 0); g.quadraticCurveTo(36, 14, 0, 0); g.fill();
          g.strokeStyle = "rgba(20,60,20,0.6)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(4, 0); g.lineTo(70, 0); g.stroke();
          g.restore();
        }
        g.fillStyle = "#6b4a1f";
        [[-6, -4], [5, -5], [0, 6], [-7, 6], [7, 5]].forEach(([dx, dy]) => { g.beginPath(); g.arc(c + dx, c + dy, 6, 0, Math.PI * 2); g.fill(); });
      }),
      mango: makeSprite(250, (g, c) => {
        for (let i = 0; i < 22; i++) { const a = srand() * Math.PI * 2, d = srand() * 70; g.fillStyle = i % 3 ? "#2c6b2f" : "#3d8240"; g.beginPath(); g.arc(c + Math.cos(a) * d, c + Math.sin(a) * d, 36 + srand() * 18, 0, Math.PI * 2); g.fill(); }
        for (let i = 0; i < 9; i++) { const a = srand() * Math.PI * 2, d = srand() * 80; g.fillStyle = "#f2b632"; g.beginPath(); g.ellipse(c + Math.cos(a) * d, c + Math.sin(a) * d, 6, 8, a, 0, Math.PI * 2); g.fill(); }
      }),
      jack: makeSprite(230, (g, c) => {
        for (let i = 0; i < 20; i++) { const a = srand() * Math.PI * 2, d = srand() * 64; g.fillStyle = i % 3 ? "#235a27" : "#2f6f33"; g.beginPath(); g.arc(c + Math.cos(a) * d, c + Math.sin(a) * d, 34 + srand() * 16, 0, Math.PI * 2); g.fill(); }
        for (let i = 0; i < 6; i++) { const a = srand() * Math.PI * 2, d = srand() * 50; g.fillStyle = "#9bb83a"; g.beginPath(); g.ellipse(c + Math.cos(a) * d, c + Math.sin(a) * d, 9, 13, a, 0, Math.PI * 2); g.fill(); }
      }),
      palm: makeSprite(100, (g, c) => {
        for (let i = 0; i < 14; i++) { g.save(); g.translate(c, c); g.rotate((i / 14) * Math.PI * 2); g.fillStyle = i % 2 ? "#2c5f2a" : "#3a7436"; g.beginPath(); g.moveTo(0, 0); g.lineTo(44, -9); g.lineTo(44, 9); g.closePath(); g.fill(); g.restore(); }
      }),
      euca: makeSprite(110, (g, c) => {
        for (let i = 0; i < 12; i++) { const a = srand() * Math.PI * 2, d = srand() * 26; g.fillStyle = i % 2 ? "#5f8f6a" : "#7aa784"; g.beginPath(); g.arc(c + Math.cos(a) * d, c + Math.sin(a) * d, 16 + srand() * 10, 0, Math.PI * 2); g.fill(); }
      }),
    };
    return sprites;
  }

  // the full map: ground + solids + small tree tops + place names
  function drawOverview(map, canvas, opts = {}) {
    const g = canvas.getContext("2d");
    const sx = canvas.width / map.world.w, sy = canvas.height / map.world.h;
    g.save(); g.scale(sx, sy);
    drawGround(map, g, { light: true });
    drawSolids(map, g);
    const sp = canopySprites();
    g.globalAlpha = 0.85;
    for (const t of map.trees) { const s = sp[t.kind]; if (s) { const size = t.canopy * 1.3; g.drawImage(s, t.x - size / 2, t.y - size / 2, size, size); } }
    g.globalAlpha = 1;
    g.restore();
    if (opts.labels) {
      g.textAlign = "center"; g.lineJoin = "round";
      g.font = `700 ${Math.max(12, Math.round(canvas.width / 70))}px ${FONT}`;
      for (const [x, y, text] of map.labels) {
        g.lineWidth = 4; g.strokeStyle = "rgba(30,20,10,0.75)"; g.strokeText(text, x * sx, y * sy);
        g.fillStyle = "#fff6dc"; g.fillText(text, x * sx, y * sy);
      }
    }
  }

  // a sharp, vector drawing of just the part of the map in view (zoomed-in full map, minimap):
  // the canvas shows world x0..x0+w/scale, y0..y0+h/scale
  function drawView(map, canvas, x0, y0, scale) {
    const g = canvas.getContext("2d"), w = canvas.width, h = canvas.height;
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = map.coastX ? "#2f6f8f" : map.theme.outer; g.fillRect(0, 0, w, h);
    g.setTransform(scale, 0, 0, scale, -x0 * scale, -y0 * scale);
    g.beginPath(); g.rect(x0, y0, w / scale, h / scale); g.clip();
    drawGround(map, g, { light: true, noBlobs: true });
    drawSolids(map, g);
    const sp = canopySprites(), x1 = x0 + w / scale, y1 = y0 + h / scale;
    for (const t of map.trees) { if (t.x < x0 - 80 || t.x > x1 + 80 || t.y < y0 - 80 || t.y > y1 + 80) continue; const sprite = sp[t.kind]; if (sprite) { const size = t.canopy * 1.3; g.drawImage(sprite, t.x - size / 2, t.y - size / 2, size, size); } }
    if (map.groves && sp.coconut) for (const [x, y] of map.groves) { if (x < x0 - 60 || x > x1 + 60 || y < y0 - 60 || y > y1 + 60) continue; g.drawImage(sp.coconut, x - 45, y - 45, 90, 90); }
    g.restore();
  }

  window.MapDraw = { drawGround, drawSolids, canopySprites, drawOverview, drawView };
})();
