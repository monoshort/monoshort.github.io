/* Werkplaatsgids offline-cache · Tuinoverkapping Twente · rev8c · gegenereerd door sync-from-revit.py */
var CACHE = "werkplaats-werkplaats20261227c-rev8c-text1";
var CORE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon.svg",
  "./style.css?v=werkplaats20261227c",
  "./data.js?v=werkplaats20261227c",
  "./revit-drawings.js?v=werkplaats20261227c",
  "./revit-drawings-1.js?v=werkplaats20261227c",
  "./revit-drawings-2.js?v=werkplaats20261227c",
  "./app.js?v=werkplaats20261227c",
  "./pdf-werkboekje-1.js?v=werkplaats20261227c",
  "./pdf-werkboekje-2.js?v=werkplaats20261227c",
  "./pdf-werkboekje-3.js?v=werkplaats20261227c",
  "./pdf-elektra.js?v=werkplaats20261227c",
  "./pdf-zaaglijst.js?v=werkplaats20261227c",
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
    return Promise.all(keys.filter(function (k) { return k.indexOf("werkplaats-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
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
        return caches.match("./index.html").then(function (hit) { return hit || caches.match("./"); });
      })
    );
    return;
  }
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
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
