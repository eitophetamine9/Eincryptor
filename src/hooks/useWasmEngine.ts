"use client";

import { useEffect, useState } from "react";
import { getClientEngine } from "@/lib/wasm-client";
import type { EincryptorEngine } from "@/lib/wasm-shared";

export type WasmEngineState =
  | { readonly status: "loading" }
  | { readonly status: "ready"; readonly engine: EincryptorEngine }
  | { readonly status: "error"; readonly message: string };

export function useWasmEngine(): WasmEngineState {
  const [state, setState] = useState<WasmEngineState>({ status: "loading" });

  useEffect(() => {
    let active = true;
    getClientEngine()
      .then((engine) => {
        if (active) {
          setState({ status: "ready", engine });
        }
      })
      .catch((err: unknown) => {
        if (active) {
          const message =
            err instanceof Error ? err.message : "Failed to initialize WASM core";
          setState({ status: "error", message });
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return state;
}
