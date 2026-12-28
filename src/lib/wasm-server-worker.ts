import wasmModule from "@/wasm/eincryptor_core_bg.wasm";
import { initSync } from "@/wasm/eincryptor_core";
import {
  createEngine,
  markWasmReady,
  type EincryptorEngine,
} from "@/lib/wasm-shared";

let serverEngine: EincryptorEngine | null = null;

export function getServerEngine(): EincryptorEngine {
  if (!serverEngine) {
    initSync({ module: wasmModule });
    markWasmReady();
    serverEngine = createEngine();
  }
  return serverEngine;
}
