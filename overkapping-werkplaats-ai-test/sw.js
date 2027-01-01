/* Werkplaatsgids offline-cache · Tuinoverkapping Twente · rev8c · gegenereerd door sync-from-revit.py */
var CACHE = "werkplaats-aitest-20270101b";
var CORE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon.svg",
  "./style.css?v=aitest20270101b",
  "./data.js?v=aitest20270101b",
  "./revit-drawings.js?v=aitest20270101b",
  "./revit-drawings-1.js?v=aitest20270101b",
  "./revit-drawings-2.js?v=aitest20270101b",
  "./app.js?v=aitest20270101b",
  "./ai-n5-n10.js?v=aitest20270101b",
  "./pdf-werkboekje-1.js?v=aitest20270101b",
  "./pdf-werkboekje-2.js?v=aitest20270101b",
  "./pdf-werkboekje-3.js?v=aitest20270101b",
  "./pdf-elektra.js?v=aitest20270101b",
  "./pdf-zaaglijst.js?v=aitest20270101b",
  "./zaaglijsten.json",
  "./qrs.json"
];
self.addEventListener("install", function (event) {
  event.waitUntil(caches.open(CACHE).then(function (cache) {
    return Promise.all(CORE.map(function (u) {
      return cache.add(new Request(u, { cache: "reload" })).catch(function () {});
    }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf("werkplaats-aitest-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put("./index.html", copy); });
        return res;
      }).catch(function () {
        return caches.open(CACHE).then(function (c) { return c.match("./index.html").then(function (hit) { return hit || c.match("./"); }); });
      })
    );
    return;
  }
  event.respondWith(
    caches.open(CACHE).then(function (c) { return c.match(req, { ignoreSearch: true }); }).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});
