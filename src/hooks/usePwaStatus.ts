"use client";

import { useEffect, useState } from "react";

export interface PwaStatus {
  readonly isOffline: boolean;
  readonly swRegistered: boolean;
}

const HASHED_ASSET_PATTERN = /[.-][0-9a-f]{8,}\./i;

function collectLoadedStaticAssetPaths(): string[] {
  if (typeof performance === "undefined" || !performance.getEntriesByType) {
    return [];
  }
  const paths = new Set<string>();
  const origin = window.location.origin;
  for (const entry of performance.getEntriesByType("resource")) {
    const isNextStatic = entry.name.startsWith(`${origin}/_next/static/`);
    const isViteAsset = entry.name.startsWith(`${origin}/assets/`);
    if (isNextStatic || isViteAsset) {
      const pathname = entry.name.slice(origin.length);
      if (HASHED_ASSET_PATTERN.test(pathname)) {
        paths.add(pathname);
      }
    }
  }
  return Array.from(paths);
}

function purgeDevServiceWorkers(): void {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) =>
        Promise.all(registrations.map((reg) => reg.unregister()))
      )
      .catch(() => {});
  }
  if (typeof caches !== "undefined") {
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("eincryptor-shell-"))
            .map((key) => caches.delete(key))
        )
      )
      .catch(() => {});
  }
}

export function usePwaStatus(): PwaStatus {
  const [isOffline, setIsOffline] = useState<boolean>(false);
  const [swRegistered, setSwRegistered] = useState<boolean>(false);

  useEffect(() => {
    setIsOffline(!navigator.onLine);

    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    let active = true;
    const isProduction = process.env.NODE_ENV === "production";

    if (!isProduction) {
      purgeDevServiceWorkers();
    } else if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then((registration) => {
          if (active) {
            setSwRegistered(true);
          }
          const worker =
            registration.active ?? registration.installing ?? registration.waiting;
          const urls = collectLoadedStaticAssetPaths();
          if (worker && urls.length > 0) {
            worker.postMessage({ type: "CACHE_ASSETS", urls });
          }
        })
        .catch(() => {});
    }

    return () => {
      active = false;
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return { isOffline, swRegistered };
}
