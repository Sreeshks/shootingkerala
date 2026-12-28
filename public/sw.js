/* Keeps the game's files on the device. boot.js downloads them and says which version of each file
   is the right one; here they are only handed out. Everything else goes to the server as usual. */
const BOX = "kalimuttam";
let map = null;
const load = async () => { const c = await caches.open(BOX), r = await c.match("/__files"); map = r ? await r.json() : {}; return map; };
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("message", (e) => { if (e.data === "files") { map = null; if (e.ports[0]) load().then(() => e.ports[0].postMessage("ok")); } });
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return; const u = new URL(e.request.url); if (u.origin !== location.origin || u.search || u.pathname.startsWith("/socket.io") || !/\.(js|css|webp|bin|ogg|svg)$/.test(u.pathname) || u.pathname === "/sw.js" || u.pathname === "/boot.js") return;
  e.respondWith((async () => { try { const h = (map || (await load()))[u.pathname]; if (h) { const r = await (await caches.open(BOX)).match(u.pathname + "?v=" + h); if (r) return r; } } catch { /* ask the server */ } return fetch(e.request); })());
});
