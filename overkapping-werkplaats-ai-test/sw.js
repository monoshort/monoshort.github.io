/* Werkplaatsgids offline-cache · Tuinoverkapping Twente · tekeningen uit de Revit-vrije generator */
var CACHE = "werkplaats-aitest-20270102w5";
var CORE = [
  "./werktekeningen/png/D-01.png",
  "./werktekeningen/png/D-02.png",
  "./werktekeningen/png/D-03.png",
  "./werktekeningen/png/D-04.png",
  "./werktekeningen/png/D-05.png",
  "./werktekeningen/png/D-06.png",
  "./werktekeningen/png/D-07.png",
  "./werktekeningen/png/E-01.png",
  "./werktekeningen/png/E-02.png",
  "./werktekeningen/png/E-03.png",
  "./werktekeningen/png/E-04.png",
  "./werktekeningen/png/M-01.png",
  "./werktekeningen/png/W-01.png",
  "./werktekeningen/png/W-02.png",
  "./werktekeningen/png/W-03.png",
  "./werktekeningen/png/W-04.png",
  "./werktekeningen/png/W-05.png",
  "./werktekeningen/png/W-06.png",
  "./werktekeningen/png/W-07.png",
  "./werktekeningen/png/W-08.png",
  "./werktekeningen/png/W-09.png",
  "./werktekeningen/png/Z-01.png",
  "./werktekeningen/png/Z-02.png",
  "./werktekeningen/png/Z-03.png",
  "./werktekeningen/png/Z-04.png",
  "./werktekeningen/png/Z-05.png",
  "./werktekeningen/png/Z-06.png",
  "./werktekeningen/png/Z-07.png",
  "./werktekeningen/png/Z-08.png",
  "./werktekeningen/png/Z-09.png",
  "./werktekeningen/png/Z-10.png",
  "./werktekeningen/png/Z-11.png",
  "./werktekeningen/overlays/D-06.json",
  "./werktekeningen/overlays/D-07.json",
  "./werktekeningen/overlays/E-01.json",
  "./werktekeningen/overlays/W-01.json",
  "./werktekeningen/overlays/W-02.json",
  "./werktekeningen/overlays/W-03.json",
  "./werktekeningen/overlays/W-04.json",
  "./werktekeningen/overlays/W-05.json",
  "./werktekeningen/overlays/W-06.json",
  "./werktekeningen/overlays/W-07.json",
  "./werktekeningen/overlays/W-08.json",
  "./werktekeningen/pdf/Tuinoverkapping-Twente-Werktekeningen-4000x3000-r6.pdf",
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon.svg",
  "./style.css?v=aitest20270102w5",
  "./data.js?v=aitest20270102w5",
  "./app.js?v=aitest20270102w5",
  "./ai-n5-n10.js?v=aitest20270102w5",
    "./qrs.json",
  "./werktekeningen/manifest.js?v=aitest20270102w5",
  "./werktekeningen/data-4000x3000.js?v=aitest20270102w5",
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
