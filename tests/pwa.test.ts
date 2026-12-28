import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "zod";

const ManifestSchema = z.object({
  name: z.string().min(1),
  short_name: z.string().min(1),
  start_url: z.literal("/"),
  display: z.literal("standalone"),
  background_color: z.literal("#000000"),
  theme_color: z.literal("#000000"),
  icons: z.array(
    z.object({
      src: z.string().startsWith("/"),
      type: z.string().min(1),
    })
  ).min(1),
});

describe("PWA manifest and offline service worker", () => {
  const publicDir = path.join(process.cwd(), "public");

  it("provides a valid obsidian web manifest with existing icon files", () => {
    const raw = readFileSync(path.join(publicDir, "manifest.json"), "utf8");
    const parsed = ManifestSchema.parse(JSON.parse(raw));
    for (const icon of parsed.icons) {
      const iconPath = path.join(publicDir, icon.src.replace(/^\//, ""));
      expect(existsSync(iconPath)).toBe(true);
    }
  });

  it("precaches the Rust/WASM binary for offline cipher decoding and bypasses /api/", () => {
    const sw = readFileSync(path.join(publicDir, "sw.js"), "utf8");
    expect(sw).toContain("/wasm/eincryptor_core_bg.wasm");
    expect(sw).toContain("/api/");
    expect(sw).toContain("request.method !== \"GET\"");
    expect(existsSync(path.join(publicDir, "wasm", "eincryptor_core_bg.wasm"))).toBe(true);
  });
});
