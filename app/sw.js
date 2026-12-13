/* Turn Up Music service worker: makes the app installable (Quest, Android, desktop).
   Pages come from the network first so updates show up straight away; the last copy is kept for offline starts.
   Radio streams, videos and anything from other sites are never touched. */
const CACHE = "tum-shell-v1";
const SHELL = ["./", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {})); self.skipWaiting(); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const r = e.request; if (r.method !== "GET") return;
  const u = new URL(r.url); if (u.origin !== location.origin) return;
  if (r.mode === "navigate"){
    e.respondWith(fetch(r).then(res => { const c = res.clone(); caches.open(CACHE).then(k => k.put("./", c)).catch(() => {}); return res; })
      .catch(() => caches.match("./").then(m => m || Response.error())));
  }
});
