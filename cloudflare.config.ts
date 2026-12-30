import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "eincryptor",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-28",
    compatibilityFlags: ["nodejs_compat"],
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: [
        "/*",
        "!/_next/static/*",
        "!/*/_next/static/*",
        "!/assets/*",
        "!/icons/*",
        "!/audio/*",
        "!/wasm/*",
        "!/favicon.ico",
        "!/manifest.json",
        "!/sw.js",
      ],
    },
    env: {
      ASSETS: bindings.assets(),
      DB: bindings.d1({
        id: "d7a1c78d-1708-41e0-9d2b-37be8cf63710",
        name: "eincryptor-board",
      }),
    },
  }),
});
