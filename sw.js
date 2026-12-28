"use strict";

const CACHE_NAME = "myfamily-shell-v1092-detailed-target-planner";
const SHELL_ASSETS = [
  "./", "./index.html", "./quick-expense.html",
  "./styles.css?v=1.0.92", "./config.js?v=1.0.92", "./app.js?v=1.0.92",
  "./quick-expense.css?v=1.0.92", "./quick-expense.js?v=1.0.92",
  "./family-unity-v1058-32.png?v=1.0.92",
  "./family-unity-v1058-180.png?v=1.0.92",
  "./family-unity-v1058-192.png?v=1.0.92",
  "./family-unity-v1058-512.png",
  "./family-unity-v1058.webmanifest?v=1.0.92"
];
const scope = new URL(self.registration.scope);
const assets = new Set(SHELL_ASSETS.map(function (path) { return new URL(path, scope).href; }));
const mainPage = new URL("./", scope);
const dashboardPage = new URL("./index.html", scope);
const quickPage = new URL("./quick-expense.html", scope);

self.addEventListener("install", function (event) {
  event.waitUntil(caches.open(CACHE_NAME)
    .then(function (cache) { return cache.addAll(SHELL_ASSETS.map(function (path) { return new Request(new URL(path, scope), { cache: "reload" }); })); })
    .then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (event) {
  event.waitUntil(caches.keys()
    .then(function (keys) {
      return Promise.all(keys.filter(function (key) {
        return key.startsWith("myfamily-shell-") && key !== CACHE_NAME;
      }).map(function (key) { return caches.delete(key); }));
    })
    .then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (event) {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;

  // Only public, known application shell routes are eligible for offline fallback.
  // Do not cache token-bearing URLs, backend responses or arbitrary private content.
  if (request.mode === "navigate") {
    const fallback = url.pathname === quickPage.pathname ? quickPage.href :
      url.pathname === mainPage.pathname || url.pathname === dashboardPage.pathname ? mainPage.href : null;
    if (!fallback) return;
    event.respondWith(fetch(request).catch(async function () {
      const cache = await caches.open(CACHE_NAME);
      return (await cache.match(fallback)) || new Response("MyFamily is offline. Reconnect and try again.", {
        status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" }
      });
    }));
    return;
  }
  if (!assets.has(url.href) || !["style", "script", "image", "manifest"].includes(request.destination)) return;
  event.respondWith(caches.open(CACHE_NAME).then(async function (cache) {
    return (await cache.match(request)) || fetch(request);
  }));
});
