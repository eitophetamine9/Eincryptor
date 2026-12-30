import { NextResponse } from "next/server";
import { getBoardStore } from "@/lib/board-store";
import {
  checkScopedRateLimit,
  generateAnonymousCodename,
  getBoardClientIdentifier,
  hashBoardAnswer,
  isBoardPostInScope,
  isJsonContentType,
  normalizeAnswer,
  readBoundedBody,
  sanitizeBoardField,
  sanitizeSingleLineField,
  validateSafeHttpsUrl,
} from "@/lib/board-validation";
import {
  BOARD_CODENAME_MAX,
  BOARD_HINT_MAX,
  BOARD_HOOK_MAX,
  BOARD_HOOK_MIN,
  BOARD_LIST_MAX_LIMIT,
  BOARD_OUT_OF_SCOPE_MESSAGE,
  BOARD_SEARCH_MAX,
  BOARD_TITLE_MAX,
  BOARD_TITLE_MIN,
  BoardCategorySchema,
  CreateBoardPostSchema,
  type BoardCategory,
} from "@/types/board";

export const runtime = "nodejs";

const MAX_POST_BODY_BYTES = 8192;
const BOARD_GET_MAX_REQUESTS = 60;
const BOARD_POST_MAX_REQUESTS = 5;
const RATE_WINDOW_MS = 60_000;

export async function GET(request: Request): Promise<Response> {
  const clientIp = getBoardClientIdentifier(request);
  const limit = checkScopedRateLimit(
    `board-get:${clientIp}`,
    BOARD_GET_MAX_REQUESTS,
    RATE_WINDOW_MS
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait before refreshing the board." },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(limit.retryAfterSeconds),
        },
      }
    );
  }

  const url = new URL(request.url);
  const rawCategory = url.searchParams.get("category")?.trim() ?? "";
  let category: BoardCategory | undefined;

  if (rawCategory.length > 0) {
    const parsedCategory = BoardCategorySchema.safeParse(rawCategory);
    if (!parsedCategory.success) {
      return NextResponse.json(
        { error: "Invalid board category filter." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }
    category = parsedCategory.data;
  }

  const rawQuery = url.searchParams.get("q") ?? "";
  const sanitizedQuery =
    rawQuery.trim().length > 0
      ? sanitizeSingleLineField(rawQuery, BOARD_SEARCH_MAX)
      : undefined;

  try {
    const posts = await getBoardStore().listPosts({
      category,
      query: sanitizedQuery,
      limit: BOARD_LIST_MAX_LIMIT,
    });
    return NextResponse.json(
      { posts },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error(
      JSON.stringify({
        event: "board_get_failed",
        error: err instanceof Error ? err.message : String(err),
      })
    );
    return NextResponse.json(
      { error: "Unable to load community dead drops right now." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}

export async function POST(request: Request): Promise<Response> {
  if (!isJsonContentType(request)) {
    return NextResponse.json(
      { error: "Content-Type must be application/json." },
      { status: 415 }
    );
  }

  const clientIp = getBoardClientIdentifier(request);
  const limit = checkScopedRateLimit(
    `board-post:${clientIp}`,
    BOARD_POST_MAX_REQUESTS,
    RATE_WINDOW_MS
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait before posting another dead drop." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  const bodyOutcome = await readBoundedBody(request, MAX_POST_BODY_BYTES);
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

  const parsed = CreateBoardPostSchema.safeParse(rawJson);
  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message ?? "Invalid board post submission.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const input = parsed.data;
  if (
    !isBoardPostInScope(
      input.title,
      input.hook,
      input.cipherHint ?? null,
      input.codename ?? null
    )
  ) {
    return NextResponse.json(
      { error: BOARD_OUT_OF_SCOPE_MESSAGE },
      { status: 422 }
    );
  }

  const title = sanitizeSingleLineField(input.title, BOARD_TITLE_MAX);
  if (title.length < BOARD_TITLE_MIN) {
    return NextResponse.json(
      { error: `Title must be at least ${BOARD_TITLE_MIN} characters.` },
      { status: 400 }
    );
  }

  const hook = sanitizeBoardField(input.hook, BOARD_HOOK_MAX);
  if (hook.length < BOARD_HOOK_MIN) {
    return NextResponse.json(
      { error: `Clue hook must be at least ${BOARD_HOOK_MIN} characters.` },
      { status: 400 }
    );
  }

  const cleanedCodename = input.codename
    ? sanitizeSingleLineField(input.codename, BOARD_CODENAME_MAX)
    : "";
  const codename =
    cleanedCodename.length > 0 ? cleanedCodename : generateAnonymousCodename();

  const cleanedHint = input.cipherHint
    ? sanitizeSingleLineField(input.cipherHint, BOARD_HINT_MAX)
    : "";
  const cipherHint = cleanedHint.length > 0 ? cleanedHint : null;

  if (!isBoardPostInScope(title, hook, cipherHint, cleanedCodename || null)) {
    return NextResponse.json(
      { error: BOARD_OUT_OF_SCOPE_MESSAGE },
      { status: 422 }
    );
  }

  let startingUrl: string | null = null;
  if (input.startingUrl && input.startingUrl.trim().length > 0) {
    const urlCheck = validateSafeHttpsUrl(input.startingUrl);
    if (!urlCheck.ok) {
      return NextResponse.json({ error: urlCheck.error }, { status: 400 });
    }
    startingUrl = urlCheck.url;
  }

  const id = crypto.randomUUID();
  const normalizedSecret = input.secretAnswer
    ? normalizeAnswer(input.secretAnswer)
    : "";
  const answerHash =
    normalizedSecret.length > 0
      ? await hashBoardAnswer(id, normalizedSecret)
      : null;

  try {
    const post = await getBoardStore().createPost({
      id,
      title,
      codename,
      category: input.category,
      difficulty: input.difficulty,
      hook,
      startingUrl,
      cipherHint,
      answerHash,
      createdAt: new Date().toISOString(),
    });
    return NextResponse.json(
      { post },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error(
      JSON.stringify({
        event: "board_post_create_failed",
        error: err instanceof Error ? err.message : String(err),
      })
    );
    return NextResponse.json(
      { error: "Unable to persist dead drop right now." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
