import { NextResponse } from "next/server";
import { getBoardStore } from "@/lib/board-store";
import {
  checkScopedRateLimit,
  getBoardClientIdentifier,
  isJsonContentType,
  isValidBoardPostId,
  normalizeAnswer,
  readBoundedBody,
} from "@/lib/board-validation";
import { BoardActionRequestSchema } from "@/types/board";

export const runtime = "nodejs";

const MAX_VERIFY_BODY_BYTES = 2048;
const BOARD_VERIFY_MAX_REQUESTS = 15;
const BOARD_SIGNAL_POST_MAX_REQUESTS = 1;
const RATE_WINDOW_MS = 60_000;

interface BoardVerifyRouteContext {
  readonly params: Promise<{ readonly id: string }>;
}

export async function POST(
  request: Request,
  context: BoardVerifyRouteContext
): Promise<Response> {
  const { id } = await context.params;
  if (!isValidBoardPostId(id)) {
    return NextResponse.json(
      { error: "Invalid post identifier." },
      { status: 400 }
    );
  }

  if (!isJsonContentType(request)) {
    return NextResponse.json(
      { error: "Content-Type must be application/json." },
      { status: 415 }
    );
  }

  const clientIp = getBoardClientIdentifier(request);
  const limit = checkScopedRateLimit(
    `board-verify:${clientIp}`,
    BOARD_VERIFY_MAX_REQUESTS,
    RATE_WINDOW_MS
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait before submitting another attempt." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  const bodyOutcome = await readBoundedBody(request, MAX_VERIFY_BODY_BYTES);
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

  const parsed = BoardActionRequestSchema.safeParse(rawJson);
  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message ?? "Invalid board action request.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const actionPayload = parsed.data;
  try {
    if (actionPayload.action === "signal") {
      const signalLimit = checkScopedRateLimit(
        `board-signal:${clientIp}:${id}`,
        BOARD_SIGNAL_POST_MAX_REQUESTS,
        RATE_WINDOW_MS
      );
      if (!signalLimit.allowed) {
        return NextResponse.json(
          { error: "Signal already boosted recently for this dead drop." },
          {
            status: 429,
            headers: {
              "Cache-Control": "no-store",
              "Retry-After": String(signalLimit.retryAfterSeconds),
            },
          }
        );
      }

      const outcome = await getBoardStore().boostSignal(id);
      if (outcome.status === "not_found") {
        return NextResponse.json(
          { error: "Dead drop not found." },
          { status: 404, headers: { "Cache-Control": "no-store" } }
        );
      }
      return NextResponse.json(
        { signalCount: outcome.signalCount },
        { status: 200, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (normalizeAnswer(actionPayload.guess).length === 0) {
      return NextResponse.json(
        { error: "Answer guess cannot be empty." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const outcome = await getBoardStore().verifyAnswer(id, actionPayload.guess);
    if (outcome.status === "not_found") {
      return NextResponse.json(
        { error: "Dead drop not found." },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }
    if (outcome.status === "no_answer") {
      return NextResponse.json(
        { error: "This dead drop does not have a verifiable solution." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      {
        solved: outcome.status === "matched",
        solveCount: outcome.solveCount,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error(
      JSON.stringify({
        event: "board_verify_action_failed",
        action: actionPayload.action,
        error: err instanceof Error ? err.message : String(err),
      })
    );
    return NextResponse.json(
      { error: "Unable to process board action right now." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
