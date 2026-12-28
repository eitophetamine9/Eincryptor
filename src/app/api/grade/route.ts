import { NextResponse } from "next/server";
import { callGroqJsonGrader } from "@/lib/groq-client";
import {
  buildHardenedMessages,
  buildRefusalVerdict,
  isPreFlightInScope,
  validateGroqVerdictJson,
} from "@/lib/prompt-guard";
import { checkRateLimit } from "@/lib/rate-limit";
import { getServerEngine } from "@/lib/wasm-server";
import { GradeRequestSchema } from "@/types/grader";

export const runtime = "nodejs";

const MAX_BODY_BYTES = 8192;

function getClientIdentifier(request: Request): string {
  const platformIp =
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-vercel-forwarded-for") ??
    request.headers.get("x-real-ip");
  if (platformIp) {
    const cleaned = platformIp.split(",")[0]?.trim().slice(0, 64);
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
    const rightmost = parts[parts.length - 1]?.slice(0, 64);
    if (rightmost) {
      return rightmost;
    }
  }
  return "local";
}

type ReadBodyOutcome =
  | { readonly ok: true; readonly text: string }
  | { readonly ok: false; readonly status: 400 | 413; readonly error: string };

async function readBoundedBody(request: Request): Promise<ReadBodyOutcome> {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredBytes = Number(contentLengthHeader);
    if (Number.isFinite(declaredBytes) && declaredBytes > MAX_BODY_BYTES) {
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
      if (totalBytes > MAX_BODY_BYTES) {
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

  return {
    ok: true,
    text: new TextDecoder("utf-8").decode(combined),
  };
}

export async function POST(request: Request): Promise<Response> {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.startsWith("application/json")) {
    return NextResponse.json(
      { error: "Content-Type must be application/json." },
      { status: 415 }
    );
  }

  const clientKey = getClientIdentifier(request);
  const limit = checkRateLimit(clientKey);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait before grading another puzzle." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  const bodyOutcome = await readBoundedBody(request);
  if (!bodyOutcome.ok) {
    return NextResponse.json(
      { error: bodyOutcome.error },
      { status: bodyOutcome.status }
    );
  }

  let rawJson: unknown;
  try {
    rawJson = JSON.parse(bodyOutcome.text);
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const parsedRequest = GradeRequestSchema.safeParse(rawJson);
  if (!parsedRequest.success) {
    const issueMessage =
      parsedRequest.error.issues[0]?.message ?? "Invalid puzzle submission.";
    return NextResponse.json({ error: issueMessage }, { status: 400 });
  }

  const submission = parsedRequest.data;
  const engine = getServerEngine();
  const solvabilityResult = engine.verifyPuzzleSolvability(
    submission.prompt,
    submission.cipher,
    submission.answer
  );

  if (!solvabilityResult.ok) {
    return NextResponse.json(
      { error: "Deterministic WASM solvability verification failed." },
      { status: 500 }
    );
  }

  const solvability = solvabilityResult.value;

  if (!isPreFlightInScope(submission.prompt, submission.answer)) {
    return NextResponse.json(
      {
        solvability,
        verdict: buildRefusalVerdict(),
      },
      { status: 200 }
    );
  }

  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        solvability,
        error:
          "AI fairness grading requires GROQ_API_KEY on the server. Deterministic WASM solvability completed above.",
      },
      { status: 503 }
    );
  }

  try {
    const messages = buildHardenedMessages(submission, solvability);
    const rawCompletion = await callGroqJsonGrader(messages, apiKey);
    const verdict = validateGroqVerdictJson(rawCompletion);
    return NextResponse.json({ solvability, verdict }, { status: 200 });
  } catch {
    return NextResponse.json(
      {
        solvability,
        error:
          "AI grader could not produce a valid evaluation. Deterministic WASM proof is shown above.",
      },
      { status: 502 }
    );
  }
}
