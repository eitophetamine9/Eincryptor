import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(currentDir, "..");
const crateDir = path.join(rootDir, "crates", "eincryptor-core");
const wasmOutDir = path.join(rootDir, "src", "wasm");
const publicWasmDir = path.join(rootDir, "public", "wasm");

execFileSync(
  "wasm-pack",
  ["build", crateDir, "--target", "web", "--out-dir", wasmOutDir, "--release"],
  { stdio: "inherit" }
);

const generatedGitignore = path.join(wasmOutDir, ".gitignore");
if (existsSync(generatedGitignore)) {
  rmSync(generatedGitignore);
}

mkdirSync(publicWasmDir, { recursive: true });
copyFileSync(
  path.join(wasmOutDir, "eincryptor_core_bg.wasm"),
  path.join(publicWasmDir, "eincryptor_core_bg.wasm")
);
