import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { z } from "zod";

const ManifestSchema = z.object({
  id: z.literal("/"),
  name: z.string().min(1),
  short_name: z.string().min(1),
  start_url: z.literal("/"),
  display: z.literal("standalone"),
  background_color: z.literal("#000000"),
  theme_color: z.literal("#000000"),
  icons: z
    .array(
      z.object({
        src: z.string().startsWith("/"),
        sizes: z.string().min(1),
        type: z.string().min(1),
        purpose: z.string().min(1),
      })
    )
    .min(3),
});

function readPngMeta(filePath: string): {
  width: number;
  height: number;
  colorType: number;
  topLeftAlpha: number;
} {
  const buf = readFileSync(filePath);
  const sig = buf.subarray(0, 8);
  expect(sig.equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))).toBe(true);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const colorType = buf[25] ?? 0;

  const idatParts: Buffer[] = [];
  let offset = 8;
  while (offset + 8 <= buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.subarray(offset + 4, offset + 8).toString("ascii");
    if (type === "IDAT") {
      idatParts.push(buf.subarray(offset + 8, offset + 8 + length));
    }
    offset += 12 + length;
  }

  const inflated = inflateSync(Buffer.concat(idatParts));
  const topLeftAlpha = inflated[4] ?? 255;

  return { width, height, colorType, topLeftAlpha };
}

function createSwHarness(options?: { quotaExceeded?: boolean }) {
  const cacheMap = new Map<string, Response>();
  const deletedCaches: string[] = [];
  const listeners = new Map<string, ((event: unknown) => void)[]>();
  const waitUntilPromises: Promise<unknown>[] = [];

  const mockCache = {
    addAll: async (urls: string[]) => {
      for (const url of urls) {
        const resp = await mockFetch(url);
        cacheMap.set(url, resp);
      }
    },
    put: async (key: string | Request, value: Response) => {
      if (options?.quotaExceeded) {
        throw new Error("QuotaExceededError");
      }
      if (value.status === 206) {
        throw new TypeError("Partial response (status code 206) is unsupported");
      }
      const keyStr = typeof key === "string" ? key : new URL(key.url).pathname;
      cacheMap.set(keyStr, value);
    },
    match: async (
      req: string | Request,
      matchOptions?: { ignoreSearch?: boolean }
    ) => {
      const rawUrl = typeof req === "string" ? req : req.url;
      const parsed = new URL(rawUrl, "http://localhost:3000");
      const lookupKey = matchOptions?.ignoreSearch
        ? parsed.pathname
        : `${parsed.pathname}${parsed.search}`;
      return cacheMap.get(lookupKey);
    },
  };

  let offline = false;
  let nextResponseStatus = 200;

  async function mockFetch(input: string | Request): Promise<Response> {
    if (offline) {
      throw new TypeError("Failed to fetch");
    }
    const rawUrl = typeof input === "string" ? input : input.url;
    const pathname = new URL(rawUrl, "http://localhost:3000").pathname;

    let body = "asset-bytes";
    if (pathname === "/") {
      body =
        '<html><head><link rel="stylesheet" href="/_next/static/css/102ad61f078de9ee.css"><link rel="stylesheet" href="/_next/static/css/BcQ7t_sq.css"></head>' +
        '<script src="/_next/static/chunks/BkQS62ob.js"></script>' +
        '<script src="/_next/static/chunks/B-VGUzjG.js"></script>' +
        '<script src="/_next/static/chunks/main-app.js"></script>' +
        '<script src="/_next/static/development/_buildManifest.js"></script>' +
        '<script>self.__next_f.push([1,"\\\"/_next/static/media/eincryptor_core_bg.BvIhI30O.wasm\\\""])</script></html>';
    } else if (pathname === "/_next/static/css/102ad61f078de9ee.css") {
      body =
        'body { src: url("/_next/static/media/0aa834ed78bf6d07-s.woff2"), url("/_next/static/media/586e57b3d60ee73a-s.p.woff2"); }';
    } else if (pathname === "/_next/static/css/BcQ7t_sq.css") {
      body =
        'body { src: url("/_next/static/_vinext_fonts/inter-9df0d028785c/inter-8db98500.woff2"); }';
    }

    const resp = new Response(body, { status: nextResponseStatus });
    Object.defineProperty(resp, "type", { value: "basic" });
    return resp;
  }

  const sandbox = {
    self: {
      location: { origin: "http://localhost:3000" },
      addEventListener: (name: string, fn: (event: unknown) => void) => {
        const list = listeners.get(name) ?? [];
        list.push(fn);
        listeners.set(name, list);
      },
      skipWaiting: () => Promise.resolve(),
      clients: { claim: () => Promise.resolve() },
    },
    caches: {
      open: async () => mockCache,
      match: mockCache.match,
      keys: async () => ["eincryptor-shell-v3", "eincryptor-shell-v4"],
      delete: async (name: string) => {
        deletedCaches.push(name);
        return true;
      },
    },
    fetch: mockFetch,
    URL,
    Response,
    Request,
    Set,
    Array,
    Promise,
  };

  const swCode = readFileSync(
    path.join(process.cwd(), "public", "sw.js"),
    "utf8"
  );
  vm.runInNewContext(swCode, sandbox);

  return {
    cacheMap,
    deletedCaches,
    waitUntilPromises,
    setOffline: (value: boolean) => {
      offline = value;
    },
    setNextStatus: (status: number) => {
      nextResponseStatus = status;
    },
    dispatchLifecycle: async (name: "install" | "activate") => {
      const fns = listeners.get(name) ?? [];
      for (const fn of fns) {
        let pending: Promise<unknown> = Promise.resolve();
        fn({
          waitUntil: (p: Promise<unknown>) => {
            pending = p;
          },
        });
        await pending;
      }
    },
    dispatchMessage: async (data: unknown) => {
      const fns = listeners.get("message") ?? [];
      const pending: Promise<unknown>[] = [];
      for (const fn of fns) {
        fn({
          data,
          waitUntil: (p: Promise<unknown>) => {
            pending.push(p);
          },
        });
      }
      await Promise.all(pending);
    },
    dispatchFetch: async (request: Request): Promise<Response | undefined> => {
      const fns = listeners.get("fetch") ?? [];
      let responsePromise: Promise<Response> | undefined;
      for (const fn of fns) {
        fn({
          request,
          respondWith: (p: Promise<Response>) => {
            responsePromise = p;
          },
          waitUntil: (p: Promise<unknown>) => {
            waitUntilPromises.push(p);
          },
        });
      }
      const res = responsePromise ? await responsePromise : undefined;
      await Promise.all(waitUntilPromises);
      return res;
    },
  };
}

