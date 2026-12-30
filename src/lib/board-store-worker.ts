import {
  env,
  type D1DatabaseLike,
  type D1PreparedStatementLike,
} from "cloudflare:workers";
import {
  hashBoardAnswer,
  STARTER_DEAD_DROPS,
  timingSafeEqualHex,
} from "@/lib/board-validation";
import {
  BOARD_LIST_MAX_LIMIT,
  BoardCategorySchema,
  BoardDifficultySchema,
  type ArgBoardPost,
  type BoardListOptions,
  type BoardStore,
  type BoostSignalOutcome,
  type NewBoardPostRecord,
  type VerifyAnswerOutcome,
} from "@/types/board";
import { createMemoryBoardStore } from "./board-store";

export type {
  BoardListOptions,
  BoardStore,
  BoostSignalOutcome,
  NewBoardPostRecord,
  VerifyAnswerOutcome,
};

interface PublicBoardRow {
  readonly id: string;
  readonly title: string;
  readonly codename: string;
  readonly category: string;
  readonly difficulty: string;
  readonly hook: string;
  readonly starting_url: string | null;
  readonly cipher_hint: string | null;
  readonly has_answer_check: number;
  readonly solve_count: number;
  readonly signal_count: number;
  readonly created_at: string;
}

interface VerifyRow {
  readonly answer_hash: string | null;
  readonly solve_count: number;
}

interface SolveCountRow {
  readonly solve_count: number;
}

interface SignalCountRow {
  readonly signal_count: number;
}

interface InitFlag {
  value: boolean;
}

const CREATE_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS arg_posts (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  codename TEXT NOT NULL,
  category TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  hook TEXT NOT NULL,
  starting_url TEXT,
  cipher_hint TEXT,
  answer_hash TEXT,
  solve_count INTEGER NOT NULL DEFAULT 0,
  signal_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
)`;

const CREATE_CREATED_AT_INDEX_SQL =
  "CREATE INDEX IF NOT EXISTS idx_arg_posts_created_at ON arg_posts (created_at DESC)";

const CREATE_CATEGORY_CREATED_AT_INDEX_SQL =
  "CREATE INDEX IF NOT EXISTS idx_arg_posts_category_created_at ON arg_posts (category, created_at DESC)";

const SEED_POST_SQL = `
INSERT OR IGNORE INTO arg_posts (
  id,
  title,
  codename,
  category,
  difficulty,
  hook,
  starting_url,
  cipher_hint,
  answer_hash,
  solve_count,
  signal_count,
  created_at
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

const INSERT_POST_SQL = `
INSERT INTO arg_posts (
  id,
  title,
  codename,
  category,
  difficulty,
  hook,
  starting_url,
  cipher_hint,
  answer_hash,
  solve_count,
  signal_count,
  created_at
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?)`;

const PUBLIC_PROJECTION = `
SELECT
  id,
  title,
  codename,
  category,
  difficulty,
  hook,
  starting_url,
  cipher_hint,
  CASE WHEN answer_hash IS NOT NULL AND answer_hash != '' THEN 1 ELSE 0 END AS has_answer_check,
  solve_count,
  signal_count,
  created_at
FROM arg_posts`;

const LIST_ALL_SQL = `${PUBLIC_PROJECTION} ORDER BY created_at DESC LIMIT ?`;

const LIST_BY_CATEGORY_SQL = `${PUBLIC_PROJECTION} WHERE category = ? ORDER BY created_at DESC LIMIT ?`;

const LIST_BY_QUERY_SQL = `${PUBLIC_PROJECTION} WHERE (
  LOWER(title) LIKE ? ESCAPE '\\'
  OR LOWER(hook) LIKE ? ESCAPE '\\'
  OR LOWER(codename) LIKE ? ESCAPE '\\'
  OR LOWER(COALESCE(cipher_hint, '')) LIKE ? ESCAPE '\\'
) ORDER BY created_at DESC LIMIT ?`;

const LIST_BY_CATEGORY_AND_QUERY_SQL = `${PUBLIC_PROJECTION} WHERE category = ? AND (
  LOWER(title) LIKE ? ESCAPE '\\'
  OR LOWER(hook) LIKE ? ESCAPE '\\'
  OR LOWER(codename) LIKE ? ESCAPE '\\'
  OR LOWER(COALESCE(cipher_hint, '')) LIKE ? ESCAPE '\\'
) ORDER BY created_at DESC LIMIT ?`;

const SELECT_VERIFY_SQL =
  "SELECT answer_hash, solve_count FROM arg_posts WHERE id = ?";

const INCREMENT_SOLVE_RETURNING_SQL =
  "UPDATE arg_posts SET solve_count = solve_count + 1 WHERE id = ? RETURNING solve_count";

const INCREMENT_SIGNAL_RETURNING_SQL =
  "UPDATE arg_posts SET signal_count = signal_count + 1 WHERE id = ? RETURNING signal_count";

function escapeLikePattern(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\\/g, "\\\\")
    .replace(/%/g, "\\%")
    .replace(/_/g, "\\_");
}

