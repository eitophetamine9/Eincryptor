import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";

export default defineConfig({
  resolve: {
    alias: {
      "@/lib/wasm-server": fileURLToPath(
        new URL("./src/lib/wasm-server-worker.ts", import.meta.url)
      ),
      "@/lib/board-store": fileURLToPath(
        new URL("./src/lib/board-store-worker.ts", import.meta.url)
      ),
    },
  },
  plugins: [
    vinext(),
    cloudflare({
      viteEnvironment: {
        name: "rsc",
        childEnvironments: ["ssr"],
      },
    }),
  ],
});
