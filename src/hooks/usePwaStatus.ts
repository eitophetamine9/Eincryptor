"use client";

import { useEffect, useState } from "react";

export interface PwaStatus {
  readonly isOffline: boolean;
  readonly swRegistered: boolean;
}

const HEX_HASHED_FILE_PATTERN =
  /(?:^|[.-])[0-9a-f]{8,}(?:-[a-z0-9]+)?(?:\.[a-z0-9]+)+$/i;
const VITE_HASHED_FILE_PATTERN =
  /(?:^|[.-])(?=[A-Za-z0-9_-]{8}\.)(?=[A-Za-z0-9_-]*[0-9A-Z])[A-Za-z0-9_-]{8}\.(?:js|mjs|css|wasm|woff2?)$/;

function isHashedStaticAsset(pathname: string): boolean {
  if (
    !pathname.startsWith("/_next/static/") &&
    !pathname.startsWith("/assets/")
  ) {
    return false;
  }
  if (pathname.startsWith("/_next/static/development/")) {
    return false;
  }
  const filename = pathname.slice(pathname.lastIndexOf("/") + 1);
  if (!filename) {
    return false;
  }
  return (
    HEX_HASHED_FILE_PATTERN.test(filename) ||
    VITE_HASHED_FILE_PATTERN.test(filename)
  );
}

function collectLoadedStaticAssetPaths(): string[] {
  if (typeof performance === "undefined" || !performance.getEntriesByType) {
    return [];
  }
  const paths = new Set<string>();
  const origin = window.location.origin;
  for (const entry of performance.getEntriesByType("resource")) {
    if (!entry.name.startsWith(origin)) {
      continue;
    }
    let pathname: string;
    try {
      pathname = new URL(entry.name).pathname;
    } catch {
      continue;
    }
    if (isHashedStaticAsset(pathname)) {
      paths.add(pathname);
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
