const CACHE_NAME = "townmart-shell-v132";
const SHELL_FILES = [
  "./",
  "./index.html",
  "./team-login.html",
  "./styles.css",
  "./css/overhaul.css",
  "./manifest.webmanifest",
  "./assets/townmart-app-icon.svg",
  "./assets/townmart-favicon.png",
  "./assets/townmart-app-icon-192.png",
  "./assets/townmart-app-icon-512.png",
  "./assets/tagpuan-logo.jpg",
  "./assets/sleepydevs-coding-cat-logo.png",
  "./js/app.js",
  "./js/overhaul-core.js",
  "./js/overhaul-pages.js",
  "./js/install-app.js",
  "./js/header-sync.js",
  "./js/xlsx-export.js",
  "./js/cloudflare-client.js",
  "./js/mock-data.js",
  "./dashboard.html",
  "./admin-panel.html",
  "./history.html",
  "./StaffDashboard.html",
  "./StaffRequest.html",
  "./StaffSettings.html",
  "./products.html",
  "./checkout.html",
  "./js/owner-config.js",
];
const scopeUrl = (path) => new URL(path, self.registration.scope).href;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_FILES.map(scopeUrl))));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((key) => key.startsWith("townmart-shell-") && key !== CACHE_NAME)
        .map((key) => caches.delete(key)),
    )),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  const url = new URL(request.url);
  const isCodeAsset = /\.(js|css|html)$/i.test(url.pathname);
  if (request.mode === "navigate" || isCodeAsset) {
    event.respondWith(fetch(request).then((response) => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
      }
      return response;
    }).catch(async () => (await caches.match(request, { ignoreSearch: true })) || (request.mode === "navigate" ? caches.match(scopeUrl("./index.html")) : Response.error())));
    return;
  }
  event.respondWith(caches.match(request, { ignoreSearch: true }).then((cached) => cached || fetch(request).then((response) => {
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
    }
    return response;
  })));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
    const existing = windows.find((client) => new URL(client.url).origin === self.location.origin);
    if (existing) return existing.focus();
    return clients.openWindow("./dashboard.html");
  }));
});
