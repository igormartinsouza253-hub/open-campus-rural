"use client";

import { useEffect, useState } from "react";
import { CloudOff } from "lucide-react";
import { PWA_CACHE_PREFIX, PWA_CACHE_VERSION } from "@/lib/pwa-cache";

const CACHE_VERSION = PWA_CACHE_VERSION;
const ASSET_CACHE = `${PWA_CACHE_PREFIX}assets-${CACHE_VERSION}`;
const WARMUP_COOLDOWN_MS = 60 * 60 * 1000;

type NetworkInformationLike = { saveData?: boolean; effectiveType?: string; type?: string };

function shouldSkipHeavyWarmup() {
  const connection = (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
  if (!connection) return false;
  if (connection.saveData) return true;
  if (connection.type === "cellular") return true;
  return ["slow-2g", "2g", "3g"].includes(connection.effectiveType || "");
}

async function warmupAllowed() {
  if (!("caches" in window) || !navigator.onLine || shouldSkipHeavyWarmup()) return false;
  const cache = await caches.open(ASSET_CACHE);
  const stampKey = new Request(new URL(`/__offline-warmup-${CACHE_VERSION}`, window.location.origin));
  const last = await cache.match(stampKey);
  if (last) {
    const time = Date.parse(await last.text());
    if (Number.isFinite(time) && Date.now() - time < WARMUP_COOLDOWN_MS) return false;
  }
  await cache.put(stampKey, new Response(new Date().toISOString()));
  return true;
}

// Caminho único de warm-up: o service worker (mensagem WARM_OFFLINE_CACHE) busca e guarda rotas e assets.
async function warmOfflineCache() {
  if (!(await warmupAllowed())) return;
  if (!("serviceWorker" in navigator)) return;
  const registration = await navigator.serviceWorker.ready;
  registration.active?.postMessage({ type: "WARM_OFFLINE_CACHE" });
}

export function PwaRegister() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") {
      if ("serviceWorker" in navigator) {
        void navigator.serviceWorker.getRegistrations()
          .then((registrations) => Promise.all(registrations.map((registration) => registration.unregister())));
      }
      if ("caches" in window) {
        void caches.keys()
          .then((keys) => Promise.all(keys.filter((key) => key.startsWith(PWA_CACHE_PREFIX)).map((key) => caches.delete(key))));
      }
      return;
    }
    const updateConnection = () => setOffline(!navigator.onLine);
    const initialTimer = window.setTimeout(updateConnection, 0);
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register(`/sw.js?v=${CACHE_VERSION}`, { scope: "/", updateViaCache: "none" })
        .then((registration) => registration.update())
        .then(() => warmOfflineCache())
        .catch(() => undefined);
    }
    const handleOnline = () => {
      updateConnection();
      void warmOfflineCache().catch(() => undefined);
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
  }, []);

  if (!offline) return null;
  return <div role="status" className="fixed left-1/2 top-[4.5rem] z-[60] flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-amber-500/35 bg-amber-950/95 px-4 py-2 text-xs font-medium text-amber-100 shadow-xl backdrop-blur lg:top-4">
    <CloudOff className="size-4" />
    Modo offline · última sincronização
  </div>;
}