describe("PWA manifest, icons, and offline service worker", () => {
  const publicDir = path.join(process.cwd(), "public");

  it("provides transparent RGBA PNG icons, maskable/apple icons, SVG, and favicon.ico", () => {
    const raw = readFileSync(path.join(publicDir, "manifest.json"), "utf8");
    const parsed = ManifestSchema.parse(JSON.parse(raw));

    const png64 = parsed.icons.find((i) => i.sizes === "64x64" && i.type === "image/png");
    const png192 = parsed.icons.find((i) => i.sizes === "192x192" && i.type === "image/png");
    const png512 = parsed.icons.find((i) => i.sizes === "512x512" && i.purpose === "any");
    const maskable = parsed.icons.find((i) => i.sizes === "512x512" && i.purpose === "maskable");

    expect(png64).toBeDefined();
    expect(png192).toBeDefined();
    expect(png512).toBeDefined();
    expect(maskable).toBeDefined();

    for (const icon of parsed.icons) {
      const iconPath = path.join(publicDir, icon.src.replace(/^\//, ""));
      expect(existsSync(iconPath)).toBe(true);
    }

    expect(readPngMeta(path.join(publicDir, "icons", "icon-16.png"))).toEqual({
      width: 16,
      height: 16,
      colorType: 6,
      topLeftAlpha: 0,
    });
    expect(readPngMeta(path.join(publicDir, "icons", "icon-32.png"))).toEqual({
      width: 32,
      height: 32,
      colorType: 6,
      topLeftAlpha: 0,
    });
    expect(readPngMeta(path.join(publicDir, "icons", "icon-64.png"))).toEqual({
      width: 64,
      height: 64,
      colorType: 6,
      topLeftAlpha: 0,
    });
    expect(readPngMeta(path.join(publicDir, "icons", "icon-192.png"))).toEqual({
      width: 192,
      height: 192,
      colorType: 6,
      topLeftAlpha: 0,
    });
    expect(readPngMeta(path.join(publicDir, "icons", "icon-512.png"))).toEqual({
      width: 512,
      height: 512,
      colorType: 6,
      topLeftAlpha: 0,
    });
    expect(readPngMeta(path.join(publicDir, "icons", "icon-maskable-512.png"))).toEqual({
      width: 512,
      height: 512,
      colorType: 6,
      topLeftAlpha: 255,
    });
    expect(readPngMeta(path.join(publicDir, "icons", "apple-touch-icon.png"))).toEqual({
      width: 180,
      height: 180,
      colorType: 6,
      topLeftAlpha: 255,
    });

    const ico = readFileSync(path.join(publicDir, "favicon.ico"));
    expect(ico.readUInt16LE(0)).toBe(0);
    expect(ico.readUInt16LE(2)).toBe(1);
    expect(ico.readUInt16LE(4)).toBe(2);
  });

  it("precaches shell, icons, favicon, WASM, hashed static chunks/fonts, evicts v3, bypasses /api/ and /audio/, and serves offline", async () => {
    const harness = createSwHarness();
    await harness.dispatchLifecycle("install");
    await harness.dispatchLifecycle("activate");

    expect(harness.deletedCaches).toEqual(["eincryptor-shell-v3"]);
    expect(harness.cacheMap.has("/")).toBe(true);
    expect(harness.cacheMap.has("/favicon.ico")).toBe(true);
    expect(harness.cacheMap.has("/icons/icon-512.png")).toBe(true);
    expect(harness.cacheMap.has("/icons/icon.svg")).toBe(true);
    expect(harness.cacheMap.has("/wasm/eincryptor_core_bg.wasm")).toBe(true);
    expect(harness.cacheMap.has("/_next/static/css/102ad61f078de9ee.css")).toBe(true);
    expect(harness.cacheMap.has("/_next/static/css/BcQ7t_sq.css")).toBe(true);
    expect(harness.cacheMap.has("/_next/static/chunks/BkQS62ob.js")).toBe(true);
    expect(harness.cacheMap.has("/_next/static/chunks/B-VGUzjG.js")).toBe(true);
    expect(harness.cacheMap.has("/_next/static/media/eincryptor_core_bg.BvIhI30O.wasm")).toBe(true);
    expect(harness.cacheMap.has("/_next/static/media/0aa834ed78bf6d07-s.woff2")).toBe(true);
    expect(harness.cacheMap.has("/_next/static/media/586e57b3d60ee73a-s.p.woff2")).toBe(true);
    expect(
      harness.cacheMap.has("/_next/static/_vinext_fonts/inter-9df0d028785c/inter-8db98500.woff2")
    ).toBe(true);
    expect(harness.cacheMap.has("/_next/static/chunks/main-app.js")).toBe(false);
    expect(harness.cacheMap.has("/_next/static/development/_buildManifest.js")).toBe(false);
    expect(
      Array.from(harness.cacheMap.keys()).some((key) => key.endsWith("\\"))
    ).toBe(false);

    await harness.dispatchMessage({
      type: "CACHE_ASSETS",
      urls: [
        "/_next/static/chunks/255-7494a9ede854e6b1.js?dpl=cf1",
        "/_next/static/chunks/webpack.js",
        "/_next/static/chunks/main-app.js",
      ],
    });
    expect(harness.cacheMap.has("/_next/static/chunks/255-7494a9ede854e6b1.js")).toBe(true);
    expect(harness.cacheMap.has("/_next/static/chunks/webpack.js")).toBe(false);

    harness.setOffline(true);

    const faviconResp = await harness.dispatchFetch(
      new Request("http://localhost:3000/favicon.ico?v=1")
    );
    expect(faviconResp?.status).toBe(200);

    const wasmResp = await harness.dispatchFetch(
      new Request("http://localhost:3000/wasm/eincryptor_core_bg.wasm?v=1")
    );
    expect(wasmResp?.status).toBe(200);

    const viteChunkResp = await harness.dispatchFetch(
      new Request("http://localhost:3000/_next/static/chunks/BkQS62ob.js")
    );
    expect(viteChunkResp?.status).toBe(200);

    const nextCssResp = await harness.dispatchFetch(
      new Request("http://localhost:3000/_next/static/css/102ad61f078de9ee.css")
    );
    expect(nextCssResp?.status).toBe(200);

    const queryHashedResp = await harness.dispatchFetch(
      new Request("http://localhost:3000/_next/static/chunks/255-7494a9ede854e6b1.js?dpl=cf1")
    );
    expect(queryHashedResp?.status).toBe(200);

    const unhashedDevChunk = await harness.dispatchFetch(
      new Request("http://localhost:3000/_next/static/chunks/app/page.js")
    );
    expect(unhashedDevChunk).toBeUndefined();

    const unhashedMainApp = await harness.dispatchFetch(
      new Request("http://localhost:3000/_next/static/chunks/main-app.js")
    );
    expect(unhashedMainApp).toBeUndefined();

    const devManifest = await harness.dispatchFetch(
      new Request("http://localhost:3000/_next/static/development/_buildManifest.js")
    );
    expect(devManifest).toBeUndefined();

    const missResp = await harness.dispatchFetch(
      new Request("http://localhost:3000/_next/static/chunks/missing-deadbeef.js")
    );
    expect(missResp?.type).toBe("error");

    const apiResp = await harness.dispatchFetch(
      new Request("http://localhost:3000/api/grade")
    );
    expect(apiResp).toBeUndefined();

    const audioResp = await harness.dispatchFetch(
      new Request("http://localhost:3000/audio/detective-noir.mp3")
    );
    expect(audioResp).toBeUndefined();
  });

  it("skips caching HTTP 206 responses and absorbs QuotaExceededError via event.waitUntil", async () => {
    const harness206 = createSwHarness();
    harness206.setNextStatus(206);
    const resp206 = await harness206.dispatchFetch(
      new Request("http://localhost:3000/_next/static/chunks/partial-1234abcd.js")
    );
    expect(resp206?.status).toBe(206);
    expect(harness206.cacheMap.has("/_next/static/chunks/partial-1234abcd.js")).toBe(false);

    const harnessQuota = createSwHarness({ quotaExceeded: true });
    const respOk = await harnessQuota.dispatchFetch(
      new Request("http://localhost:3000/_next/static/chunks/fresh-1234abcd.js")
    );
    expect(respOk?.status).toBe(200);
    expect(harnessQuota.waitUntilPromises.length).toBeGreaterThan(0);
  });
});
