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
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) {
      return first;
    }
  }
  return request.headers.get("x-real-ip")?.trim() || "local";
}

export async function POST(request: Request): Promise<Response> {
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

  let rawBodyText: string;
  try {
    rawBodyText = await request.text();
  } catch {
    return NextResponse.json(
      { error: "Unable to read request body." },
      { status: 400 }
    );
  }

  if (Buffer.byteLength(rawBodyText, "utf8") > MAX_BODY_BYTES) {
    return NextResponse.json(
      { error: "Request payload exceeds maximum allowed size." },
      { status: 413 }
    );
  }

  let rawJson: unknown;
  try {
    rawJson = JSON.parse(rawBodyText);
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
