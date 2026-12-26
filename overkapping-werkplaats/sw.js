/* Werkplaatsgids offline-cache · Tuinoverkapping Twente */
var CACHE = "werkplaats-v20261226c";
var CORE = [
  "./",
  "./index.html",
  "./index.html?v=werkplaats20261226c",
  "./style.css?v=werkplaats20261226c",
  "./app.js?v=werkplaats20261226c",
  "./data.js?v=werkplaats20261226c",
  "./revit-drawings.js?v=werkplaats20261226c",
  "./manifest.webmanifest",
  "./icon.svg"
];
self.addEventListener("install", function (event) {
  event.waitUntil(caches.open(CACHE).then(function (cache) { return cache.addAll(CORE); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  event.respondWith(
    fetch(event.request).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); });
      return res;
    }).catch(function () {
      return caches.match(event.request).then(function (hit) {
        return hit || caches.match("./index.html");
      });
    })
  );
});
