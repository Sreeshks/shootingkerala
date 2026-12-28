/* The first thing that runs: shows the download screen, brings every file of the game to the device
   (only what is new or changed), keeps it there, and then starts the game. */
(function () {
  "use strict";
  var el = document.getElementById("boot"), bar = document.getElementById("bootBar"), pc = document.getElementById("bootPc"), say = document.getElementById("bootSay"), sub = document.getElementById("bootSub"), shown = 0;
  var TIPS = ["ട്രെയിനിൽ കയറാൻ ടിക്കറ്റ് എടുക്കണേ! 🎫", "കൊച്ചി മെട്രോയിൽ എറണാകുളം ചുറ്റാം 🚇", "അതിരപ്പിള്ളിക്കടുത്തുള്ള പാലത്തിൽ നിന്നാൽ നല്ല കാഴ്ചയാ 🌊", "വടക്കുന്നാഥനിൽ തൊഴാൻ മറക്കല്ലേ 🙏", "ഫോൺ ചരിച്ചു പിടിച്ചാൽ കളി സുഖം 📱", "ജോലി ചെയ്താൽ നാണയം കിട്ടും 🪙"], tip = document.getElementById("bootTip"), ti = Math.floor(Math.random() * TIPS.length);
  function nextTip() { tip.textContent = TIPS[ti++ % TIPS.length]; } nextTip(); var tick = setInterval(nextTip, 3800);
  function set(p, a, b) { shown = Math.max(shown, p); bar.style.transform = "scaleX(" + shown + ")"; pc.textContent = Math.round(shown * 100) + "%"; if (a) say.textContent = a; if (b !== undefined) sub.textContent = b; }
  var api = (window.KaliBoot = {
    // cover the screen while something heavy is built
    busy: function (text) { clearTimeout(api.t); say.textContent = text; sub.textContent = ""; pc.textContent = ""; el.classList.add("wait"); el.classList.remove("gone"); },
    done: function () { clearInterval(tick); el.classList.add("gone"); },
  });
  var phone = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches, MB = function (n) { return (n / 1048576).toFixed(1); };
  function script(src, mod) { return new Promise(function (ok, no) { var s = document.createElement("script"); s.src = src; if (mod) s.type = "module"; s.async = false; s.onload = ok; s.onerror = function () { no(new Error(src)); }; document.body.appendChild(s); }); }
  function start() {
    set(0.97, "കളിമുറ്റം ഒരുക്കുന്നു…", "Getting the courtyard ready");
    window.addEventListener("kali-ready", function () { set(1); setTimeout(api.done, 150); }, { once: true });
    script("/socket.io/socket.io.js").then(function () { return script("/shared/map.js"); }).then(function () { return script("/shared/story.js"); }).then(function () { return script("/shared/home.js"); }).then(function () { return script("/mapdraw.js"); }).then(function () { return script("/maps-ui.js"); }).then(function () { return script("/client3d.js", true); }).then(function () { api.t = setTimeout(api.done, 15000); }).catch(fail);
  }
  function fail(e) { console.warn("boot:", e && e.message); say.textContent = "ഇന്റർനെറ്റ് കിട്ടുന്നില്ല"; sub.textContent = "Check your connection"; var b = document.getElementById("bootAgain"); b.style.display = "inline-block"; b.onclick = function () { location.reload(); }; }
  async function worker() {
    if (!("serviceWorker" in navigator) || !window.caches) return false;
    try {
      await navigator.serviceWorker.register("/sw.js"); await Promise.race([navigator.serviceWorker.ready, new Promise(function (r) { setTimeout(r, 4000); })]);
      if (!navigator.serviceWorker.controller) await Promise.race([new Promise(function (r) { navigator.serviceWorker.addEventListener("controllerchange", r, { once: true }); }), new Promise(function (r) { setTimeout(r, 2500); })]);
      return true;
    } catch (e) { return false; }
  }
  async function run() {
    var list; try { list = (await (await fetch("/assets.json?d=" + (phone ? "ph" : "pc"), { cache: "no-cache" })).json()).files; } catch (e) { start(); return; }
    var keep = window.caches ? await caches.open("kalimuttam").catch(function () { return null; }) : null, want = {}, have = new Set(), todo = [], total = 0, got = 0, failed = 0;
    var sw = keep ? worker() : Promise.resolve(false);
    if (keep) (await keep.keys()).forEach(function (r) { var u = new URL(r.url); have.add(u.pathname + u.search); });
    list.forEach(function (f) { want[f[0]] = f[1]; if (!have.has(f[0] + "?v=" + f[1])) { todo.push(f); total += f[2]; } });
    // (without https there is no box of our own: then the plain address is fetched and the browser keeps it)
    if (todo.length) {
      var t0 = 0, show = function (now) { if (now - t0 < 60 && got < total) return; t0 = now; set(0.95 * Math.min(1, got / total), "ഡൗൺലോഡ് ചെയ്യുന്നു…", MB(got) + " / " + MB(total) + " MB"); }; show(1e9); t0 = 0;
      todo.sort(function (a, b) { return b[2] - a[2]; }); var i = 0;
      var one = async function () { while (i < todo.length) { var f = todo[i++], key = f[0] + "?v=" + f[1], n = 0;
        for (var go = 0; go < 3; go++) { try {
          var r = await fetch(keep ? key : f[0]); if (!r.ok) throw new Error(r.status); var parts = [];
          if (r.body && r.body.getReader) { var rd = r.body.getReader(); for (;;) { var q = await rd.read(); if (q.done) break; parts.push(q.value); n += q.value.length; got += q.value.length; show(performance.now()); } } else { parts.push(await r.arrayBuffer()); got += f[2]; n = f[2]; show(performance.now()); }
          if (keep) await keep.put(key, new Response(new Blob(parts), { headers: { "Content-Type": r.headers.get("Content-Type") || "application/octet-stream" } })); break;
        } catch (e) { got -= n; n = 0; if (go === 2) { failed++; got += f[2]; } else await new Promise(function (w) { setTimeout(w, 700 * (go + 1)); }); } } } };
      await Promise.all([one(), one(), one(), one(), one(), one()]);
      if (failed === todo.length && failed > 5) return fail(new Error("offline"));
    }
    if (keep) {
      try { if (failed) { var l2 = await keep.keys(), ok = new Set(l2.map(function (r) { var u = new URL(r.url); return u.pathname + u.search; })); Object.keys(want).forEach(function (u) { if (!ok.has(u + "?v=" + want[u])) delete want[u]; }); }
        await keep.put("/__files", new Response(JSON.stringify(want), { headers: { "Content-Type": "application/json" } }));
        await sw; var c = navigator.serviceWorker && navigator.serviceWorker.controller; if (c) await Promise.race([new Promise(function (r) { var ch = new MessageChannel(); ch.port1.onmessage = r; c.postMessage("files", [ch.port2]); }), new Promise(function (r) { setTimeout(r, 1500); })]);
        have.forEach(function (k) { var m = k.split("?v="); if (m[1] && want[m[0]] !== m[1]) keep.delete(k); }); } catch (e) { /* works without */ }
    }
    start();
  }
  run().catch(function (e) { console.warn("boot:", e.message); start(); });
})();
