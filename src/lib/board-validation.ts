import { timingSafeEqual } from "node:crypto";
import { isPreFlightInScope, normalizeForSecurityCheck } from "@/lib/prompt-guard";
import type { RateLimitResult } from "@/lib/rate-limit";
export {
  validateSafeHttpsUrl,
  type SafeUrlValidation,
} from "@/lib/safe-url";
import {
  BOARD_CODENAME_MAX,
  BOARD_HINT_MAX,
  BOARD_HOOK_MAX,
  BOARD_TITLE_MAX,
  type BoardCategory,
  type BoardDifficulty,
} from "@/types/board";

export const BOARD_POST_ID_PATTERN = /^[a-zA-Z0-9-]{4,64}$/;

const CONTROL_CHAR_PATTERN = /[\p{Cc}\p{Cf}]/gu;
const HEX_64_PATTERN = /^[0-9a-f]{64}$/i;

const MAX_SCOPED_CLIENTS = 1000;
const MAX_SCOPED_KEY_LENGTH = 160;

interface ScopedRateWindow {
  readonly count: number;
  readonly resetAt: number;
}

const scopedRateStore = new Map<string, ScopedRateWindow>();

export interface StarterDeadDropSeed {
  readonly id: string;
  readonly title: string;
  readonly codename: string;
  readonly category: BoardCategory;
  readonly difficulty: BoardDifficulty;
  readonly hook: string;
  readonly startingUrl: string | null;
  readonly cipherHint: string;
  readonly answer: string;
  readonly solveCount: number;
  readonly signalCount: number;
  readonly createdAt: string;
}

export function isValidBoardPostId(id: string): boolean {
  return BOARD_POST_ID_PATTERN.test(id);
}

export function isJsonContentType(request: Request): boolean {
  const header = request.headers.get("content-type");
  if (!header) {
    return false;
  }
  return header.split(";")[0]?.trim().toLowerCase() === "application/json";
}

export function normalizeAnswer(raw: string): string {
  return raw
    .normalize("NFKC")
    .replace(CONTROL_CHAR_PATTERN, "")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();
}

export async function hashBoardAnswer(
  postId: string,
  answer: string
): Promise<string> {
  const normalized = normalizeAnswer(answer);
  const payload = `eincryptor-board-v1:${postId}:${normalized}`;
  const bytes = new TextEncoder().encode(payload);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  if (!HEX_64_PATTERN.test(a) || !HEX_64_PATTERN.test(b)) {
    return false;
  }
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

export function generateAnonymousCodename(): string {
  const bytes = new Uint8Array(2);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0")
  )
    .join("")
    .toUpperCase();
  return `ANON-${hex}`;
}

export function sanitizeBoardField(raw: string, maxLen: number): string {
  return normalizeForSecurityCheck(raw)
    .replace(/[<>]/g, "")
    .trim()
    .slice(0, maxLen)
    .trim();
}

export function sanitizeSingleLineField(raw: string, maxLen: number): string {
  return sanitizeBoardField(raw.replace(/[\r\n\t]+/g, " "), maxLen)
    .replace(/\s+/g, " ")
    .trim();
}

export function isBoardPostInScope(
  title: string,
  hook: string,
  cipherHint: string | null,
  codename: string | null = null
): boolean {
  const rawPrimary = `${title}\n${hook}`;
  const rawSecondary = `${cipherHint ?? ""}\n${codename ?? ""}`;
  if (!isPreFlightInScope(rawPrimary, rawSecondary)) {
    return false;
  }

  const sanitizedTitle = sanitizeSingleLineField(title, BOARD_TITLE_MAX);
  const sanitizedHook = sanitizeBoardField(hook, BOARD_HOOK_MAX);
  const sanitizedHint = cipherHint
    ? sanitizeSingleLineField(cipherHint, BOARD_HINT_MAX)
    : "";
  const sanitizedCodename = codename
    ? sanitizeSingleLineField(codename, BOARD_CODENAME_MAX)
    : "";

  return isPreFlightInScope(
    `${sanitizedTitle}\n${sanitizedHook}`,
    `${sanitizedHint}\n${sanitizedCodename}`
  );
}

function evictScopedRateStore(now: number): void {
  if (scopedRateStore.size < MAX_SCOPED_CLIENTS) {
    return;
  }
  for (const [key, entry] of scopedRateStore.entries()) {
    if (entry.resetAt <= now) {
      scopedRateStore.delete(key);
    }
    if (scopedRateStore.size < MAX_SCOPED_CLIENTS) {
      return;
    }
  }
  while (scopedRateStore.size >= MAX_SCOPED_CLIENTS) {
    const oldestKey = scopedRateStore.keys().next().value;
    if (oldestKey === undefined) {
      break;
    }
    scopedRateStore.delete(oldestKey);
  }
}

