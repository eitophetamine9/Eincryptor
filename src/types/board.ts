import { z } from "zod";

export const BOARD_TITLE_MIN = 4;
export const BOARD_TITLE_MAX = 90;
export const BOARD_CODENAME_MAX = 32;
export const BOARD_HOOK_MIN = 15;
export const BOARD_HOOK_MAX = 1200;
export const BOARD_URL_MAX = 300;
export const BOARD_HINT_MAX = 160;
export const BOARD_ANSWER_MAX = 120;
export const BOARD_SEARCH_MAX = 80;
export const BOARD_LIST_MAX_LIMIT = 50;

export const BOARD_OUT_OF_SCOPE_MESSAGE =
  "Posts must be on-topic ARG trailheads, ciphers, signals, logic, or OSINT puzzles without prompt-injection content.";

export const BoardCategorySchema = z.enum([
  "cipher",
  "signal",
  "logic",
  "osint",
  "rabbit-hole",
]);

export type BoardCategory = z.infer<typeof BoardCategorySchema>;

export const BoardDifficultySchema = z.enum([
  "Novice",
  "Adept",
  "Cryptographer",
  "Rabbit Hole",
]);

export type BoardDifficulty = z.infer<typeof BoardDifficultySchema>;

export const ArgBoardPostSchema = z.object({
  id: z.string(),
  title: z.string(),
  codename: z.string(),
  category: BoardCategorySchema,
  difficulty: BoardDifficultySchema,
  hook: z.string(),
  startingUrl: z.string().nullable(),
  cipherHint: z.string().nullable(),
  hasAnswerCheck: z.boolean(),
  solveCount: z.number().int().min(0),
  signalCount: z.number().int().min(0),
  createdAt: z.string(),
});

export type ArgBoardPost = z.infer<typeof ArgBoardPostSchema>;

export const CreateBoardPostSchema = z.object({
  title: z
    .string()
    .trim()
    .min(BOARD_TITLE_MIN, `Title must be at least ${BOARD_TITLE_MIN} characters.`)
    .max(BOARD_TITLE_MAX, `Title must be at most ${BOARD_TITLE_MAX} characters.`),
  codename: z
    .string()
    .trim()
    .max(
      BOARD_CODENAME_MAX,
      `Codename must be at most ${BOARD_CODENAME_MAX} characters.`
    )
    .optional(),
  category: BoardCategorySchema,
  difficulty: BoardDifficultySchema,
  hook: z
    .string()
    .trim()
    .min(BOARD_HOOK_MIN, `Clue hook must be at least ${BOARD_HOOK_MIN} characters.`)
    .max(BOARD_HOOK_MAX, `Clue hook must be at most ${BOARD_HOOK_MAX} characters.`),
  startingUrl: z
    .string()
    .trim()
    .max(BOARD_URL_MAX, `Starting URL must be at most ${BOARD_URL_MAX} characters.`)
    .optional(),
  cipherHint: z
    .string()
    .trim()
    .max(BOARD_HINT_MAX, `Cipher hint must be at most ${BOARD_HINT_MAX} characters.`)
    .optional(),
  secretAnswer: z
    .string()
    .trim()
    .max(
      BOARD_ANSWER_MAX,
      `Secret answer must be at most ${BOARD_ANSWER_MAX} characters.`
    )
    .optional(),
});

export type CreateBoardPostInput = z.infer<typeof CreateBoardPostSchema>;

export const BoardVerifyActionSchema = z.object({
  action: z.literal("verify"),
  guess: z
    .string()
    .trim()
    .min(1, "Answer guess is required.")
    .max(
      BOARD_ANSWER_MAX,
      `Answer guess must be at most ${BOARD_ANSWER_MAX} characters.`
    ),
});

export const BoardSignalActionSchema = z.object({
  action: z.literal("signal"),
});

export const BoardActionRequestSchema = z.discriminatedUnion("action", [
  BoardVerifyActionSchema,
  BoardSignalActionSchema,
]);

export type BoardActionRequest = z.infer<typeof BoardActionRequestSchema>;

export type FamousArgStatus = "playable" | "archived" | "community";

export type FamousArgPracticeTab =
  | "cipher-lab"
  | "signal-lab"
  | "visual-codes"
  | "logic-lab"
  | "osint-lab";

export interface FamousArgEntry {
  readonly id: string;
  readonly title: string;
  readonly year: string;
  readonly status: FamousArgStatus;
  readonly difficulty: BoardDifficulty;
  readonly summary: string;
  readonly mechanics: readonly string[];
  readonly officialUrl: string;
  readonly sourceLabel: string;
  readonly practiceTab: FamousArgPracticeTab;
  readonly practiceLabel: string;
  readonly starterClue: string;
}

export interface NewBoardPostRecord {
  readonly id: string;
  readonly title: string;
  readonly codename: string;
  readonly category: BoardCategory;
  readonly difficulty: BoardDifficulty;
  readonly hook: string;
  readonly startingUrl: string | null;
  readonly cipherHint: string | null;
  readonly answerHash: string | null;
  readonly createdAt: string;
}

export interface BoardListOptions {
  readonly category?: BoardCategory;
  readonly query?: string;
  readonly limit?: number;
}

export type VerifyAnswerOutcome =
  | { readonly status: "not_found" }
  | { readonly status: "no_answer" }
  | { readonly status: "matched"; readonly solveCount: number }
  | { readonly status: "mismatch"; readonly solveCount: number };

export type BoostSignalOutcome =
  | { readonly status: "not_found" }
  | { readonly status: "ok"; readonly signalCount: number };

export interface BoardStore {
  listPosts(options?: BoardListOptions): Promise<readonly ArgBoardPost[]>;
  createPost(input: NewBoardPostRecord): Promise<ArgBoardPost>;
  verifyAnswer(id: string, guess: string): Promise<VerifyAnswerOutcome>;
  boostSignal(id: string): Promise<BoostSignalOutcome>;
}
