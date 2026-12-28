import init from "@/wasm/eincryptor_core";
import {
  createEngine,
  markWasmReady,
  type EincryptorEngine,
} from "@/lib/wasm-shared";

let clientInitPromise: Promise<EincryptorEngine> | null = null;

export function getClientEngine(): Promise<EincryptorEngine> {
  if (!clientInitPromise) {
    clientInitPromise = init({
      module_or_path: "/wasm/eincryptor_core_bg.wasm",
    })
      .then(() => {
        markWasmReady();
        return createEngine();
      })
      .catch((err: unknown) => {
        clientInitPromise = null;
        throw err;
      });
  }
  return clientInitPromise;
}