export function checkScopedRateLimit(
  rawKey: string,
  maxRequests: number,
  windowMs: number,
  now: number = Date.now()
): RateLimitResult {
  const key = rawKey.trim().slice(0, MAX_SCOPED_KEY_LENGTH) || "local";
  const current = scopedRateStore.get(key);

  if (!current || current.resetAt <= now) {
    if (current) {
      scopedRateStore.delete(key);
    } else {
      evictScopedRateStore(now);
    }
    scopedRateStore.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (current.count >= maxRequests) {
    const remainingMs = Math.max(1000, current.resetAt - now);
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(remainingMs / 1000),
    };
  }

  scopedRateStore.delete(key);
  scopedRateStore.set(key, {
    count: current.count + 1,
    resetAt: current.resetAt,
  });
  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetScopedRateLimitStore(): void {
  scopedRateStore.clear();
}

export function getBoardClientIdentifier(request: Request): string {
  const platformIp =
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-vercel-forwarded-for") ??
    request.headers.get("x-real-ip");
  if (platformIp) {
    const cleaned = platformIp.split(",")[0]?.trim().slice(0, 45);
    if (cleaned) {
      return cleaned;
    }
  }
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    const rightmost = parts[parts.length - 1]?.slice(0, 45);
    if (rightmost) {
      return rightmost;
    }
  }
  return "local";
}

export type BoundedBodyOutcome =
  | { readonly ok: true; readonly text: string }
  | { readonly ok: false; readonly status: 400 | 413; readonly error: string };

export async function readBoundedBody(
  request: Request,
  maxBytes: number
): Promise<BoundedBodyOutcome> {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredBytes = Number(contentLengthHeader);
    if (Number.isFinite(declaredBytes) && declaredBytes > maxBytes) {
      return {
        ok: false,
        status: 413,
        error: "Request payload exceeds maximum allowed size.",
      };
    }
  }

  if (!request.body) {
    return { ok: true, text: "" };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      if (!value) {
        continue;
      }
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        return {
          ok: false,
          status: 413,
          error: "Request payload exceeds maximum allowed size.",
        };
      }
      chunks.push(value);
    }
  } catch {
    return {
      ok: false,
      status: 400,
      error: "Unable to read request body.",
    };
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(combined);
    return { ok: true, text };
  } catch {
    return {
      ok: false,
      status: 400,
      error: "Request body must be valid UTF-8.",
    };
  }
}

export const STARTER_DEAD_DROPS: readonly StarterDeadDropSeed[] = [
  {
    id: "seed-obsidian-caesar",
    title: "Obsidian Terminal Intercept #04",
    codename: "OBSIDIAN-04",
    category: "cipher",
    difficulty: "Novice",
    hook: "A decommissioned repeater printed one line before shutting down: PLGQLJKW UHODB. The operator scribbled 'three steps back along the Roman wheel' on the bezel.",
    startingUrl: null,
    cipherHint: "Caesar shift -3",
    answer: "MIDNIGHT RELAY",
    solveCount: 14,
    signalCount: 9,
    createdAt: "2026-12-26T18:00:00.000Z",
  },
  {
    id: "seed-uvb-spectrogram",
    title: "Ghost Beacon 4625 kHz Morse Burst",
    codename: "SIGNAL-76",
    category: "signal",
    difficulty: "Adept",
    hook: "Between carrier hum intervals on channel 4625 kHz, a clean CW pulse repeated: .--. .... .- -. - --- -- / ----- --... Decode the callsign and station number.",
    startingUrl: null,
    cipherHint: "ITU Morse code with slash word separator",
    answer: "PHANTOM 07",
    solveCount: 8,
    signalCount: 12,
    createdAt: "2026-12-27T11:30:00.000Z",
  },
  {
    id: "seed-vault-nonogram",
    title: "Sublevel Vault Three-Dial Constraint",
    codename: "ARCHIVIST-K",
    category: "logic",
    difficulty: "Adept",
    hook: "The vault plaque requires format LOCK-XYZ where X, Y, and Z are single digits summing to 15. Y is the largest single-digit odd square, and X is exactly twice Z. Recover the full vault code.",
    startingUrl: null,
    cipherHint: "Unique 3-digit constraint system prefixed with LOCK-",
    answer: "LOCK-492",
    solveCount: 6,
    signalCount: 7,
    createdAt: "2026-12-28T09:15:00.000Z",
  },
  {
    id: "seed-archive-header",
    title: "Recovered EXIF Comment Packet",
    codename: "NULL-TRACE",
    category: "osint",
    difficulty: "Cryptographer",
    hook: "An archived field photograph carried an anomalous X-Agent-Tag header value: VkFOQ0UtMDk=. Decode the padded ASCII payload to recover the handler ID.",
    startingUrl: null,
    cipherHint: "Standard Base64 ASCII encoding",
    answer: "VANCE-09",
    solveCount: 5,
    signalCount: 11,
    createdAt: "2026-12-29T16:45:00.000Z",
  },
];
