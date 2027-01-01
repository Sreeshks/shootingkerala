/* Finding your way at a station: a board on the screen (which platform goes where and when, what to
   do next), arrows on the ground that lead you there, a mark at the door, and the line of stations
   while you ride. Works for the Kerala Express; on the metro the board only. */
import * as THREE from "three";

export const short = (s) => s.ml.replace(/ (സെൻട്രൽ|ജംഗ്ഷൻ)$/, "");
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

export function createRailGuide({ SK, scene, esc, k, hud, isTouch, pad }) {
  const press = (btn) => (isTouch && !pad.on ? `<b>${btn}</b> തൊടൂ` : `${k("E")} അമർത്തൂ`);
  const el = document.createElement("div"); el.id = "railHud"; el.className = "hidden"; el.setAttribute("aria-live", "off"); hud.appendChild(el);
  // ---- arrows on the floor and the mark at the door ----
  const g = new THREE.Group(); g.visible = false; scene.add(g);
  const shape = new THREE.Shape(); shape.moveTo(13, 0); shape.lineTo(-3, 12); shape.lineTo(-11, 12); shape.lineTo(4, 0); shape.lineTo(-11, -12); shape.lineTo(-3, -12); shape.closePath();
  const geo = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), yellow = new THREE.MeshBasicMaterial({ color: "#ffd21f", side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4 }), green = yellow.clone(); green.color.set("#2ee06f");
  const arrows = Array.from({ length: 12 }, () => { const m = new THREE.Mesh(geo, yellow); g.add(m); return m; });
  const ring = new THREE.Mesh(new THREE.RingGeometry(17, 23, 32).rotateX(-Math.PI / 2), yellow), pin = new THREE.Mesh(new THREE.ConeGeometry(9, 20, 4).rotateX(Math.PI), yellow); g.add(ring, pin);
  let door = null, doorAt = "", html = "", at = 0, path = null, pathKey = "", ok = false;

  // where the doors of a stopped train are, along the platform (v), in the order of the coaches
  const L = () => SK.railLine(map); let map = null; const doorsOf = new Map();
  function doors(s, dir) { const key = s + "," + dir; if (doorsOf.has(key)) return doorsOf.get(key); const S = map.stations[s], out = []; for (let c = 1; c <= 4; c++) for (const x of [-134, 134]) { const off = 770 - 300 - 310 * (c - 0.5), p = SK.railAt(map, L().stations[s + 1].s + (off + x) * dir, dir), v = p.y - S.y; if (Math.abs(v) < 620 && !(v > -490 && v < -110)) out.push(v); } doorsOf.set(key, out); return out; }
  const BR = [[230, -96, 0], [230, -140, 1], [230, -447, 1], [-230, -447, 1], [-230, -140, 1], [-230, -96, 0]];
  // the way from the road to where you have to be: [u, v, on the bridge]
  function way(goal, dir, v) {
    if (goal === "ticket") return [[640, 0, 0], [480, 0, 0], [455, 98, 0]]; if (goal === "out") return [[300, 50, 0], [420, 45, 0], [640, 20, 0]];
    if (goal === "tte") return [...[...BR].reverse(), [285, -40, 0], [300, 48, 0]];
    const into = [[640, 0, 0], [420, -45, 0], [290, -50, 0]]; return dir > 0 ? [...into, [165, -50, 0], [136, v, 0]] : [...into, ...BR, [-165, -70, 0], [-136, v, 0]];
  }
  function lay(S, s, P, u, v, lv, t) {       // from where you stand, along the rest of the way
    let bi = 0, bd = 1e9, bq = null; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], up = a[2] && b[2] ? 1 : 0; if (up !== (lv > 100 ? 1 : 0) && !(a[2] !== b[2])) continue; const dx = b[0] - a[0], dy = b[1] - a[1], f = Math.max(0, Math.min(1, ((u - a[0]) * dx + (v - a[1]) * dy) / (dx * dx + dy * dy || 1))), q = [a[0] + dx * f, a[1] + dy * f], d = Math.hypot(u - q[0], v - q[1]); if (d < bd) { bd = d; bi = i; bq = q; } }
    const end = P[P.length - 1], pts = [[u, v, lv > 100 ? 1 : 0]]; if (bq && bd > 60) pts.push([bq[0], bq[1], P[bi][2] && P[bi + 1][2] ? 1 : 0]); for (let i = bi + 1; i < P.length; i++) if (i === P.length - 1 || Math.hypot(P[i][0] - u, P[i][1] - v) > 30) pts.push(P[i]);
    // on the last stretch go straight to the spot
    if (bi === P.length - 2 && bd < 400) pts.splice(1, pts.length - 2);
    let n = 0, want = 34 + (t * 46) % 44, run = 0; for (let i = 0; i < pts.length - 1 && n < arrows.length; i++) { const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1) continue; const br = a[2] && b[2], h = (q) => SK.floorAt(map, { x: S.x + a[0] + (b[0] - a[0]) * q, y: S.y + a[1] + (b[1] - a[1]) * q, lv: br ? 101 + s : 0 });
      while (want < run + l && n < arrows.length) { const q = (want - run) / l, m = arrows[n++], e = Math.min(1, q + 12 / l), y = h(q); m.visible = true; m.position.set(S.x + a[0] + (b[0] - a[0]) * q, y + 2.2, S.y + a[1] + (b[1] - a[1]) * q); m.rotation.set(0, -Math.atan2(b[1] - a[1], b[0] - a[0]), e > q ? Math.max(-0.9, Math.min(0.9, Math.atan2(h(e) - y, (e - q) * l))) : 0, "YXZ"); want += 44; } run += l; }
    for (; n < arrows.length; n++) arrows[n].visible = false; return Math.hypot(end[0] - u, end[1] - v);
  }

  const row = (S, here, dir, e, mine, metro) => { const last = S.length - 1, end = here === (dir > 0 ? last : 0), to = S[dir > 0 ? last : 0]; return `<div class="rh-row${mine ? " mine" : ""}"><i>${dir > 0 ? 1 : 2}</i><span><b>${end ? "അവസാന സ്റ്റേഷൻ" : `${esc(short(to))} ഭാഗത്തേക്ക്`}</b>${end ? "" : `<small>അടുത്തത് ${esc(short(S[here + dir]))}</small>`}</span><em class="${e <= 0 && !end ? "now" : ""}">${end ? "—" : e <= 0 ? "വന്നു!" : mmss(e)}</em></div>`; void metro; };
  const draw = (h, warn) => { if (h !== html) { html = h; el.innerHTML = h; } el.classList.toggle("warn", !!warn); };
  const show = (on) => { if (on === ok) return; ok = on; el.classList.toggle("hidden", !on); document.body.classList.toggle("rail-on", on); };

  function riding(m, sec) {
    const metro = !!m.mtr, q = metro ? SK.metroPose(map.metro, m.tn, sec) : SK.railPose(map, m.tn, sec), S = metro ? map.metro.stations : map.stations, t = metro ? m.mt : m.tk, dest = t ? t[1] : -1, last = S.length - 1, next = q.at >= 0 ? q.at : Math.max(0, Math.min(last, q.next));
    const pos = q.at >= 0 ? q.at : q.turn ? next : next - q.dir * Math.min(0.85, 0.15 + q.left / 60), left = dest < 0 ? -1 : (dest - next) * q.dir, here = q.at >= 0 && q.at === dest;
    const say = here ? `✅ <b>നിങ്ങളുടെ സ്റ്റേഷൻ!</b> ${press("ഇറങ്ങാം")} (${Math.ceil(q.left)})` : q.turn ? "ട്രെയിൻ തിരിഞ്ഞുവരുന്നു…" : q.at >= 0 ? `${esc(short(S[q.at]))} സ്റ്റേഷനിൽ നിർത്തി · ${Math.ceil(q.left)} സെക്കൻഡിൽ പുറപ്പെടും${dest >= 0 ? " · ഇറങ്ങേണ്ടത് ഇവിടെയല്ല" : ""}` : left === 0 ? `<b>അടുത്തത് നിങ്ങളുടെ സ്റ്റേഷൻ</b> · ${mmss(q.left)} · തയ്യാറാകൂ` : `അടുത്ത സ്റ്റേഷൻ <b>${esc(short(S[next]))}</b> · ${mmss(q.left)}`;
    const sub = dest < 0 ? "" : left < 0 ? "സ്റ്റേഷൻ കഴിഞ്ഞുപോയി. അടുത്തിടത്ത് ഇറങ്ങി തിരിച്ചുപോകാം, അല്ലെങ്കിൽ ട്രെയിൻ തിരിച്ചുവരുന്നതുവരെ ഇരിക്കാം" : `🎫 ഇറങ്ങേണ്ടത് <b>${esc(short(S[dest]))}</b>${left > 0 ? ` · ഇനി ${left} സ്റ്റേഷൻ കൂടി കഴിഞ്ഞ്` : ""}`;
    draw(`<div class="rh-top"><b>${metro ? "🚇" : "🚆"} ${esc(short(S[q.dir > 0 ? last : 0]))} ഭാഗത്തേക്ക്</b></div><div class="rh-line">${S.map((s, i) => `<span class="${i === dest ? "dest" : i === next ? "next" : ""}" style="left:${(i / last * 100).toFixed(1)}%"><u>${i === dest || i === next ? esc(short(s)) : ""}</u></span>`).join("")}<i style="left:${(pos / last * 100).toFixed(1)}%">${metro ? "🚇" : "🚆"}</i></div><p>${say}</p>${sub ? `<small class="rh-sub">${sub}</small>` : ""}`, left < 0);
  }

  return {
    tick(m2, me, m, sec, now) {
      map = m2; if (!m || m.cr || m.fl || !m.al || me.lv >= 300) { show(false); g.visible = false; return; }
      if (m.tn != null) { g.visible = false; if (now - at > 220) { at = now; show(true); riding(m, sec); } return; }
      // the metro: the board only
      if (me.lv > 0 && me.lv < 100) {
        g.visible = false; if (now - at < 220) return; at = now; show(true); const S = map.metro.stations, h = (me.lv - 1) >> 1, dir = (me.lv - 1) & 1 ? -1 : 1, t = m.mt, want = t ? Math.sign(t[1] - h) : 0, e = (d) => SK.metroEta(map.metro, h, d, sec);
        const say = !t ? "🎫 താഴെ കിയോസ്കിൽ ടിക്കറ്റ് എടുക്കൂ" : !want ? "✅ എത്തി! എസ്കലേറ്റർ വഴി താഴേക്ക് ഇറങ്ങൂ" : want !== dir ? `⛔ ഇത് പ്ലാറ്റ്ഫോം ${dir > 0 ? 1 : 2}. താഴെയിറങ്ങി എതിർവശത്തെ <b>പ്ലാറ്റ്ഫോം ${want > 0 ? 1 : 2}</b>-ലേക്ക് കയറൂ` : e(dir) <= 0 ? `🚇 <b>ട്രെയിൻ വന്നു!</b> ${press("കയറാം")}` : `ശരിയായ പ്ലാറ്റ്ഫോം ✓ മെട്രോ <b>${mmss(e(dir))}</b>-ൽ എത്തും`;
        draw(`<div class="rh-top"><b>Ⓜ️ ${esc(short(S[h]))}</b><span>നിങ്ങൾ <b>പ്ലാറ്റ്ഫോം ${dir > 0 ? 1 : 2}</b>-ൽ</span></div>${row(S, h, 1, e(1), want > 0)}${row(S, h, -1, e(-1), want < 0)}<p>${say}</p>`, want && want !== dir); return;
      }
      const s = me.lv > 100 ? me.lv - 101 : SK.yardAt(map, me.x, me.y); if (s < 0) { show(false); g.visible = false; door = null; return; }
      const S = map.stations[s], u = me.x - S.x, v = me.y - S.y, yard = me.lv > 100 || SK.inYard(S, u, v), hall = !yard && u > 284 && u < 720 && Math.abs(v) < 480; if (!yard && !hall) { show(false); g.visible = false; return; }
      const t = m.tk, done = !!(t && t[1] === s), want = t && !done ? Math.sign(t[1] - s) : 0, dir = me.lv > 100 ? 0 : u > 0 ? 1 : -1, e = (d) => SK.railEta(map, s, d, sec);
      const goal = want ? "board" : yard ? (m.ro ? "out" : "tte") : m.ro ? "" : done ? "" : "ticket", there = yard && want && dir === want && Math.abs(u) < 285;
      if (want) { const D = doors(s, want), key = s + "," + want, ref = there ? v : 60; let b = D[0]; for (const q of D) if (Math.abs(q - ref) < Math.abs(b - ref)) b = q; if (doorAt !== key || door == null || Math.abs(door - ref) > Math.abs(b - ref) + 70) { door = b; doorAt = key; } }
      const here = want && e(want) <= 0;
      if (goal) { const key = goal + want + (door | 0) + s; if (key !== pathKey) { pathKey = key; path = way(goal, want, door); } const mat = here ? green : yellow; for (const a of arrows) a.material = mat; ring.material = pin.material = mat; const d = lay(S, s, path, u, v, me.lv, now / 1000), q = path[path.length - 1], y = SK.floorAt(map, { x: S.x + q[0], y: S.y + q[1], lv: 0 }); ring.position.set(S.x + q[0], y + 2, S.y + q[1]); ring.scale.setScalar(1 + Math.sin(now / 260) * 0.1); pin.position.set(S.x + q[0], y + 84 + Math.sin(now / 260) * 6, S.y + q[1]); pin.rotation.y = now / 500; if (d < 45) for (const a of arrows) a.visible = false; g.visible = true; } else g.visible = false;
      if (now - at < 220) return; at = now; show(true);
      const pf = want > 0 ? 1 : 2, name = t && esc(short(map.stations[t[1]])), need = want && e(want);
      const where = me.lv > 100 ? "നടപ്പാലം" : yard ? (Math.abs(u) > 100 && u < 285 ? `നിങ്ങൾ <b>പ്ലാറ്റ്ഫോം ${dir > 0 ? 1 : 2}</b>-ൽ` : "ട്രാക്ക്! ⚠️") : "ഹാൾ";
      const say = want ? (there ? (here ? `🚆 <b>ട്രെയിൻ വന്നു!</b> ${press("കയറാം")}` : `ശരിയായ പ്ലാറ്റ്ഫോം ✓ ട്രെയിൻ <b>${mmss(need)}</b>-ൽ എത്തും. വട്ടത്തിൽ കാത്തുനിൽക്കൂ`) : yard && dir && dir !== want ? `↔️ നിങ്ങളുടെ ട്രെയിൻ <b>പ്ലാറ്റ്ഫോം ${pf}</b>-ൽ. അമ്പടയാളം നോക്കി പാലം കടക്കൂ` : `<b>പ്ലാറ്റ്ഫോം ${pf}</b>-ലേക്ക് പോകൂ. നിലത്തെ അമ്പടയാളം നോക്കൂ`) : goal === "ticket" ? "🎫 ആദ്യം കൗണ്ടറിൽ ടിക്കറ്റ് എടുക്കൂ" : goal === "tte" ? (done ? `📍 <b>${esc(short(S))}</b> എത്തി! ഗേറ്റിലെ TTE-യെ ടിക്കറ്റ് കാണിക്കൂ` : "ടിക്കറ്റില്ല! ഗേറ്റിലെ TTE-യുടെ അടുത്തേക്ക് പോകൂ") : "✅ പുറത്തേക്ക് പോകാം";
      draw(`<div class="rh-top"><b>🚉 ${esc(short(S))}</b><span>${where}</span></div>${row(map.stations, s, 1, e(1), want > 0)}${row(map.stations, s, -1, e(-1), want < 0)}<p>${say}</p>${want ? `<small class="rh-sub">🎫 ${esc(short(S))} → <b>${name}</b></small>` : ""}`, yard && want && dir && dir !== want);
    },
    off() { show(false); g.visible = false; },
  };
}
