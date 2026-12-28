const CACHE_NAME = "eincryptor-shell-v4";
const HEX_HASHED_FILE_PATTERN =
  /(?:^|[.-])[0-9a-f]{8,}(?:-[a-z0-9]+)?(?:\.[a-z0-9]+)+$/i;
const VITE_HASHED_FILE_PATTERN =
  /(?:^|[.-])(?=[A-Za-z0-9_-]{8}\.)(?=[A-Za-z0-9_-]*[0-9A-Z])[A-Za-z0-9_-]{8}\.(?:js|mjs|css|wasm|woff2?)$/;
const PRECACHE_URLS = [
  "/",
  "/favicon.ico",
  "/manifest.json",
  "/wasm/eincryptor_core_bg.wasm",
  "/icons/icon-16.png",
  "/icons/icon-32.png",
  "/icons/icon-64.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
  "/icons/icon.svg",
];

function normalizeAssetPath(rawPath) {
  const clean = rawPath.split(/[?#]/)[0];
  return clean || "";
}

function isHashedStaticAsset(rawPath) {
  const pathname = normalizeAssetPath(rawPath);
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

function isCacheableResponse(response) {
  return Boolean(response && response.status === 200 && response.type === "basic");
}

function safeCachePut(key, response) {
  return caches
    .open(CACHE_NAME)
    .then((cache) => cache.put(key, response))
    .catch(() => {});
}

function extractStaticUrls(text) {
  const found = new Set();
  const matches = text.match(/\/(?:_next\/static|assets)\/[^\s"'()<>\\]+/g);
  if (matches) {
    for (const match of matches) {
      if (isHashedStaticAsset(match)) {
        found.add(normalizeAssetPath(match));
      }
    }
  }
  return Array.from(found);
}

async function precacheShellAndNextAssets() {
  const cache = await caches.open(CACHE_NAME);
  await cache.addAll(PRECACHE_URLS);

  const shellResponse = await cache.match("/");
  if (!shellResponse) {
    return;
  }

  const html = await shellResponse.clone().text();
  const assetUrls = extractStaticUrls(html);
  const fontUrls = new Set();

  for (const url of assetUrls) {
    try {
      const resp = await fetch(url);
      if (isCacheableResponse(resp)) {
        await cache.put(url, resp.clone());
        if (url.endsWith(".css")) {
          const cssText = await resp.text();
          for (const fontUrl of extractStaticUrls(cssText)) {
            fontUrls.add(fontUrl);
          }
        }
      }
    } catch {
      continue;
    }
  }

  for (const fontUrl of fontUrls) {
    try {
      const resp = await fetch(fontUrl);
      if (isCacheableResponse(resp)) {
        await cache.put(fontUrl, resp);
      }
    } catch {
      continue;
    }
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    precacheShellAndNextAssets()
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "CACHE_ASSETS" || !Array.isArray(data.urls)) {
    return;
  }
  const urls = Array.from(
    new Set(
      data.urls
        .filter((item) => typeof item === "string" && isHashedStaticAsset(item))
        .map((item) => normalizeAssetPath(item))
    )
  );
  if (urls.length === 0) {
    return;
  }
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.all(
          urls.map((url) =>
            cache.match(url).then((existing) => {
              if (existing) {
                return;
              }
              return fetch(url)
                .then((resp) => {
                  if (isCacheableResponse(resp)) {
                    return cache.put(url, resp);
                  }
                })
                .catch(() => {});
            })
          )
        )
      )
      .catch(() => {})
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);
  if (
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/audio/")
  ) {
    return;
  }

  const isNonHashedPrecache =
    url.pathname.startsWith("/wasm/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/favicon.ico" ||
    url.pathname === "/manifest.json";

  const isHashedStatic = isHashedStaticAsset(url.pathname);

  if (isNonHashedPrecache || isHashedStatic) {
    event.respondWith(
      caches
        .match(request, isNonHashedPrecache ? { ignoreSearch: true } : undefined)
        .then((cached) => {
          if (cached) {
            return cached;
          }
          return fetch(request)
            .then((response) => {
              if (isCacheableResponse(response)) {
                event.waitUntil(safeCachePut(request, response.clone()));
              }
              return response;
            })
            .catch(() => Response.error());
        })
    );
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (isCacheableResponse(response)) {
            const targetKey = url.pathname === "/" ? "/" : request;
            event.waitUntil(safeCachePut(targetKey, response.clone()));
          }
          return response;
        })
        .catch(() =>
          caches
            .match(request)
            .then((matched) => matched || caches.match("/"))
            .then((fallback) => fallback || Response.error())
        )
    );
  }
});
