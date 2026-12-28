import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync } from "@/wasm/eincryptor_core";
import {
  createEngine,
  markWasmReady,
  type EincryptorEngine,
} from "@/lib/wasm-shared";

let serverEngine: EincryptorEngine | null = null;

export function getServerEngine(): EincryptorEngine {
  if (!serverEngine) {
    const wasmPath = path.join(
      process.cwd(),
      "src",
      "wasm",
      "eincryptor_core_bg.wasm"
    );
    const bytes = readFileSync(wasmPath);
    initSync({ module: bytes });
    markWasmReady();
    serverEngine = createEngine();
  }
  return serverEngine;
}