function mapPublicRow(row: PublicBoardRow): ArgBoardPost | null {
  const categoryResult = BoardCategorySchema.safeParse(row.category);
  const difficultyResult = BoardDifficultySchema.safeParse(row.difficulty);
  if (!categoryResult.success || !difficultyResult.success) {
    return null;
  }
  return {
    id: row.id,
    title: row.title,
    codename: row.codename,
    category: categoryResult.data,
    difficulty: difficultyResult.data,
    hook: row.hook,
    startingUrl: row.starting_url,
    cipherHint: row.cipher_hint,
    hasAnswerCheck: Number(row.has_answer_check) === 1,
    solveCount: Math.max(0, Number(row.solve_count) || 0),
    signalCount: Math.max(0, Number(row.signal_count) || 0),
    createdAt: row.created_at,
  };
}

async function ensureDatabaseReady(
  db: D1DatabaseLike,
  initialized: InitFlag
): Promise<void> {
  if (initialized.value) {
    return;
  }

  const seededStatements: D1PreparedStatementLike[] = [
    db.prepare(CREATE_TABLE_SQL),
    db.prepare(CREATE_CREATED_AT_INDEX_SQL),
    db.prepare(CREATE_CATEGORY_CREATED_AT_INDEX_SQL),
  ];

  for (const seed of STARTER_DEAD_DROPS) {
    const answerHash = await hashBoardAnswer(seed.id, seed.answer);
    seededStatements.push(
      db
        .prepare(SEED_POST_SQL)
        .bind(
          seed.id,
          seed.title,
          seed.codename,
          seed.category,
          seed.difficulty,
          seed.hook,
          seed.startingUrl,
          seed.cipherHint,
          answerHash,
          seed.solveCount,
          seed.signalCount,
          seed.createdAt
        )
    );
  }

  await db.batch(seededStatements);
  initialized.value = true;
}

