const VERSION = "v14";
const PAGE_CACHE = `campus-rural-pages-${VERSION}`;
const ASSET_CACHE = `campus-rural-assets-${VERSION}`;
const NOTES_DATA_CACHE = `campus-rural-notes-data-${VERSION}`;
const APP_ROUTES = [
  "/app",
  "/app/calendario",
  "/app/avisos",
  "/app/academico",
  "/app/academico/grade",
  "/app/academico/turmas",
  "/app/academico/progresso",
  "/app/academico/progresso/horas-complementares",
  "/app/busca",
  "/app/campus",
  "/app/configuracoes",
  "/app/notas",
];
const PUBLIC_ASSETS = [
  "/manifest.webmanifest",
  "/icon.svg",
  "/icon-192.png",
  "/icon-512.png",
  "/icon-192.svg",
  "/icon-512.svg",
  "/campus/mapa-campus-seropedica-oficial-2025.png",
];

function pageKey(value) {
  const url = new URL(value, self.location.origin);
  return new Request(`${url.origin}${url.pathname}`);
}

function assetsFromHtml(html) {
  const assets = new Set();
  for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    const value = match[1].replaceAll("&amp;", "&");
    if (!value.startsWith("/") || value.startsWith("//")) continue;
    if (value.startsWith("/_next/") || /\.(?:css|js|woff2?|png|jpe?g|webp|svg)(?:\?|$)/i.test(value)) assets.add(value);
  }
  return [...assets];
}

async function cacheAsset(value) {
  const request = new Request(value, { credentials: "include" });
  const cache = await caches.open(ASSET_CACHE);
  if (await cache.match(request)) return;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response);
}

async function cachePage(pathname) {
  const response = await fetch(new Request(pathname, {
    credentials: "include",
  }));
  if (!response.ok || response.redirected || !response.headers.get("content-type")?.includes("text/html")) return;
  const html = await response.clone().text();
  await (await caches.open(PAGE_CACHE)).put(pageKey(pathname), response);
  await Promise.allSettled(assetsFromHtml(html).map(cacheAsset));
}

async function warmOfflineCache() {
  const cache = await caches.open(PAGE_CACHE);
  const cachedRoutes = await Promise.all(APP_ROUTES.map((route) => cache.match(pageKey(route))));
  if (cachedRoutes.every(Boolean)) return;
  await Promise.allSettled(APP_ROUTES.map(cachePage));
}

self.addEventListener("install", (event) => {
  event.waitUntil(Promise.all([
    Promise.allSettled(PUBLIC_ASSETS.map(cacheAsset)),
    warmOfflineCache(),
  ]));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => key.startsWith("campus-rural-") && key !== PAGE_CACHE && key !== ASSET_CACHE && key !== NOTES_DATA_CACHE)
        .map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "WARM_OFFLINE_CACHE") event.waitUntil(warmOfflineCache());
  if (event.data?.type === "CLEAR_OFFLINE_DATA") {
    event.waitUntil(Promise.all([caches.delete(PAGE_CACHE), caches.delete(ASSET_CACHE), caches.delete(NOTES_DATA_CACHE)]));
  }
  if (event.data?.type === "RECORDING_NOTIFICATION") {
    const { state, elapsed = 0, title = "Aula" } = event.data;
    if (state === "finished") {
      event.waitUntil(self.registration.getNotifications({ tag: "lecture-recording" }).then((items) => items.forEach((item) => item.close())));
      return;
    }
    const minutes = Math.floor(elapsed / 60);
    const seconds = String(elapsed % 60).padStart(2, "0");
    event.waitUntil(self.registration.showNotification(state === "paused" ? "Gravação pausada" : "Gravando aula", {
      body: `${title} · ${minutes}:${seconds} · áudio protegido no aparelho`,
      icon: "/icon-192.svg",
      badge: "/icon-192.svg",
      tag: "lecture-recording",
      renotify: false,
      requireInteraction: true,
      silent: true,
      actions: [
        { action: "pause-resume", title: state === "paused" ? "Continuar" : "Pausar" },
        { action: "stop-save", title: "Parar e salvar" },
      ],
      data: { url: "/app/notas", recording: true },
    }));
  }
});

function fetchWithTimeout(request, timeoutMs = 4500) {
  return Promise.race([
    fetch(request),
    new Promise((_, reject) => setTimeout(() => reject(new Error("NETWORK_TIMEOUT")), timeoutMs)),
  ]);
}

async function navigationResponse(request) {
  const key = pageKey(request.url);
  try {
    const response = await fetchWithTimeout(request);
    if (response.ok && !response.redirected) {
      const copy = response.clone();
      const html = await copy.text();
      await (await caches.open(PAGE_CACHE)).put(key, response.clone());
      await Promise.allSettled(assetsFromHtml(html).map(cacheAsset));
    }
    return response;
  } catch {
    return (await caches.match(key))
      || (await caches.match(pageKey("/app")))
      || Response.error();
  }
}

async function notesDataResponse(request, cacheFirst = false) {
  const cache = await caches.open(NOTES_DATA_CACHE);
  if (cacheFirst) {
    const cached = await cache.match(request);
    if (cached) return cached;
  }
  try {
    const response = await fetchWithTimeout(request, 6000);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch {
    return (await cache.match(request)) || Response.error();
  }
}

async function assetResponse(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) await (await caches.open(ASSET_CACHE)).put(request, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;

  if (event.request.mode === "navigate") {
    event.respondWith(navigationResponse(event.request));
    return;
  }

  if (url.pathname === "/api/notebook-materials"
    || url.pathname === "/api/notes-recordings") {
    event.respondWith(notesDataResponse(event.request));
    return;
  }

  if (/^\/api\/(?:notebook-materials|notes-recordings)\/[^/]+\/(?:content|audio)$/.test(url.pathname)) {
    event.respondWith(notesDataResponse(event.request, true));
    return;
  }

  if (url.pathname.startsWith("/_next/static/")
    || url.pathname.startsWith("/_next/image")
    || /\.(?:css|js|woff2?|png|jpe?g|webp|svg)$/i.test(url.pathname)) {
    event.respondWith(assetResponse(event.request));
  }
});

self.addEventListener("push", (event) => {
  const data = event.data?.json() || {};
  event.waitUntil(self.registration.showNotification(data.title || "Campus Rural", {
    body: data.body || "Você tem uma nova atualização.",
    icon: "/icon-192.svg",
    badge: "/icon-192.svg",
    data: { url: data.url || "/app" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  const action = event.action;
  if (!event.notification.data?.recording) {
    event.notification.close();
    event.waitUntil(clients.openWindow(event.notification.data?.url || "/app"));
    return;
  }
  if (action === "stop-save") event.notification.close();
  event.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (windows) => {
    for (const client of windows) client.postMessage({ type: "RECORDING_ACTION", action: action || "open" });
    const visible = windows.find((client) => "focus" in client);
    if (visible && (!action || action === "open")) return visible.focus();
    if (!windows.length) return clients.openWindow("/app/notas");
    return undefined;
  }));
});
