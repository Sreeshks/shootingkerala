"use strict";
/* The list of everything a player's device downloads before the game starts (/assets.json), and
   small, zipped answers for scripts, styles and models. The list is made once, when the server starts. */
const fs = require("fs"), path = require("path"), zlib = require("zlib"), crypto = require("crypto");
const ROOT = path.join(__dirname, ".."), PUB = path.join(ROOT, "public"), NM = path.join(ROOT, "node_modules");
const MOUNT = [["/shared/", path.join(ROOT, "shared")], ["/vendor/three-addons/", path.join(NM, "three/examples/jsm")], ["/vendor/three/", path.join(NM, "three/build")], ["/vendor/n8ao/", path.join(NM, "n8ao/dist")], ["/vendor/postprocessing/", path.join(NM, "postprocessing/build")], ["/", PUB]];
const NAMES = { three: "/vendor/three/three.module.js", n8ao: "/vendor/n8ao/N8AO.js", postprocessing: "/vendor/postprocessing/index.js" };
const fileOf = (url) => { for (const [m, d] of MOUNT) if (url.startsWith(m)) { const f = path.normalize(path.join(d, url.slice(m.length))); return f.startsWith(d) ? f : null; } return null; };

function build() {
  const files = new Map(), add = (url, only) => { const f = fileOf(url); if (!f || files.has(url) || !fs.existsSync(f)) return null; const b = fs.readFileSync(f); files.set(url, { url, h: crypto.createHash("sha1").update(b).digest("hex").slice(0, 12), n: b.length, only }); return b; };
  // scripts: follow the imports from the client
  const crawl = (url, only) => {
    const b = add(url, only); if (!b) return; const src = b.toString("utf8");
    const see = (spec, dyn) => { const to = NAMES[spec] || (spec.startsWith("three/addons/") ? "/vendor/three-addons/" + spec.slice(13) : spec.startsWith("three/examples/jsm/") ? "/vendor/three-addons/" + spec.slice(19) : spec.startsWith(".") ? path.posix.join(path.posix.dirname(url), spec) : null); if (to) crawl(to, only || (dyn && to.startsWith("/vendor/") ? "pc" : undefined)); };
    for (const m of src.matchAll(/(?:^|[;\n}])\s*(?:import|export)\s*(?:[\w*{}\s,$]+?\s*from\s*)?["']([^"']+)["']/g)) see(m[1], false);
    for (const m of src.matchAll(/import\(\s*["']([^"']+)["']\s*\)/g)) see(m[1], true);
  };
  for (const u of ["/style.css", "/mapdraw.js", "/maps-ui.js", "/shared/map.js", "/shared/story.js", "/shared/home.js", "/icon.svg"]) add(u);
  crawl("/client3d.js");
  // pictures, models and sounds: phones take the small ones, computers the big ones
  for (const dir of ["tex", "people", "animals", "audio"]) {
    const d = path.join(PUB, dir); if (!fs.existsSync(d)) continue; const L = fs.readdirSync(d), has = new Set(L);
    for (const f of L) {
      if (/\.(txt|md)$/i.test(f)) continue; let only;
      if (/\.s\.webp$/.test(f)) only = "ph"; else if (/(_n|\.n)\.webp$/.test(f) || /\.hi\.bin$/.test(f)) only = "pc"; else if (/\.webp$/.test(f) && has.has(f.replace(/\.webp$/, ".s.webp"))) only = "pc";
      else if (dir === "animals" && /\.lo\.bin$/.test(f)) only = "ph"; else if (dir === "animals" && has.has(f.replace(/\.bin$/, ".lo.bin")) && /\.bin$/.test(f) && !/\.lo\.bin$/.test(f)) only = "pc";
      add(`/${dir}/${f}`, only);
    }
  }
  return [...files.values()];
}

module.exports = function assets(app) {
  let list = []; try { list = build(); } catch (e) { console.warn("asset list:", e.message); }
  const lists = {}; for (const d of ["ph", "pc"]) lists[d] = JSON.stringify({ files: list.filter((f) => !f.only || f.only === d).map((f) => [f.url, f.h, f.n]) });
  app.get("/assets.json", (req, res) => { res.set("Cache-Control", "no-cache"); res.type("json"); const s = lists[req.query.d === "ph" ? "ph" : "pc"]; if (/gzip/.test(req.headers["accept-encoding"] || "")) { res.set("Content-Encoding", "gzip"); res.end(zlib.gzipSync(s)); } else res.end(s); });
  // text and models travel zipped; each is zipped once and kept while the file is unchanged
  const kept = new Map();
  app.use((req, res, next) => {
    if (req.method !== "GET" || !/\.(js|css|bin|json|svg)$/.test(req.path) || !/gzip/.test(req.headers["accept-encoding"] || "")) return next();
    const f = fileOf(decodeURIComponent(req.path)); if (!f) return next();
    fs.stat(f, (e, st) => {
      if (e || !st.isFile()) return next(); const tag = `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}-g"`;
      res.set({ ETag: tag, Vary: "Accept-Encoding", "Cache-Control": "no-cache" }); if (req.headers["if-none-match"] === tag) return res.status(304).end();
      const send = (z) => { res.type(path.extname(f)); res.set("Content-Encoding", "gzip"); res.set("Content-Length", z.length); res.end(z); }, k = kept.get(f); if (k && k.tag === tag) return send(k.z);
      fs.readFile(f, (e2, b) => { if (e2) return next(); zlib.gzip(b, { level: 6 }, (e3, z) => { if (e3) return next(); kept.set(f, { tag, z }); send(z); }); });
    });
  });
  return { list };
};
if (require.main === module) { const l = build(), kb = (d) => Math.round(l.filter((f) => !f.only || f.only === d).reduce((a, f) => a + f.n, 0) / 1024); console.log(l.length, "files; phone", kb("ph"), "KB; computer", kb("pc"), "KB"); console.log(l.filter((f) => /js$/.test(f.url)).map((f) => f.url + (f.only ? "*" : "")).join(" ")); }