export function createD1BoardStore(
  db: D1DatabaseLike,
  initialized: InitFlag = { value: false }
): BoardStore {
  return {
    async listPosts(options?: BoardListOptions): Promise<readonly ArgBoardPost[]> {
      await ensureDatabaseReady(db, initialized);
      const limit = Math.max(
        1,
        Math.min(BOARD_LIST_MAX_LIMIT, options?.limit ?? BOARD_LIST_MAX_LIMIT)
      );
      const category = options?.category;
      const trimmedQuery = options?.query?.trim() ?? "";

      let result;
      if (category && trimmedQuery.length > 0) {
        const likePattern = `%${escapeLikePattern(trimmedQuery)}%`;
        result = await db
          .prepare(LIST_BY_CATEGORY_AND_QUERY_SQL)
          .bind(category, likePattern, likePattern, likePattern, likePattern, limit)
          .all<PublicBoardRow>();
      } else if (category) {
        result = await db
          .prepare(LIST_BY_CATEGORY_SQL)
          .bind(category, limit)
          .all<PublicBoardRow>();
      } else if (trimmedQuery.length > 0) {
        const likePattern = `%${escapeLikePattern(trimmedQuery)}%`;
        result = await db
          .prepare(LIST_BY_QUERY_SQL)
          .bind(likePattern, likePattern, likePattern, likePattern, limit)
          .all<PublicBoardRow>();
      } else {
        result = await db
          .prepare(LIST_ALL_SQL)
          .bind(limit)
          .all<PublicBoardRow>();
      }

      const posts: ArgBoardPost[] = [];
      for (const row of result.results) {
        const mapped = mapPublicRow(row);
        if (mapped) {
          posts.push(mapped);
        }
      }
      return posts;
    },

    async createPost(input: NewBoardPostRecord): Promise<ArgBoardPost> {
      await ensureDatabaseReady(db, initialized);
      await db
        .prepare(INSERT_POST_SQL)
        .bind(
          input.id,
          input.title,
          input.codename,
          input.category,
          input.difficulty,
          input.hook,
          input.startingUrl,
          input.cipherHint,
          input.answerHash,
          input.createdAt
        )
        .run();

      return {
        id: input.id,
        title: input.title,
        codename: input.codename,
        category: input.category,
        difficulty: input.difficulty,
        hook: input.hook,
        startingUrl: input.startingUrl,
        cipherHint: input.cipherHint,
        hasAnswerCheck:
          input.answerHash !== null && input.answerHash.length > 0,
        solveCount: 0,
        signalCount: 0,
        createdAt: input.createdAt,
      };
    },

    async verifyAnswer(
      id: string,
      guess: string
    ): Promise<VerifyAnswerOutcome> {
      await ensureDatabaseReady(db, initialized);
      const row = await db
        .prepare(SELECT_VERIFY_SQL)
        .bind(id)
        .first<VerifyRow>();
      if (!row) {
        return { status: "not_found" };
      }
      if (!row.answer_hash) {
        return { status: "no_answer" };
      }
      const guessHash = await hashBoardAnswer(id, guess);
      if (!timingSafeEqualHex(row.answer_hash, guessHash)) {
        return {
          status: "mismatch",
          solveCount: Math.max(0, Number(row.solve_count) || 0),
        };
      }
      const updated = await db
        .prepare(INCREMENT_SOLVE_RETURNING_SQL)
        .bind(id)
        .first<SolveCountRow>();
      if (!updated) {
        return { status: "not_found" };
      }
      return {
        status: "matched",
        solveCount: Math.max(0, Number(updated.solve_count) || 0),
      };
    },

    async boostSignal(id: string): Promise<BoostSignalOutcome> {
      await ensureDatabaseReady(db, initialized);
      const updated = await db
        .prepare(INCREMENT_SIGNAL_RETURNING_SQL)
        .bind(id)
        .first<SignalCountRow>();
      if (!updated) {
        return { status: "not_found" };
      }
      return {
        status: "ok",
        signalCount: Math.max(0, Number(updated.signal_count) || 0),
      };
    },
  };
}

const workerDbInitFlag: InitFlag = { value: false };
let missingDbWarned = false;
const fallbackMemoryStore = createMemoryBoardStore();

export function getBoardStore(): BoardStore {
  if (env.DB) {
    return createD1BoardStore(env.DB, workerDbInitFlag);
  }
  if (!missingDbWarned) {
    missingDbWarned = true;
    console.warn(
      JSON.stringify({
        event: "board_store_d1_missing",
        fallback: "memory",
      })
    );
  }
  return fallbackMemoryStore;
}

export function resetMemoryBoardStore(): void {
  fallbackMemoryStore.reset();
}
