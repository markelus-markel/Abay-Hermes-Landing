/*
 * ABAY-GERMES — minimal service worker.
 *
 * Scope: cache the static app shell (HTML/CSS/JS + active-language translation)
 * so repeat visits load instantly and the page shell is available offline.
 * This is intentionally minimal — it is not a full offline data solution.
 *
 * Bump CACHE_VERSION whenever shell files change to invalidate old caches.
 */
"use strict";

var CACHE_VERSION = "abay-germes-v1";
var APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./script.js",
  "./manifest.json",
  "./translations/en.json",
  "./translations/ru.json",
  "./translations/kz.json"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(function (cache) {
      return cache.addAll(APP_SHELL);
    }).catch(function () {
      // Non-fatal: install proceeds even if a shell asset is briefly unavailable
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys
          .filter(function (key) { return key !== CACHE_VERSION; })
          .map(function (key) { return caches.delete(key); })
      );
    })
  );
  self.clients.claim();
});

// Network-first for navigations, cache-first for static shell assets.
self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") return;

  var isNavigation = request.mode === "navigate";

  if (isNavigation) {
    event.respondWith(
      fetch(request).catch(function () {
        return caches.match("./index.html");
      })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(function (cached) {
      return (
        cached ||
        fetch(request).then(function (response) {
          if (response && response.status === 200 && response.type === "basic") {
            var copy = response.clone();
            caches.open(CACHE_VERSION).then(function (cache) {
              cache.put(request, copy);
            });
          }
          return response;
        })
      );
    })
  );
});
