"use client";

import { useEffect, useState } from "react";

export interface PwaStatus {
  readonly isOffline: boolean;
  readonly swRegistered: boolean;
}

function collectLoadedStaticAssetPaths(): string[] {
  if (typeof performance === "undefined" || !performance.getEntriesByType) {
    return [];
  }
  const paths = new Set<string>();
  const origin = window.location.origin;
  for (const entry of performance.getEntriesByType("resource")) {
    if (entry.name.startsWith(`${origin}/_next/static/`)) {
      paths.add(entry.name.slice(origin.length));
    }
  }
  return Array.from(paths);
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
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then((registration) => {
          if (active) {
            setSwRegistered(true);
          }
          const worker = registration.active ?? registration.installing ?? registration.waiting;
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
