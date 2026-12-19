// ScanIt offline support: keeps the app and its tools on the phone after the first visit.
const V = "scanit-v1";
const FILES = ["./", "index.html", "manifest.json", "icon-192.png", "icon-512.png", "pdf-lib.min.js", "pdf.min.js", "pdf.worker.min.js", "jszip.min.js"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V && x.startsWith("scanit-")).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  // files shared to ScanIt from other apps (Android "Share" menu)
  if (r.method === "POST" && u.searchParams.has("share")) {
    e.respondWith((async () => {
      const f = await r.formData(), files = f.getAll("files"), c = await caches.open("scanit-share");
      await c.put("shared", new Response(JSON.stringify(files.map((x, i) => ({ i, name: x.name, type: x.type })))));
      await Promise.all(files.map((x, i) => c.put("shared-" + i, new Response(x))));
      return Response.redirect("./?shared=1", 303);
    })());
    return;
  }
  if (r.method !== "GET" || u.origin !== location.origin) return;
  // the page: try the internet first so updates arrive; libraries: use the saved copy first (fast, offline)
  if (r.mode === "navigate") { e.respondWith(fetch(r).then(x => { const y = x.clone(); caches.open(V).then(c => c.put("index.html", y)); return x; }).catch(() => caches.match("index.html"))); return; }
  e.respondWith(caches.match(r).then(m => m || fetch(r).then(x => { if (x.ok) { const y = x.clone(); caches.open(V).then(c => c.put(r, y)); } return x; })));
});
