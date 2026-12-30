import { BOARD_URL_MAX } from "@/types/board";

const CONTROL_CHAR_PATTERN = /[\p{Cc}\p{Cf}]/u;
const IPV4_PATTERN = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const DNS_LABEL_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const DNS_TLD_PATTERN = /^(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/;
const BLOCKED_HOST_TLDS = new Set([
  "localhost",
  "local",
  "internal",
  "arpa",
  "lan",
  "corp",
  "intranet",
]);

export type SafeUrlValidation =
  | { readonly ok: true; readonly url: string }
  | { readonly ok: false; readonly error: string };

export function validateSafeHttpsUrl(raw: string): SafeUrlValidation {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: "Starting URL cannot be empty." };
  }
  if (trimmed.length > BOARD_URL_MAX) {
    return {
      ok: false,
      error: `Starting URL must be at most ${BOARD_URL_MAX} characters.`,
    };
  }
  if (CONTROL_CHAR_PATTERN.test(trimmed)) {
    return {
      ok: false,
      error: "Starting URL contains disallowed control characters.",
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      error: "Starting URL must be a valid https:// address.",
    };
  }

  if (parsed.protocol !== "https:") {
    return {
      ok: false,
      error: "Starting URL must use the https:// scheme.",
    };
  }

  if (parsed.username || parsed.password) {
    return {
      ok: false,
      error: "Starting URL must not include embedded credentials.",
    };
  }

  if (parsed.port !== "" && parsed.port !== "443") {
    return {
      ok: false,
      error: "Starting URL must use the standard HTTPS port.",
    };
  }

  const rawHost = parsed.hostname.toLowerCase();
  if (
    rawHost.length === 0 ||
    rawHost.startsWith(".") ||
    rawHost.endsWith("..") ||
    rawHost.startsWith("[") ||
    rawHost.endsWith("]") ||
    rawHost.includes(":")
  ) {
    return {
      ok: false,
      error: "Starting URL must use a valid public domain name.",
    };
  }

  const host = rawHost.endsWith(".") ? rawHost.slice(0, -1) : rawHost;
  if (host.length === 0 || host.length > 253 || IPV4_PATTERN.test(host)) {
    return {
      ok: false,
      error: "Starting URL must use a public domain name, not an IP address.",
    };
  }

  const labels = host.split(".");
  if (labels.length < 2) {
    return {
      ok: false,
      error: "Starting URL must use a public fully-qualified domain.",
    };
  }

  for (const label of labels) {
    if (!DNS_LABEL_PATTERN.test(label)) {
      return {
        ok: false,
        error: "Starting URL hostname contains invalid DNS labels.",
      };
    }
  }

  const tld = labels[labels.length - 1] ?? "";
  if (!DNS_TLD_PATTERN.test(tld)) {
    return {
      ok: false,
      error: "Starting URL must end with a valid public top-level domain.",
    };
  }

  if (host === "localhost" || BLOCKED_HOST_TLDS.has(tld)) {
    return {
      ok: false,
      error: "Starting URL cannot target localhost or local network domains.",
    };
  }

  parsed.hostname = host;
  const normalized = parsed.toString();
  if (normalized.length > BOARD_URL_MAX) {
    return {
      ok: false,
      error: `Starting URL must be at most ${BOARD_URL_MAX} characters.`,
    };
  }

  return { ok: true, url: normalized };
}
