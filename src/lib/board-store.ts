import {
  hashBoardAnswer,
  STARTER_DEAD_DROPS,
  timingSafeEqualHex,
} from "@/lib/board-validation";
import {
  BOARD_LIST_MAX_LIMIT,
  type ArgBoardPost,
  type BoardCategory,
  type BoardDifficulty,
  type BoardListOptions,
  type BoardStore,
  type BoostSignalOutcome,
  type NewBoardPostRecord,
  type VerifyAnswerOutcome,
} from "@/types/board";

export type {
  BoardListOptions,
  BoardStore,
  BoostSignalOutcome,
  NewBoardPostRecord,
  VerifyAnswerOutcome,
};

interface StoredBoardPost {
  readonly id: string;
  readonly title: string;
  readonly codename: string;
  readonly category: BoardCategory;
  readonly difficulty: BoardDifficulty;
  readonly hook: string;
  readonly startingUrl: string | null;
  readonly cipherHint: string | null;
  readonly answerHash: string | null;
  solveCount: number;
  signalCount: number;
  readonly createdAt: string;
}

function toPublicPost(record: StoredBoardPost): ArgBoardPost {
  return {
    id: record.id,
    title: record.title,
    codename: record.codename,
    category: record.category,
    difficulty: record.difficulty,
    hook: record.hook,
    startingUrl: record.startingUrl,
    cipherHint: record.cipherHint,
    hasAnswerCheck:
      record.answerHash !== null && record.answerHash.length > 0,
    solveCount: record.solveCount,
    signalCount: record.signalCount,
    createdAt: record.createdAt,
  };
}

export interface MemoryBoardStore extends BoardStore {
  reset(): void;
}

export function createMemoryBoardStore(): MemoryBoardStore {
  const records = new Map<string, StoredBoardPost>();
  let seedPromise: Promise<void> | null = null;

  async function ensureSeeded(): Promise<void> {
    if (seedPromise) {
      return seedPromise;
    }
    seedPromise = (async () => {
      for (const seed of STARTER_DEAD_DROPS) {
        const answerHash = await hashBoardAnswer(seed.id, seed.answer);
        if (!records.has(seed.id)) {
          records.set(seed.id, {
            id: seed.id,
            title: seed.title,
            codename: seed.codename,
            category: seed.category,
            difficulty: seed.difficulty,
            hook: seed.hook,
            startingUrl: seed.startingUrl,
            cipherHint: seed.cipherHint,
            answerHash,
            solveCount: seed.solveCount,
            signalCount: seed.signalCount,
            createdAt: seed.createdAt,
          });
        }
      }
    })();
    try {
      await seedPromise;
    } catch (error) {
      seedPromise = null;
      throw error;
    }
  }

  return {
    async listPosts(options?: BoardListOptions): Promise<readonly ArgBoardPost[]> {
      await ensureSeeded();
      const limit = Math.max(
        1,
        Math.min(BOARD_LIST_MAX_LIMIT, options?.limit ?? BOARD_LIST_MAX_LIMIT)
      );
      const queryLower = options?.query?.trim().toLowerCase() ?? "";
      const category = options?.category;

      const filtered = Array.from(records.values()).filter((record) => {
        if (category && record.category !== category) {
          return false;
        }
        if (queryLower.length > 0) {
          const haystack = [
            record.title,
            record.hook,
            record.codename,
            record.cipherHint ?? "",
          ]
            .join("\n")
            .toLowerCase();
          if (!haystack.includes(queryLower)) {
            return false;
          }
        }
        return true;
      });

      filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return filtered.slice(0, limit).map(toPublicPost);
    },

    async createPost(input: NewBoardPostRecord): Promise<ArgBoardPost> {
      await ensureSeeded();
      const record: StoredBoardPost = {
        id: input.id,
        title: input.title,
        codename: input.codename,
        category: input.category,
        difficulty: input.difficulty,
        hook: input.hook,
        startingUrl: input.startingUrl,
        cipherHint: input.cipherHint,
        answerHash: input.answerHash,
        solveCount: 0,
        signalCount: 0,
        createdAt: input.createdAt,
      };
      records.set(record.id, record);
      return toPublicPost(record);
    },

    async verifyAnswer(
      id: string,
      guess: string
    ): Promise<VerifyAnswerOutcome> {
      await ensureSeeded();
      const record = records.get(id);
      if (!record) {
        return { status: "not_found" };
      }
      if (!record.answerHash) {
        return { status: "no_answer" };
      }
      const guessHash = await hashBoardAnswer(id, guess);
      if (timingSafeEqualHex(record.answerHash, guessHash)) {
        record.solveCount += 1;
        return { status: "matched", solveCount: record.solveCount };
      }
      return { status: "mismatch", solveCount: record.solveCount };
    },

    async boostSignal(id: string): Promise<BoostSignalOutcome> {
      await ensureSeeded();
      const record = records.get(id);
      if (!record) {
        return { status: "not_found" };
      }
      record.signalCount += 1;
      return { status: "ok", signalCount: record.signalCount };
    },

    reset(): void {
      records.clear();
      seedPromise = null;
    },
  };
}

const defaultMemoryStore = createMemoryBoardStore();

export function getBoardStore(): BoardStore {
  return defaultMemoryStore;
}

export function resetMemoryBoardStore(): void {
  defaultMemoryStore.reset();
}
