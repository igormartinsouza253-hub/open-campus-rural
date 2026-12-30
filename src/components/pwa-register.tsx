"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CloudOff } from "lucide-react";

const CACHE_VERSION = "v14";
const PAGE_CACHE = `campus-rural-pages-${CACHE_VERSION}`;
const ASSET_CACHE = `campus-rural-assets-${CACHE_VERSION}`;
const OFFLINE_ROUTES = [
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
] as const;

async function warmOfflineRoutes() {
  if (!("caches" in window) || !navigator.onLine) return;
  const pageCache = await caches.open(PAGE_CACHE);
  const cachedRoutes = await Promise.all(OFFLINE_ROUTES.map((route) => pageCache.match(route)));
  if (cachedRoutes.every(Boolean)) return;

  const assetUrls = new Set<string>();
  await Promise.allSettled(OFFLINE_ROUTES.map(async (route) => {
    const response = await fetch(route, { credentials: "include", cache: "no-store" });
    if (!response.ok || response.redirected || !response.headers.get("content-type")?.includes("text/html")) return;
    const html = await response.clone().text();
    const document = new DOMParser().parseFromString(html, "text/html");
    document.querySelectorAll<HTMLScriptElement | HTMLLinkElement>("script[src], link[href]").forEach((element) => {
      const value = element instanceof HTMLScriptElement ? element.src : element.href;
      const url = new URL(value, window.location.origin);
      if (url.origin === window.location.origin) assetUrls.add(url.href);
    });
    await pageCache.put(new Request(new URL(route, window.location.origin)), response);
  }));

  const assetCache = await caches.open(ASSET_CACHE);
  await Promise.allSettled([...assetUrls].map(async (url) => {
    const request = new Request(url, { credentials: "include" });
    if (await assetCache.match(request)) return;
    const response = await fetch(request);
    if (response.ok) await assetCache.put(request, response);
  }));
}

async function warmOfflineRouteFrames() {
  if (!("caches" in window) || !navigator.onLine || window.self !== window.top) return;
  const cache = await caches.open(ASSET_CACHE);
  const readyKey = new Request(new URL(`/__offline-ready-${CACHE_VERSION}`, window.location.origin));
  if (await cache.match(readyKey)) return;

  for (const route of OFFLINE_ROUTES) {
    await new Promise<void>((resolve) => {
      const frame = document.createElement("iframe");
      const timeout = window.setTimeout(finish, 12_000);
      function finish() {
        window.clearTimeout(timeout);
        window.removeEventListener("message", handleMessage);
        frame.remove();
        resolve();
      }
      function handleMessage(event: MessageEvent) {
        if (event.origin !== window.location.origin
          || event.data?.type !== "CAMPUS_RURAL_OFFLINE_ROUTE_READY"
          || event.data?.path !== route) return;
        window.setTimeout(finish, 500);
      }
      window.addEventListener("message", handleMessage);
      frame.src = `${route}?offline-warmup=1`;
      frame.title = "";
      frame.tabIndex = -1;
      frame.setAttribute("aria-hidden", "true");
      frame.className = "fixed size-px border-0 opacity-0 pointer-events-none";
      document.body.appendChild(frame);
    });
  }
  await cache.put(readyKey, new Response(new Date().toISOString()));
}

export function PwaRegister() {
  const [offline, setOffline] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") {
      if ("serviceWorker" in navigator) {
        void navigator.serviceWorker.getRegistrations()
          .then((registrations) => Promise.all(registrations.map((registration) => registration.unregister())));
      }
      if ("caches" in window) {
        void caches.keys()
          .then((keys) => Promise.all(keys.filter((key) => key.startsWith("campus-rural-")).map((key) => caches.delete(key))));
      }
      return;
    }
    const warmupFrame = new URLSearchParams(window.location.search).has("offline-warmup");
    if (warmupFrame) {
      window.parent.postMessage({
        type: "CAMPUS_RURAL_OFFLINE_ROUTE_READY",
        path: window.location.pathname,
      }, window.location.origin);
      return;
    }
    const updateConnection = () => setOffline(!navigator.onLine);
    const initialTimer = window.setTimeout(updateConnection, 0);
    const warmCache = () => {
      if (!("serviceWorker" in navigator) || !navigator.onLine) return;
      OFFLINE_ROUTES.forEach((route) => router.prefetch(route));
      void warmOfflineRoutes();
      void warmOfflineRouteFrames();
      void navigator.serviceWorker.ready.then((registration) => {
        registration.active?.postMessage({ type: "WARM_OFFLINE_CACHE" });
      });
    };
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" })
        .then((registration) => registration.update())
        .then(warmCache)
        .catch(() => undefined);
    }
    const handleOnline = () => {
      updateConnection();
      warmCache();
    };
    const handleOffline = () => updateConnection();
    const handleOfflineNavigation = (event: MouseEvent) => {
      if (navigator.onLine || event.defaultPrevented || event.button !== 0) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest<HTMLAnchorElement>("a[href]");
      if (!anchor || anchor.target || anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin || !url.pathname.startsWith("/app")) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      window.location.assign(url.href);
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    document.addEventListener("click", handleOfflineNavigation, true);
    return () => {
      window.clearTimeout(initialTimer);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      document.removeEventListener("click", handleOfflineNavigation, true);
    };
  }, [router]);

  if (!offline) return null;
  return <div role="status" className="fixed left-1/2 top-[4.5rem] z-[60] flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-amber-500/35 bg-amber-950/95 px-4 py-2 text-xs font-medium text-amber-100 shadow-xl backdrop-blur lg:top-4">
    <CloudOff className="size-4" />
    Modo offline · última sincronização
  </div>;
}
