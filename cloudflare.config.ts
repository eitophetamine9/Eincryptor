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
    },
  }),
});
