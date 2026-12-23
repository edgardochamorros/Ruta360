/* RUTA 360 - Service Worker */
const CACHE_NAME = "ruta360-v47-google-places-password";
const APP_FILES = [
  "./","./index.html","./style.css","./style_additions.css",
  "./app.js","./sos-push.js","./sos-whatsapp.js","./supabase.js","./vehicles.js","./trip-mode.js","./manifest.json",
  "./icon-192.png","./icon-512.png"
];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith("ruta360-") && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});


self.addEventListener("push", event => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch (_) {}
  event.waitUntil(self.registration.showNotification(payload.title || "🆘 RUTA 360 · EMERGENCIA SOS", {
    body: payload.body || "Un contacto de emergencia necesita ayuda. Toca para abrir RUTA 360.",
    icon: "./icon-192.png", badge: "./icon-192.png",
    tag: payload.tag || "ruta360-contact-sos", renotify: true,
    requireInteraction: true, vibrate: [300, 120, 300, 120, 600],
    data: { url: payload.url || "./?sosFicha=1" }
  }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/?sosFicha=1", self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if ("focus" in client) {
        await client.focus();
        if ("navigate" in client) await client.navigate(target);
        return;
      }
    }
    if (self.clients.openWindow) await self.clients.openWindow(target);
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (response && response.ok) {
        const cache = await caches.open(CACHE_NAME);
        cache.put(request, response.clone());
      }
      return response;
    } catch (error) {
      const cached = await caches.match(request);
      if (cached) return cached;
      if (request.mode === "navigate") {
        const home = await caches.match("./index.html");
        if (home) return home;
      }
      return new Response("Sin conexión. Comprueba tu internet e inténtalo nuevamente.", {
        status: 503, headers: {"Content-Type":"text/plain; charset=utf-8"}
      });
    }
  })());
});