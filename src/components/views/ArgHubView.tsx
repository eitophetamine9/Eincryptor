"use client";

import {
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  Radio,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
  Zap,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { z } from "zod";
import { ObsidianCard } from "@/components/layout/ObsidianCard";
import { FAMOUS_ARGS } from "@/data/famous-args";
import { validateSafeHttpsUrl } from "@/lib/safe-url";
import {
  ArgBoardPostSchema,
  BOARD_ANSWER_MAX,
  BOARD_CODENAME_MAX,
  BOARD_HINT_MAX,
  BOARD_HOOK_MAX,
  BOARD_HOOK_MIN,
  BOARD_SEARCH_MAX,
  BOARD_TITLE_MAX,
  BOARD_TITLE_MIN,
  BOARD_URL_MAX,
  type ArgBoardPost,
  type BoardCategory,
  type BoardDifficulty,
  type FamousArgStatus,
} from "@/types/board";
import type { AppTab } from "@/types/navigation";

export type ArgHubMode = "famous" | "board";

interface ArgHubViewProps {
  readonly onNavigateTab: (tab: AppTab) => void;
  readonly guidedMode?: ArgHubMode;
}

type FamousStatusFilter = "all" | FamousArgStatus;
type BoardCategoryFilter = "all" | BoardCategory;

interface ComposerFormState {
  readonly title: string;
  readonly codename: string;
  readonly category: BoardCategory;
  readonly difficulty: BoardDifficulty;
  readonly hook: string;
  readonly startingUrl: string;
  readonly cipherHint: string;
  readonly secretAnswer: string;
}

interface ComposerFieldErrors {
  readonly title?: string;
  readonly codename?: string;
  readonly hook?: string;
  readonly startingUrl?: string;
  readonly cipherHint?: string;
  readonly secretAnswer?: string;
}

const COMPOSER_ERROR_FIELD_ORDER: readonly (keyof ComposerFieldErrors)[] = [
  "title",
  "codename",
  "hook",
  "startingUrl",
  "cipherHint",
  "secretAnswer",
];

const MODE_OPTIONS: readonly {
  readonly id: ArgHubMode;
  readonly label: string;
}[] = [
  { id: "famous", label: "Famous ARGs" },
  { id: "board", label: "Anonymous Board" },
];

const FAMOUS_STATUS_OPTIONS: readonly {
  readonly id: FamousStatusFilter;
  readonly label: string;
}[] = [
  { id: "all", label: "All" },
  { id: "playable", label: "Playable Live" },
  { id: "archived", label: "Archived Trail" },
  { id: "community", label: "Community" },
];

const BOARD_CATEGORY_OPTIONS: readonly {
  readonly id: BoardCategory;
  readonly label: string;
}[] = [
  { id: "cipher", label: "Cipher" },
  { id: "signal", label: "Signal" },
  { id: "logic", label: "Logic" },
  { id: "osint", label: "OSINT" },
  { id: "rabbit-hole", label: "Rabbit Hole" },
];

const BOARD_CATEGORY_FILTERS: readonly {
  readonly id: BoardCategoryFilter;
  readonly label: string;
}[] = [{ id: "all", label: "All" }, ...BOARD_CATEGORY_OPTIONS];

const BOARD_DIFFICULTY_OPTIONS: readonly BoardDifficulty[] = [
  "Novice",
  "Adept",
  "Cryptographer",
  "Rabbit Hole",
];

const INITIAL_COMPOSER_STATE: ComposerFormState = {
  title: "",
  codename: "",
  category: "cipher",
  difficulty: "Novice",
  hook: "",
  startingUrl: "",
  cipherHint: "",
  secretAnswer: "",
};

const BoardListResponseSchema = z.object({
  posts: z.array(ArgBoardPostSchema),
});

const BoardCreateResponseSchema = z.object({
  post: ArgBoardPostSchema,
});

const BoardSignalResponseSchema = z.object({
  signalCount: z.number().int().min(0),
});

const BoardVerifyResponseSchema = z.object({
  solved: z.boolean(),
  solveCount: z.number().int().min(0),
});

const BoardErrorResponseSchema = z.object({
  error: z.string(),
});

const FOCUS_RING_CLASS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

const INPUT_BASE_CLASS = [
  "w-full min-h-11 rounded-xl border border-white/[0.12] bg-[#111111] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-400 transition-colors hover:border-white/[0.2] focus:border-white/[0.35]",
  FOCUS_RING_CLASS,
].join(" ");

const SEARCH_INPUT_CLASS = [
  INPUT_BASE_CLASS,
  "pl-10 [&::-webkit-search-cancel-button]:appearance-none",
].join(" ");

const MONTH_SHORT_NAMES: readonly string[] = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatUtcTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "Unknown date";
  }
  const month = MONTH_SHORT_NAMES[date.getUTCMonth()] ?? "Jan";
  const day = String(date.getUTCDate()).padStart(2, "0");
  const year = date.getUTCFullYear();
  const hours = String(date.getUTCHours()).padStart(2, "0");
  const minutes = String(date.getUTCMinutes()).padStart(2, "0");
  return `${month} ${day}, ${year} · ${hours}:${minutes} UTC`;
}

function getCategoryLabel(category: BoardCategory): string {
  const match = BOARD_CATEGORY_OPTIONS.find((item) => item.id === category);
  return match ? match.label : category;
}

function getSafeExternalUrl(raw: string | null): string | null {
  if (!raw) {
    return null;
  }
  const check = validateSafeHttpsUrl(raw);
  return check.ok ? check.url : null;
}

function getUrlDisplayHost(safeUrl: string): string {
  try {
    const parsed = new URL(safeUrl);
    return parsed.hostname;
  } catch {
    return safeUrl;
  }
}

function extractErrorMessage(payload: unknown, fallback: string): string {
  const parsed = BoardErrorResponseSchema.safeParse(payload);
  return parsed.success && parsed.data.error.trim().length > 0
    ? parsed.data.error
    : fallback;
}

function isBoardCategoryValue(value: string): value is BoardCategory {
  return BOARD_CATEGORY_OPTIONS.some((item) => item.id === value);
}

function isBoardDifficultyValue(value: string): value is BoardDifficulty {
  return BOARD_DIFFICULTY_OPTIONS.some((item) => item === value);
}

function validateComposerClient(form: ComposerFormState): ComposerFieldErrors {
  const errors: {
    title?: string;
    codename?: string;
    hook?: string;
    startingUrl?: string;
    cipherHint?: string;
    secretAnswer?: string;
  } = {};

  const trimmedTitle = form.title.trim();
  if (trimmedTitle.length < BOARD_TITLE_MIN) {
    errors.title = `Title must be at least ${BOARD_TITLE_MIN} characters.`;
  } else if (trimmedTitle.length > BOARD_TITLE_MAX) {
    errors.title = `Title must be at most ${BOARD_TITLE_MAX} characters.`;
  }

  const trimmedCodename = form.codename.trim();
  if (trimmedCodename.length > BOARD_CODENAME_MAX) {
    errors.codename = `Codename must be at most ${BOARD_CODENAME_MAX} characters.`;
  }

  const trimmedHook = form.hook.trim();
  if (trimmedHook.length < BOARD_HOOK_MIN) {
    errors.hook = `Clue hook must be at least ${BOARD_HOOK_MIN} characters.`;
  } else if (trimmedHook.length > BOARD_HOOK_MAX) {
    errors.hook = `Clue hook must be at most ${BOARD_HOOK_MAX} characters.`;
  }

  const trimmedUrl = form.startingUrl.trim();
  if (trimmedUrl.length > 0) {
    const urlCheck = validateSafeHttpsUrl(trimmedUrl);
    if (!urlCheck.ok) {
      errors.startingUrl = urlCheck.error;
    }
  }

  if (form.cipherHint.trim().length > BOARD_HINT_MAX) {
    errors.cipherHint = `Cipher hint must be at most ${BOARD_HINT_MAX} characters.`;
  }

  if (form.secretAnswer.trim().length > BOARD_ANSWER_MAX) {
    errors.secretAnswer = `Secret answer must be at most ${BOARD_ANSWER_MAX} characters.`;
  }

  return errors;
}

export function ArgHubView({ onNavigateTab, guidedMode }: ArgHubViewProps) {
  const [mode, setMode] = useState<ArgHubMode>(guidedMode ?? "famous");
  const [liveStatus, setLiveStatus] = useState<string>("");

  const [famousStatus, setFamousStatus] = useState<FamousStatusFilter>("all");
  const [famousSearch, setFamousSearch] = useState<string>("");

  const [boardCategory, setBoardCategory] =
    useState<BoardCategoryFilter>("all");
  const [boardSearchInput, setBoardSearchInput] = useState<string>("");
  const [boardSearchApplied, setBoardSearchApplied] = useState<string>("");
  const [reloadTick, setReloadTick] = useState<number>(0);
  const [posts, setPosts] = useState<readonly ArgBoardPost[]>([]);
  const [boardLoading, setBoardLoading] = useState<boolean>(false);
  const [boardError, setBoardError] = useState<string | null>(null);
  const [hasLoadedBoard, setHasLoadedBoard] = useState<boolean>(false);

  const [composerOpen, setComposerOpen] = useState<boolean>(false);
  const [composer, setComposer] = useState<ComposerFormState>(
    INITIAL_COMPOSER_STATE
  );
  const [composerFieldErrors, setComposerFieldErrors] =
    useState<ComposerFieldErrors>({});
  const [composerServerError, setComposerServerError] = useState<string | null>(
    null
  );
  const [composerSubmitting, setComposerSubmitting] = useState<boolean>(false);
  const [createdBanner, setCreatedBanner] = useState<string | null>(null);

  const [expandedHints, setExpandedHints] = useState<
    Readonly<Record<string, boolean>>
  >({});
  const [boostedIds, setBoostedIds] = useState<
    Readonly<Record<string, boolean>>
  >({});
  const [boostingIds, setBoostingIds] = useState<
    Readonly<Record<string, boolean>>
  >({});
  const [signalErrors, setSignalErrors] = useState<
    Readonly<Record<string, string>>
  >({});

  const [verifyInputs, setVerifyInputs] = useState<
    Readonly<Record<string, string>>
  >({});
  const [verifyingIds, setVerifyingIds] = useState<
    Readonly<Record<string, boolean>>
  >({});
  const [solvedIds, setSolvedIds] = useState<Readonly<Record<string, boolean>>>(
    {}
  );
  const [verifyErrors, setVerifyErrors] = useState<
    Readonly<Record<string, string>>
  >({});

  const tabButtonRefs = useRef<Record<ArgHubMode, HTMLButtonElement | null>>({
    famous: null,
    board: null,
  });
  const composerFieldRefs = useRef<{
    title: HTMLInputElement | null;
    codename: HTMLInputElement | null;
    hook: HTMLTextAreaElement | null;
    startingUrl: HTMLInputElement | null;
    cipherHint: HTMLInputElement | null;
    secretAnswer: HTMLInputElement | null;
  }>({
    title: null,
    codename: null,
    hook: null,
    startingUrl: null,
    cipherHint: null,
    secretAnswer: null,
  });
  const isMountedRef = useRef<boolean>(true);
  const boardAbortRef = useRef<AbortController | null>(null);
  const boardReqSeqRef = useRef<number>(0);
  const announceNextFetchRef = useRef<boolean>(false);
  const composerSubmittingRef = useRef<boolean>(false);
  const mutationControllersRef = useRef<Set<AbortController>>(new Set());
  const liveTimerRef = useRef<number | null>(null);

  const announceLive = useCallback((message: string) => {
    if (!isMountedRef.current) {
      return;
    }
    if (liveTimerRef.current !== null) {
      window.clearTimeout(liveTimerRef.current);
      liveTimerRef.current = null;
    }
    setLiveStatus("");
    liveTimerRef.current = window.setTimeout(() => {
      liveTimerRef.current = null;
      if (isMountedRef.current) {
        setLiveStatus(message);
      }
    }, 20);
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    const controllers = mutationControllersRef.current;
    return () => {
      isMountedRef.current = false;
      boardAbortRef.current?.abort();
      boardAbortRef.current = null;
      for (const controller of controllers) {
        controller.abort();
      }
      controllers.clear();
      if (liveTimerRef.current !== null) {
        window.clearTimeout(liveTimerRef.current);
        liveTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (guidedMode) {
      setMode(guidedMode);
    }
  }, [guidedMode]);

  useEffect(() => {
    const trimmed = boardSearchInput.trim();
    if (trimmed === boardSearchApplied) {
      return;
    }
    const timer = window.setTimeout(() => {
      setBoardSearchApplied(trimmed);
    }, 280);
    return () => {
      window.clearTimeout(timer);
    };
  }, [boardSearchInput, boardSearchApplied]);

  const fetchBoardPosts = useCallback(
    async (category: BoardCategoryFilter, query: string, announce: boolean) => {
      boardAbortRef.current?.abort();
      const controller = new AbortController();
      boardAbortRef.current = controller;
      boardReqSeqRef.current += 1;
      const reqSeq = boardReqSeqRef.current;

      setBoardLoading(true);
      setBoardError(null);

      const params = new URLSearchParams();
      if (category !== "all") {
        params.set("category", category);
      }
      if (query.length > 0) {
        params.set("q", query);
      }
      const queryString = params.toString();
      const endpoint = queryString ? `/api/board?${queryString}` : "/api/board";

      try {
        const response = await fetch(endpoint, {
          method: "GET",
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });

        if (
          !isMountedRef.current ||
          controller.signal.aborted ||
          reqSeq !== boardReqSeqRef.current
        ) {
          return;
        }

        let rawPayload: unknown = null;
        try {
          rawPayload = await response.json();
        } catch {
          rawPayload = null;
        }

        if (
          !isMountedRef.current ||
          controller.signal.aborted ||
          reqSeq !== boardReqSeqRef.current
        ) {
          return;
        }

        if (!response.ok) {
          setBoardError(
            extractErrorMessage(
              rawPayload,
              "Unable to load anonymous dead drops right now."
            )
          );
          setBoardLoading(false);
          setHasLoadedBoard(true);
          return;
        }

        const parsed = BoardListResponseSchema.safeParse(rawPayload);
        if (!parsed.success) {
          setBoardError("Received an unexpected board response format.");
          setBoardLoading(false);
          setHasLoadedBoard(true);
          return;
        }

        setPosts(parsed.data.posts);
        setBoardLoading(false);
        setHasLoadedBoard(true);
        if (announce) {
          announceLive(
            `Loaded ${parsed.data.posts.length} dead ${parsed.data.posts.length === 1 ? "drop" : "drops"}.`
          );
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (
          !isMountedRef.current ||
          controller.signal.aborted ||
          reqSeq !== boardReqSeqRef.current
        ) {
          return;
        }
        setBoardError(
          "Network error while loading the anonymous dead-drop board."
        );
        setBoardLoading(false);
        setHasLoadedBoard(true);
      }
    },
    [announceLive]
  );

  useEffect(() => {
    if (mode !== "board") {
      return;
    }
    const shouldAnnounce = announceNextFetchRef.current;
    announceNextFetchRef.current = false;
    void fetchBoardPosts(boardCategory, boardSearchApplied, shouldAnnounce);
    return () => {
      boardAbortRef.current?.abort();
      boardAbortRef.current = null;
    };
  }, [mode, boardCategory, boardSearchApplied, reloadTick, fetchBoardPosts]);

  const filteredFamousArgs = useMemo(() => {
    const query = famousSearch.trim().toLowerCase();
    return FAMOUS_ARGS.filter((entry) => {
      if (famousStatus !== "all" && entry.status !== famousStatus) {
        return false;
      }
      if (query.length === 0) {
        return true;
      }
      const haystack = [
        entry.title,
        entry.year,
        entry.difficulty,
        entry.summary,
        entry.starterClue,
        entry.sourceLabel,
        ...entry.mechanics,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [famousStatus, famousSearch]);

  const famousStatusCounts = useMemo(() => {
    const counts: Record<FamousStatusFilter, number> = {
      all: FAMOUS_ARGS.length,
      playable: 0,
      archived: 0,
      community: 0,
    };
    for (const entry of FAMOUS_ARGS) {
      counts[entry.status] += 1;
    }
    return counts;
  }, []);

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    currentIndex: number
  ) => {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % MODE_OPTIONS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex =
        (currentIndex - 1 + MODE_OPTIONS.length) % MODE_OPTIONS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = MODE_OPTIONS.length - 1;
    }
    if (nextIndex === null) {
      return;
    }
    const nextOption = MODE_OPTIONS[nextIndex];
    if (!nextOption) {
      return;
    }
    event.preventDefault();
    setMode(nextOption.id);
    tabButtonRefs.current[nextOption.id]?.focus();
  };

  const handleClearFamousFilters = () => {
    setFamousStatus("all");
    setFamousSearch("");
    announceLive("Cleared Famous ARGs filters.");
  };

  const handleBoardSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    announceNextFetchRef.current = true;
    setBoardSearchApplied(boardSearchInput.trim());
    setReloadTick((prev) => prev + 1);
  };

  const handleBoardRefresh = () => {
    announceNextFetchRef.current = true;
    setBoardSearchApplied(boardSearchInput.trim());
    setReloadTick((prev) => prev + 1);
  };

  const handleClearBoardFilters = () => {
    setBoardCategory("all");
    setBoardSearchInput("");
    setBoardSearchApplied("");
    announceLive("Cleared anonymous board filters.");
  };

  const handleComposerSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (composerSubmittingRef.current) {
      return;
    }

    setComposerServerError(null);
    setCreatedBanner(null);

    const validationErrors = validateComposerClient(composer);
    setComposerFieldErrors(validationErrors);
    const firstInvalidKey = COMPOSER_ERROR_FIELD_ORDER.find(
      (key) => validationErrors[key] !== undefined
    );
    if (firstInvalidKey) {
      composerFieldRefs.current[firstInvalidKey]?.focus();
      return;
    }

    composerSubmittingRef.current = true;
    setComposerSubmitting(true);

    const controller = new AbortController();
    mutationControllersRef.current.add(controller);

    try {
      const payloadBody = {
        title: composer.title.trim(),
        codename:
          composer.codename.trim().length > 0
            ? composer.codename.trim()
            : undefined,
        category: composer.category,
        difficulty: composer.difficulty,
        hook: composer.hook.trim(),
        startingUrl:
          composer.startingUrl.trim().length > 0
            ? composer.startingUrl.trim()
            : undefined,
        cipherHint:
          composer.cipherHint.trim().length > 0
            ? composer.cipherHint.trim()
            : undefined,
        secretAnswer:
          composer.secretAnswer.trim().length > 0
            ? composer.secretAnswer.trim()
            : undefined,
      };

      const response = await fetch("/api/board", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payloadBody),
        signal: controller.signal,
      });

      if (!isMountedRef.current || controller.signal.aborted) {
        return;
      }

      let rawPayload: unknown = null;
      try {
        rawPayload = await response.json();
      } catch {
        rawPayload = null;
      }

      if (!isMountedRef.current || controller.signal.aborted) {
        return;
      }

      if (!response.ok) {
        const message = extractErrorMessage(
          rawPayload,
          "Unable to publish dead drop. Check your input and try again."
        );
        setComposerServerError(message);
        return;
      }

      const parsed = BoardCreateResponseSchema.safeParse(rawPayload);
      if (!parsed.success) {
        setComposerServerError(
          "Dead drop was accepted, but the response could not be parsed."
        );
        return;
      }

      const newPost = parsed.data.post;
      boardAbortRef.current?.abort();
      boardAbortRef.current = null;
      boardReqSeqRef.current += 1;
      setBoardLoading(false);

      setPosts((prev) => [
        newPost,
        ...prev.filter((item) => item.id !== newPost.id),
      ]);
      setComposer(INITIAL_COMPOSER_STATE);
      setComposerFieldErrors({});
      setComposerServerError(null);
      setComposerOpen(false);
      setCreatedBanner(
        `Dead-drop "${newPost.title}" published anonymously as ${newPost.codename}.`
      );
      if (
        (boardCategory !== "all" && boardCategory !== newPost.category) ||
        boardSearchInput.trim().length > 0 ||
        boardSearchApplied.length > 0
      ) {
        setBoardCategory("all");
        setBoardSearchInput("");
        setBoardSearchApplied("");
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      if (!isMountedRef.current || controller.signal.aborted) {
        return;
      }
      setComposerServerError(
        "Network error while posting dead drop. Please retry."
      );
    } finally {
      mutationControllersRef.current.delete(controller);
      composerSubmittingRef.current = false;
      if (isMountedRef.current) {
        setComposerSubmitting(false);
      }
    }
  };

  const handleBoostSignal = async (postId: string, postTitle: string) => {
    if (boostedIds[postId] || boostingIds[postId]) {
      return;
    }
    setBoostingIds((prev) => ({ ...prev, [postId]: true }));
    setSignalErrors((prev) => {
      const next = { ...prev };
      delete next[postId];
      return next;
    });

    const controller = new AbortController();
    mutationControllersRef.current.add(controller);

    try {
      const response = await fetch(
        `/api/board/${encodeURIComponent(postId)}/verify`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ action: "signal" }),
          signal: controller.signal,
        }
      );

      if (!isMountedRef.current || controller.signal.aborted) {
        return;
      }

      let rawPayload: unknown = null;
      try {
        rawPayload = await response.json();
      } catch {
        rawPayload = null;
      }

      if (!isMountedRef.current || controller.signal.aborted) {
        return;
      }

      if (!response.ok) {
        const message = extractErrorMessage(
          rawPayload,
          "Unable to boost signal right now."
        );
        setSignalErrors((prev) => ({ ...prev, [postId]: message }));
        return;
      }

      const parsed = BoardSignalResponseSchema.safeParse(rawPayload);
      if (!parsed.success) {
        setSignalErrors((prev) => ({
          ...prev,
          [postId]: "Unexpected response while boosting signal.",
        }));
        return;
      }

      const nextCount = parsed.data.signalCount;
      setPosts((prev) =>
        prev.map((item) =>
          item.id === postId ? { ...item, signalCount: nextCount } : item
        )
      );
      setBoostedIds((prev) => ({ ...prev, [postId]: true }));
      announceLive(
        `Signal boosted for ${postTitle}. Current signals: ${nextCount}.`
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      if (!isMountedRef.current || controller.signal.aborted) {
        return;
      }
      setSignalErrors((prev) => ({
        ...prev,
        [postId]: "Network error while boosting signal.",
      }));
    } finally {
      mutationControllersRef.current.delete(controller);
      if (isMountedRef.current) {
        setBoostingIds((prev) => ({ ...prev, [postId]: false }));
      }
    }
  };

  const handleVerifyAnswer = async (
    event: FormEvent<HTMLFormElement>,
    postId: string
  ) => {
    event.preventDefault();
    if (verifyingIds[postId] || solvedIds[postId]) {
      return;
    }

    const rawGuess = (verifyInputs[postId] ?? "").trim();
    if (rawGuess.length === 0) {
      setVerifyErrors((prev) => ({
        ...prev,
        [postId]: "Enter a candidate answer before verifying.",
      }));
      return;
    }
    if (rawGuess.length > BOARD_ANSWER_MAX) {
      setVerifyErrors((prev) => ({
        ...prev,
        [postId]: `Answer guess must be at most ${BOARD_ANSWER_MAX} characters.`,
      }));
      return;
    }

    setVerifyingIds((prev) => ({ ...prev, [postId]: true }));
    setVerifyErrors((prev) => {
      const next = { ...prev };
      delete next[postId];
      return next;
    });

    const controller = new AbortController();
    mutationControllersRef.current.add(controller);

    try {
      const response = await fetch(
        `/api/board/${encodeURIComponent(postId)}/verify`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ action: "verify", guess: rawGuess }),
          signal: controller.signal,
        }
      );

      if (!isMountedRef.current || controller.signal.aborted) {
        return;
      }

      let rawPayload: unknown = null;
      try {
        rawPayload = await response.json();
      } catch {
        rawPayload = null;
      }

      if (!isMountedRef.current || controller.signal.aborted) {
        return;
      }

      if (!response.ok) {
        const message = extractErrorMessage(
          rawPayload,
          "Unable to verify answer right now."
        );
        setVerifyErrors((prev) => ({ ...prev, [postId]: message }));
        return;
      }

      const parsed = BoardVerifyResponseSchema.safeParse(rawPayload);
      if (!parsed.success) {
        setVerifyErrors((prev) => ({
          ...prev,
          [postId]: "Unexpected verification response.",
        }));
        return;
      }

      const { solved, solveCount } = parsed.data;
      setPosts((prev) =>
        prev.map((item) =>
          item.id === postId ? { ...item, solveCount } : item
        )
      );

      if (solved) {
        setSolvedIds((prev) => ({ ...prev, [postId]: true }));
        setVerifyInputs((prev) => ({ ...prev, [postId]: "" }));
      } else {
        setVerifyErrors((prev) => ({
          ...prev,
          [postId]:
            "Not a match. Check cipher shift, formatting, or spacing and try again.",
        }));
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      if (!isMountedRef.current || controller.signal.aborted) {
        return;
      }
      setVerifyErrors((prev) => ({
        ...prev,
        [postId]: "Network error while verifying answer.",
      }));
    } finally {
      mutationControllersRef.current.delete(controller);
      if (isMountedRef.current) {
        setVerifyingIds((prev) => ({ ...prev, [postId]: false }));
      }
    }
  };

  const hasActiveFamousFilters =
    famousStatus !== "all" || famousSearch.trim().length > 0;
  const hasActiveBoardFilters =
    boardCategory !== "all" || boardSearchApplied.length > 0;

  return (
    <div className="space-y-5">
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveStatus}
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <span className="font-mono text-xs tracking-[0.16em] text-zinc-400 uppercase">
            ARG Archive &amp; Community Dead-Drop Board
          </span>
          <h1 className="mt-1 bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-3xl font-semibold tracking-[-0.04em] text-transparent">
            ARG Hub
          </h1>
        </div>

        <div
          role="tablist"
          aria-label="ARG Hub Mode"
          className="inline-flex flex-wrap items-center gap-2 rounded-2xl border border-white/[0.08] bg-[#0a0a0a] p-1.5 sm:rounded-full"
        >
          {MODE_OPTIONS.map((option, idx) => {
            const active = option.id === mode;
            return (
              <button
                key={option.id}
                ref={(el) => {
                  tabButtonRefs.current[option.id] = el;
                }}
                id={`arghub-tab-${option.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={active ? `arghub-panel-${option.id}` : undefined}
                tabIndex={active ? 0 : -1}
                onClick={() => setMode(option.id)}
                onKeyDown={(event) => handleTabKeyDown(event, idx)}
                className={[
                  "min-h-11 rounded-full px-4 text-xs font-medium transition-colors",
                  FOCUS_RING_CLASS,
                  active
                    ? "bg-white text-black"
                    : "text-zinc-300 hover:bg-white/[0.05] hover:text-white",
                ].join(" ")}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {mode === "famous" ? (
        <div
          role="tabpanel"
          id="arghub-panel-famous"
          aria-labelledby="arghub-tab-famous"
          className="space-y-4"
        >
          <ObsidianCard>
            <div className="space-y-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                <div className="space-y-2">
                  <span className="block font-mono text-xs tracking-[0.12em] text-zinc-400 uppercase">
                    Filter by Trail Status
                  </span>
                  <div
                    className="flex flex-wrap items-center gap-2"
                    role="group"
                    aria-label="Filter famous ARGs by status"
                  >
                    {FAMOUS_STATUS_OPTIONS.map((option) => {
                      const active = famousStatus === option.id;
                      const count = famousStatusCounts[option.id];
                      return (
                        <button
                          key={option.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setFamousStatus(option.id);
                            announceLive(
                              `Filtered Famous ARGs by ${option.label}.`
                            );
                          }}
                          className={[
                            "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-xs font-medium transition-colors",
                            FOCUS_RING_CLASS,
                            active
                              ? "border-white bg-white text-black"
                              : "border-white/[0.1] bg-[#111111] text-zinc-300 hover:border-white/[0.2] hover:text-white",
                          ].join(" ")}
                        >
                          <span>{option.label}</span>
                          <span
                            className={[
                              "font-mono text-[11px]",
                              active ? "text-zinc-700" : "text-zinc-400",
                            ].join(" ")}
                          >
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="w-full min-w-0 lg:max-w-sm">
                  <label
                    htmlFor="famous-args-search"
                    className="mb-1.5 block font-mono text-xs tracking-[0.12em] text-zinc-400 uppercase"
                  >
                    Search Archive
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="relative min-w-0 flex-1">
                      <Search
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400"
                      />
                      <input
                        id="famous-args-search"
                        type="search"
                        value={famousSearch}
                        onChange={(event) => setFamousSearch(event.target.value)}
                        placeholder="Title, cipher, steganography, year..."
                        className={SEARCH_INPUT_CLASS}
                      />
                    </div>
                    {famousSearch.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setFamousSearch("");
                          announceLive("Cleared archive search.");
                        }}
                        aria-label="Clear archive search"
                        className={[
                          "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border border-white/[0.12] bg-[#111111] text-zinc-300 transition-colors hover:border-white/[0.22] hover:text-white",
                          FOCUS_RING_CLASS,
                        ].join(" ")}
                      >
                        <X aria-hidden="true" className="h-4 w-4" />
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3 text-xs text-zinc-400">
                <p>
                  Showing{" "}
                  <span className="font-mono text-white">
                    {filteredFamousArgs.length}
                  </span>{" "}
                  of{" "}
                  <span className="font-mono text-white">
                    {FAMOUS_ARGS.length}
                  </span>{" "}
                  curated trails.
                </p>
                {hasActiveFamousFilters ? (
                  <button
                    type="button"
                    onClick={handleClearFamousFilters}
                    className={[
                      "inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/[0.12] bg-[#111111] px-3.5 text-xs font-medium text-zinc-200 transition-colors hover:border-white/[0.25] hover:text-white",
                      FOCUS_RING_CLASS,
                    ].join(" ")}
                  >
                    <X aria-hidden="true" className="h-3.5 w-3.5" />
                    Clear Filters
                  </button>
                ) : null}
              </div>
            </div>
          </ObsidianCard>

          {filteredFamousArgs.length === 0 ? (
            <ObsidianCard>
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <Compass
                  aria-hidden="true"
                  className="h-8 w-8 text-zinc-400"
                />
                <h2 className="mt-3 text-lg font-semibold text-white">
                  No matching ARGs found
                </h2>
                <p className="mt-1 max-w-md text-sm text-zinc-400">
                  Try another keyword or reset the status filter to inspect all
                  curated trails.
                </p>
                <button
                  type="button"
                  onClick={handleClearFamousFilters}
                  className={[
                    "mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-white px-5 text-sm font-medium text-black transition-colors hover:bg-zinc-200",
                    FOCUS_RING_CLASS,
                  ].join(" ")}
                >
                  Clear Filters
                </button>
              </div>
            </ObsidianCard>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {filteredFamousArgs.map((entry, idx) => {
                const statusBadgeClass =
                  entry.status === "playable"
                    ? "border-[#4ade80]/30 bg-[#4ade80]/10 text-[#4ade80]"
                    : entry.status === "community"
                      ? "border-white/[0.22] bg-white/[0.08] text-white"
                      : "border-white/[0.12] bg-[#111111] text-zinc-300";

                const statusLabel =
                  entry.status === "playable"
                    ? "PLAYABLE LIVE"
                    : entry.status === "community"
                      ? "COMMUNITY"
                      : "ARCHIVED";

                return (
                  <ObsidianCard
                    key={entry.id}
                    interactive
                    delay={Math.min(idx * 0.04, 0.2)}
                    className="flex flex-col"
                  >
                    <div className="flex h-full flex-col gap-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={[
                              "inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium tracking-[0.08em] uppercase",
                              statusBadgeClass,
                            ].join(" ")}
                          >
                            {statusLabel}
                          </span>
                          <span className="inline-flex items-center rounded-full border border-white/[0.1] bg-[#111111] px-2.5 py-0.5 font-mono text-[11px] text-zinc-300">
                            {entry.difficulty}
                          </span>
                        </div>
                        <span className="font-mono text-xs text-zinc-400">
                          {entry.year}
                        </span>
                      </div>

                      <div className="min-w-0 space-y-1.5">
                        <h2 className="break-words text-xl font-semibold tracking-[-0.02em] text-white">
                          {entry.title}
                        </h2>
                        <p className="font-mono text-xs text-zinc-400">
                          Source: {entry.sourceLabel}
                        </p>
                        <p className="pt-1 text-sm leading-relaxed text-zinc-300">
                          {entry.summary}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {entry.mechanics.map((mechanic) => (
                          <span
                            key={mechanic}
                            className="rounded-lg border border-white/[0.08] bg-[#111111] px-2.5 py-1 font-mono text-xs text-zinc-300"
                          >
                            {mechanic}
                          </span>
                        ))}
                      </div>

                      <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-3.5">
                        <span className="block font-mono text-[11px] tracking-[0.14em] text-zinc-400 uppercase">
                          Starter Clue
                        </span>
                        <p className="mt-1.5 break-words font-mono text-xs leading-relaxed text-zinc-200">
                          {entry.starterClue}
                        </p>
                      </div>

                      <div className="mt-auto grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                        <a
                          href={entry.officialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open Trail: ${entry.title}`}
                          className={[
                            "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-white px-4 text-xs font-semibold text-black transition-colors hover:bg-zinc-200",
                            FOCUS_RING_CLASS,
                          ].join(" ")}
                        >
                          <span>Open Trail</span>
                          <ArrowUpRight
                            aria-hidden="true"
                            className="h-4 w-4 shrink-0"
                          />
                        </a>
                        <button
                          type="button"
                          aria-label={`${entry.practiceLabel} for ${entry.title}`}
                          onClick={() => onNavigateTab(entry.practiceTab)}
                          className={[
                            "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-white/[0.14] bg-[#111111] px-4 text-xs font-medium text-white transition-colors hover:border-white/[0.28] hover:bg-white/[0.06]",
                            FOCUS_RING_CLASS,
                          ].join(" ")}
                        >
                          <span className="truncate">{entry.practiceLabel}</span>
                        </button>
                      </div>
                    </div>
                  </ObsidianCard>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div
          role="tabpanel"
          id="arghub-panel-board"
          aria-labelledby="arghub-tab-board"
          className="space-y-4"
        >
          <ObsidianCard>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Radio
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-[#4ade80]"
                  />
                  <h2 className="text-lg font-semibold text-white">
                    Anonymous Dead-Drop Board
                  </h2>
                </div>
                <p className="text-sm text-zinc-300">
                  Drop an anonymous ARG trailhead or test your skills against
                  community ciphers, signals, and OSINT leads.
                </p>
              </div>

              <button
                type="button"
                aria-expanded={composerOpen}
                aria-controls={composerOpen ? "dead-drop-composer" : undefined}
                onClick={() => {
                  setComposerOpen((prev) => !prev);
                  setComposerServerError(null);
                }}
                className={[
                  "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full px-5 text-xs font-semibold transition-colors",
                  FOCUS_RING_CLASS,
                  composerOpen
                    ? "border border-white/[0.16] bg-[#111111] text-white hover:border-white/[0.3]"
                    : "bg-white text-black hover:bg-zinc-200",
                ].join(" ")}
              >
                {composerOpen ? (
                  <>
                    <X aria-hidden="true" className="h-4 w-4" />
                    <span>Close Composer</span>
                  </>
                ) : (
                  <>
                    <Plus aria-hidden="true" className="h-4 w-4" />
                    <span>Post Anonymous ARG</span>
                  </>
                )}
              </button>
            </div>

            {createdBanner ? (
              <div
                role="status"
                className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#4ade80]/30 bg-[#4ade80]/10 px-4 py-3 text-xs text-[#4ade80]"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <CheckCircle2
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0"
                  />
                  <span className="min-w-0 flex-1 break-words font-medium">
                    {createdBanner}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setCreatedBanner(null)}
                  aria-label="Dismiss confirmation"
                  className={[
                    "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl text-[#4ade80] transition-colors hover:bg-[#4ade80]/15",
                    FOCUS_RING_CLASS,
                  ].join(" ")}
                >
                  <X aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>
            ) : null}
          </ObsidianCard>

          {composerOpen ? (
            <ObsidianCard>
              <form
                id="dead-drop-composer"
                onSubmit={(event) => void handleComposerSubmit(event)}
                noValidate
                className="space-y-5"
              >
                <div className="flex items-start gap-3 rounded-2xl border border-white/[0.1] bg-[#111111] p-4">
                  <Lock
                    aria-hidden="true"
                    className="mt-0.5 h-4 w-4 shrink-0 text-zinc-300"
                  />
                  <p className="min-w-0 flex-1 text-xs leading-relaxed text-zinc-300">
                    No account required. Plaintext answers are hashed with
                    SHA-256 on the server and never exposed.
                  </p>
                </div>

                {composerServerError ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-2xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-xs text-red-200"
                  >
                    <ShieldAlert
                      aria-hidden="true"
                      className="mt-0.5 h-4 w-4 shrink-0 text-red-300"
                    />
                    <span className="min-w-0 flex-1 break-words">
                      {composerServerError}
                    </span>
                  </div>
                ) : null}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="composer-title"
                        className="font-mono text-xs tracking-[0.08em] text-zinc-300 uppercase"
                      >
                        Title <span aria-hidden="true">*</span>
                      </label>
                      <span className="shrink-0 font-mono text-[11px] text-zinc-400">
                        {composer.title.length}/{BOARD_TITLE_MAX}
                      </span>
                    </div>
                    <input
                      ref={(el) => {
                        composerFieldRefs.current.title = el;
                      }}
                      id="composer-title"
                      type="text"
                      required
                      maxLength={BOARD_TITLE_MAX}
                      value={composer.title}
                      onChange={(event) => {
                        setComposer((prev) => ({
                          ...prev,
                          title: event.target.value,
                        }));
                        setComposerFieldErrors((prev) => ({
                          ...prev,
                          title: undefined,
                        }));
                      }}
                      placeholder="Station 09 Intercept"
                      aria-invalid={Boolean(composerFieldErrors.title)}
                      aria-describedby={
                        composerFieldErrors.title
                          ? "composer-title-error"
                          : undefined
                      }
                      className={INPUT_BASE_CLASS}
                    />
                    {composerFieldErrors.title ? (
                      <p
                        id="composer-title-error"
                        role="alert"
                        className="text-xs text-red-300"
                      >
                        {composerFieldErrors.title}
                      </p>
                    ) : null}
                  </div>

                  <div className="min-w-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="composer-codename"
                        className="font-mono text-xs tracking-[0.08em] text-zinc-300 uppercase"
                      >
                        Codename (optional)
                      </label>
                      <span className="shrink-0 font-mono text-[11px] text-zinc-400">
                        {composer.codename.length}/{BOARD_CODENAME_MAX}
                      </span>
                    </div>
                    <input
                      ref={(el) => {
                        composerFieldRefs.current.codename = el;
                      }}
                      id="composer-codename"
                      type="text"
                      maxLength={BOARD_CODENAME_MAX}
                      value={composer.codename}
                      onChange={(event) => {
                        setComposer((prev) => ({
                          ...prev,
                          codename: event.target.value,
                        }));
                        setComposerFieldErrors((prev) => ({
                          ...prev,
                          codename: undefined,
                        }));
                      }}
                      placeholder="Leave blank for ANON-XXXX"
                      aria-invalid={Boolean(composerFieldErrors.codename)}
                      aria-describedby={
                        composerFieldErrors.codename
                          ? "composer-codename-error composer-codename-help"
                          : "composer-codename-help"
                      }
                      className={INPUT_BASE_CLASS}
                    />
                    <p
                      id="composer-codename-help"
                      className="text-xs text-zinc-400"
                    >
                      Blank codenames receive a random server handle.
                    </p>
                    {composerFieldErrors.codename ? (
                      <p
                        id="composer-codename-error"
                        role="alert"
                        className="text-xs text-red-300"
                      >
                        {composerFieldErrors.codename}
                      </p>
                    ) : null}
                  </div>

                  <div className="min-w-0 space-y-1.5">
                    <label
                      htmlFor="composer-category"
                      className="block font-mono text-xs tracking-[0.08em] text-zinc-300 uppercase"
                    >
                      Category <span aria-hidden="true">*</span>
                    </label>
                    <select
                      id="composer-category"
                      required
                      value={composer.category}
                      onChange={(event) => {
                        const value = event.target.value;
                        if (isBoardCategoryValue(value)) {
                          setComposer((prev) => ({ ...prev, category: value }));
                        }
                      }}
                      className={INPUT_BASE_CLASS}
                    >
                      {BOARD_CATEGORY_OPTIONS.map((option) => (
                        <option
                          key={option.id}
                          value={option.id}
                          className="bg-[#0a0a0a] text-white"
                        >
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="min-w-0 space-y-1.5">
                    <label
                      htmlFor="composer-difficulty"
                      className="block font-mono text-xs tracking-[0.08em] text-zinc-300 uppercase"
                    >
                      Difficulty <span aria-hidden="true">*</span>
                    </label>
                    <select
                      id="composer-difficulty"
                      required
                      value={composer.difficulty}
                      onChange={(event) => {
                        const value = event.target.value;
                        if (isBoardDifficultyValue(value)) {
                          setComposer((prev) => ({
                            ...prev,
                            difficulty: value,
                          }));
                        }
                      }}
                      className={INPUT_BASE_CLASS}
                    >
                      {BOARD_DIFFICULTY_OPTIONS.map((option) => (
                        <option
                          key={option}
                          value={option}
                          className="bg-[#0a0a0a] text-white"
                        >
                          {option}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="composer-hook"
                      className="font-mono text-xs tracking-[0.08em] text-zinc-300 uppercase"
                    >
                      Clue / Trailhead Hook <span aria-hidden="true">*</span>
                    </label>
                    <span className="shrink-0 font-mono text-[11px] text-zinc-400">
                      {composer.hook.length}/{BOARD_HOOK_MAX}
                    </span>
                  </div>
                  <textarea
                    ref={(el) => {
                      composerFieldRefs.current.hook = el;
                    }}
                    id="composer-hook"
                    rows={4}
                    required
                    maxLength={BOARD_HOOK_MAX}
                    value={composer.hook}
                    onChange={(event) => {
                      setComposer((prev) => ({
                        ...prev,
                        hook: event.target.value,
                      }));
                      setComposerFieldErrors((prev) => ({
                        ...prev,
                        hook: undefined,
                      }));
                    }}
                    placeholder="Paste your ciphertext, transmission log, coordinates, or opening trailhead clue..."
                    aria-invalid={Boolean(composerFieldErrors.hook)}
                    aria-describedby={
                      composerFieldErrors.hook
                        ? "composer-hook-error composer-hook-help"
                        : "composer-hook-help"
                    }
                    className={[INPUT_BASE_CLASS, "min-h-28 font-mono"].join(" ")}
                  />
                  <p id="composer-hook-help" className="text-xs text-zinc-400">
                    Minimum {BOARD_HOOK_MIN} characters. Plain text only.
                  </p>
                  {composerFieldErrors.hook ? (
                    <p
                      id="composer-hook-error"
                      role="alert"
                      className="text-xs text-red-300"
                    >
                      {composerFieldErrors.hook}
                    </p>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="min-w-0 space-y-1.5">
                    <label
                      htmlFor="composer-url"
                      className="block font-mono text-xs tracking-[0.08em] text-zinc-300 uppercase"
                    >
                      Starting HTTPS URL (optional)
                    </label>
                    <input
                      ref={(el) => {
                        composerFieldRefs.current.startingUrl = el;
                      }}
                      id="composer-url"
                      type="url"
                      maxLength={BOARD_URL_MAX}
                      value={composer.startingUrl}
                      onChange={(event) => {
                        setComposer((prev) => ({
                          ...prev,
                          startingUrl: event.target.value,
                        }));
                        setComposerFieldErrors((prev) => ({
                          ...prev,
                          startingUrl: undefined,
                        }));
                      }}
                      placeholder="https://example.org/trailhead"
                      aria-invalid={Boolean(composerFieldErrors.startingUrl)}
                      aria-describedby={
                        composerFieldErrors.startingUrl
                          ? "composer-url-error"
                          : undefined
                      }
                      className={INPUT_BASE_CLASS}
                    />
                    {composerFieldErrors.startingUrl ? (
                      <p
                        id="composer-url-error"
                        role="alert"
                        className="text-xs text-red-300"
                      >
                        {composerFieldErrors.startingUrl}
                      </p>
                    ) : null}
                  </div>

                  <div className="min-w-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="composer-hint"
                        className="font-mono text-xs tracking-[0.08em] text-zinc-300 uppercase"
                      >
                        Cipher / Mechanic Hint (optional)
                      </label>
                      <span className="shrink-0 font-mono text-[11px] text-zinc-400">
                        {composer.cipherHint.length}/{BOARD_HINT_MAX}
                      </span>
                    </div>
                    <input
                      ref={(el) => {
                        composerFieldRefs.current.cipherHint = el;
                      }}
                      id="composer-hint"
                      type="text"
                      maxLength={BOARD_HINT_MAX}
                      value={composer.cipherHint}
                      onChange={(event) => {
                        setComposer((prev) => ({
                          ...prev,
                          cipherHint: event.target.value,
                        }));
                        setComposerFieldErrors((prev) => ({
                          ...prev,
                          cipherHint: undefined,
                        }));
                      }}
                      placeholder="Caesar shift -3 or Base64 ASCII"
                      aria-invalid={Boolean(composerFieldErrors.cipherHint)}
                      aria-describedby={
                        composerFieldErrors.cipherHint
                          ? "composer-hint-error"
                          : undefined
                      }
                      className={INPUT_BASE_CLASS}
                    />
                    {composerFieldErrors.cipherHint ? (
                      <p
                        id="composer-hint-error"
                        role="alert"
                        className="text-xs text-red-300"
                      >
                        {composerFieldErrors.cipherHint}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="composer-secret-answer"
                      className="font-mono text-xs tracking-[0.08em] text-zinc-300 uppercase"
                    >
                      Secret Answer (optional)
                    </label>
                    <span className="shrink-0 font-mono text-[11px] text-zinc-400">
                      {composer.secretAnswer.length}/{BOARD_ANSWER_MAX}
                    </span>
                  </div>
                  <input
                    ref={(el) => {
                      composerFieldRefs.current.secretAnswer = el;
                    }}
                    id="composer-secret-answer"
                    type="text"
                    autoComplete="off"
                    maxLength={BOARD_ANSWER_MAX}
                    value={composer.secretAnswer}
                    onChange={(event) => {
                      setComposer((prev) => ({
                        ...prev,
                        secretAnswer: event.target.value,
                      }));
                      setComposerFieldErrors((prev) => ({
                        ...prev,
                        secretAnswer: undefined,
                      }));
                    }}
                    placeholder="MIDNIGHT RELAY"
                    aria-invalid={Boolean(composerFieldErrors.secretAnswer)}
                    aria-describedby={
                      composerFieldErrors.secretAnswer
                        ? "composer-answer-error composer-answer-help"
                        : "composer-answer-help"
                    }
                    className={[INPUT_BASE_CLASS, "font-mono"].join(" ")}
                  />
                  <p id="composer-answer-help" className="text-xs text-zinc-400">
                    Case-insensitive. Enables anonymous answer verification on
                    your dead drop without revealing the plaintext solution.
                  </p>
                  {composerFieldErrors.secretAnswer ? (
                    <p
                      id="composer-answer-error"
                      role="alert"
                      className="text-xs text-red-300"
                    >
                      {composerFieldErrors.secretAnswer}
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={composerSubmitting}
                    onClick={() => {
                      setComposerOpen(false);
                      setComposerServerError(null);
                    }}
                    className={[
                      "inline-flex min-h-11 items-center justify-center rounded-full border border-white/[0.14] bg-[#111111] px-5 text-xs font-medium text-zinc-200 transition-colors hover:border-white/[0.28] hover:text-white disabled:cursor-not-allowed disabled:opacity-50",
                      FOCUS_RING_CLASS,
                    ].join(" ")}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={composerSubmitting}
                    className={[
                      "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-white px-6 text-xs font-semibold text-black transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-60",
                      FOCUS_RING_CLASS,
                    ].join(" ")}
                  >
                    {composerSubmitting ? (
                      <>
                        <Loader2
                          aria-hidden="true"
                          className="h-4 w-4 animate-spin motion-reduce:animate-none"
                        />
                        <span>Posting...</span>
                      </>
                    ) : (
                      <span>Post Dead-Drop</span>
                    )}
                  </button>
                </div>
              </form>
            </ObsidianCard>
          ) : null}

          <ObsidianCard>
            <div className="space-y-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                <div className="space-y-2">
                  <span className="block font-mono text-xs tracking-[0.12em] text-zinc-400 uppercase">
                    Filter by Category
                  </span>
                  <div
                    className="flex flex-wrap items-center gap-2"
                    role="group"
                    aria-label="Filter dead drops by category"
                  >
                    {BOARD_CATEGORY_FILTERS.map((option) => {
                      const active = boardCategory === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setBoardCategory(option.id);
                            announceLive(`Filtered board by ${option.label}.`);
                          }}
                          className={[
                            "inline-flex min-h-11 items-center rounded-full border px-4 text-xs font-medium transition-colors",
                            FOCUS_RING_CLASS,
                            active
                              ? "border-white bg-white text-black"
                              : "border-white/[0.1] bg-[#111111] text-zinc-300 hover:border-white/[0.2] hover:text-white",
                          ].join(" ")}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <form
                  onSubmit={handleBoardSearchSubmit}
                  className="flex w-full min-w-0 flex-wrap items-end gap-2 lg:max-w-md"
                >
                  <div className="min-w-[180px] flex-1">
                    <label
                      htmlFor="board-search-input"
                      className="mb-1.5 block font-mono text-xs tracking-[0.12em] text-zinc-400 uppercase"
                    >
                      Search Dead Drops
                    </label>
                    <div className="relative min-w-0">
                      <Search
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400"
                      />
                      <input
                        id="board-search-input"
                        type="search"
                        maxLength={BOARD_SEARCH_MAX}
                        value={boardSearchInput}
                        onChange={(event) =>
                          setBoardSearchInput(event.target.value)
                        }
                        placeholder="Codename, clue text, cipher..."
                        className={SEARCH_INPUT_CLASS}
                      />
                    </div>
                  </div>

                  {boardSearchInput.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setBoardSearchInput("");
                        setBoardSearchApplied("");
                        announceLive("Cleared board search.");
                      }}
                      aria-label="Clear board search"
                      className={[
                        "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border border-white/[0.12] bg-[#111111] text-zinc-300 transition-colors hover:border-white/[0.24] hover:text-white",
                        FOCUS_RING_CLASS,
                      ].join(" ")}
                    >
                      <X aria-hidden="true" className="h-4 w-4" />
                    </button>
                  ) : null}

                  <button
                    type="button"
                    disabled={boardLoading}
                    onClick={handleBoardRefresh}
                    className={[
                      "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-[#111111] px-4 text-xs font-medium text-zinc-200 transition-colors hover:border-white/[0.25] hover:text-white disabled:cursor-not-allowed disabled:opacity-60",
                      FOCUS_RING_CLASS,
                    ].join(" ")}
                  >
                    <RefreshCw
                      aria-hidden="true"
                      className={[
                        "h-4 w-4",
                        boardLoading
                          ? "animate-spin motion-reduce:animate-none"
                          : "",
                      ].join(" ")}
                    />
                    <span>Refresh</span>
                  </button>
                </form>
              </div>
            </div>
          </ObsidianCard>

          {boardError ? (
            <ObsidianCard>
              <div
                role="alert"
                className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 flex-1 items-start gap-2.5 text-sm text-red-200">
                  <ShieldAlert
                    aria-hidden="true"
                    className="mt-0.5 h-5 w-5 shrink-0 text-red-300"
                  />
                  <span className="min-w-0 flex-1 break-words">
                    {boardError}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    announceNextFetchRef.current = true;
                    setReloadTick((prev) => prev + 1);
                  }}
                  className={[
                    "inline-flex min-h-11 shrink-0 items-center justify-center rounded-full bg-white px-5 text-xs font-semibold text-black transition-colors hover:bg-zinc-200",
                    FOCUS_RING_CLASS,
                  ].join(" ")}
                >
                  Retry
                </button>
              </div>
            </ObsidianCard>
          ) : null}

          {boardLoading && (!hasLoadedBoard || posts.length === 0) ? (
            <div
              role="status"
              className="space-y-4"
              aria-busy="true"
              aria-label="Loading dead drops"
            >
              {[0, 1, 2].map((skeletonIdx) => (
                <ObsidianCard key={skeletonIdx}>
                  <div className="animate-pulse space-y-4 motion-reduce:animate-none">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="h-6 w-24 rounded-full bg-white/[0.08]" />
                        <div className="h-6 w-16 rounded-full bg-white/[0.06]" />
                      </div>
                      <div className="h-4 w-32 rounded bg-white/[0.06]" />
                    </div>
                    <div className="h-6 w-2/3 rounded bg-white/[0.1]" />
                    <div className="h-20 w-full rounded-2xl bg-white/[0.06]" />
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="h-11 w-32 rounded-full bg-white/[0.08]" />
                      <div className="h-11 w-40 rounded-full bg-white/[0.06]" />
                    </div>
                  </div>
                </ObsidianCard>
              ))}
            </div>
          ) : !boardLoading && posts.length === 0 && !boardError ? (
            <ObsidianCard>
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <Radio aria-hidden="true" className="h-8 w-8 text-zinc-400" />
                <h3 className="mt-3 text-lg font-semibold text-white">
                  No dead drops match these filters
                </h3>
                <p className="mt-1 max-w-md text-sm text-zinc-400">
                  {hasActiveBoardFilters
                    ? "Reset your category or search query to inspect the full feed."
                    : "Be the first investigator to publish an anonymous trailhead."}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                  {hasActiveBoardFilters ? (
                    <button
                      type="button"
                      onClick={handleClearBoardFilters}
                      className={[
                        "inline-flex min-h-11 items-center justify-center rounded-full bg-white px-5 text-xs font-semibold text-black transition-colors hover:bg-zinc-200",
                        FOCUS_RING_CLASS,
                      ].join(" ")}
                    >
                      Clear Filters
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setComposerOpen(true)}
                      className={[
                        "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-white px-5 text-xs font-semibold text-black transition-colors hover:bg-zinc-200",
                        FOCUS_RING_CLASS,
                      ].join(" ")}
                    >
                      <Plus aria-hidden="true" className="h-4 w-4" />
                      <span>Post Anonymous ARG</span>
                    </button>
                  )}
                </div>
              </div>
            </ObsidianCard>
          ) : (
            <div className="space-y-4">
              {posts.map((post) => {
                const isHintOpen = Boolean(expandedHints[post.id]);
                const isBoosted = Boolean(boostedIds[post.id]);
                const isBoosting = Boolean(boostingIds[post.id]);
                const signalError = signalErrors[post.id];
                const isSolved = Boolean(solvedIds[post.id]);
                const isVerifying = Boolean(verifyingIds[post.id]);
                const verifyError = verifyErrors[post.id];
                const guessValue = verifyInputs[post.id] ?? "";
                const safeTrailUrl = getSafeExternalUrl(post.startingUrl);

                return (
                  <ObsidianCard key={post.id}>
                    <article
                      aria-labelledby={`dead-drop-title-${post.id}`}
                      className="space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <span className="max-w-full truncate rounded-full border border-white/[0.14] bg-[#111111] px-3 py-1 font-mono text-xs font-medium text-white">
                            {post.codename}
                          </span>
                          <span className="rounded-full border border-white/[0.1] bg-[#111111] px-2.5 py-0.5 font-mono text-[11px] text-zinc-300 uppercase">
                            {getCategoryLabel(post.category)}
                          </span>
                          <span className="rounded-full border border-white/[0.1] bg-[#111111] px-2.5 py-0.5 font-mono text-[11px] text-zinc-300">
                            {post.difficulty}
                          </span>
                          {isSolved ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#4ade80]/30 bg-[#4ade80]/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#4ade80] uppercase">
                              <CheckCircle2
                                aria-hidden="true"
                                className="h-3.5 w-3.5"
                              />
                              SOLVED
                            </span>
                          ) : null}
                        </div>

                        <time
                          dateTime={post.createdAt}
                          className="font-mono text-xs text-zinc-400"
                        >
                          {formatUtcTimestamp(post.createdAt)}
                        </time>
                      </div>

                      <h3
                        id={`dead-drop-title-${post.id}`}
                        className="min-w-0 break-words text-xl font-semibold tracking-[-0.02em] text-white"
                      >
                        {post.title}
                      </h3>

                      <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-4">
                        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-zinc-200">
                          {post.hook}
                        </p>
                      </div>

                      {post.cipherHint || safeTrailUrl ? (
                        <div className="flex flex-wrap items-center gap-2">
                          {post.cipherHint ? (
                            <button
                              type="button"
                              aria-expanded={isHintOpen}
                              aria-controls={
                                isHintOpen
                                  ? `dead-drop-hint-${post.id}`
                                  : undefined
                              }
                              aria-label={`${isHintOpen ? "Hide Hint" : "Show Hint"} for ${post.title}`}
                              onClick={() =>
                                setExpandedHints((prev) => ({
                                  ...prev,
                                  [post.id]: !prev[post.id],
                                }))
                              }
                              className={[
                                "inline-flex min-h-11 items-center gap-2 rounded-full border border-white/[0.12] bg-[#111111] px-4 text-xs font-medium text-zinc-200 transition-colors hover:border-white/[0.24] hover:text-white",
                                FOCUS_RING_CLASS,
                              ].join(" ")}
                            >
                              <KeyRound
                                aria-hidden="true"
                                className="h-3.5 w-3.5 shrink-0"
                              />
                              <span>
                                {isHintOpen ? "Hide Hint" : "Show Hint"}
                              </span>
                              {isHintOpen ? (
                                <ChevronUp
                                  aria-hidden="true"
                                  className="h-4 w-4 shrink-0"
                                />
                              ) : (
                                <ChevronDown
                                  aria-hidden="true"
                                  className="h-4 w-4 shrink-0"
                                />
                              )}
                            </button>
                          ) : null}

                          {safeTrailUrl ? (
                            <a
                              href={safeTrailUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Open Trail (${getUrlDisplayHost(safeTrailUrl)}) for ${post.title}`}
                              className={[
                                "inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-full border border-white/[0.16] bg-[#111111] px-4 text-xs font-medium text-white transition-colors hover:border-white/[0.3] hover:bg-white/[0.06]",
                                FOCUS_RING_CLASS,
                              ].join(" ")}
                            >
                              <span className="truncate">
                                Open Trail ({getUrlDisplayHost(safeTrailUrl)})
                              </span>
                              <ArrowUpRight
                                aria-hidden="true"
                                className="h-4 w-4 shrink-0"
                              />
                            </a>
                          ) : null}
                        </div>
                      ) : null}

                      {post.cipherHint && isHintOpen ? (
                        <div
                          id={`dead-drop-hint-${post.id}`}
                          className="rounded-2xl border border-white/[0.1] bg-[#000000] p-3.5"
                        >
                          <span className="block font-mono text-[11px] tracking-[0.14em] text-zinc-400 uppercase">
                            Cipher / Mechanic Hint
                          </span>
                          <p className="mt-1 break-words font-mono text-xs text-zinc-200">
                            {post.cipherHint}
                          </p>
                        </div>
                      ) : null}

                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-3">
                        <div className="flex flex-wrap items-center gap-4 font-mono text-xs text-zinc-300">
                          <span className="inline-flex items-center gap-1.5">
                            <ShieldCheck
                              aria-hidden="true"
                              className="h-4 w-4 text-[#4ade80]"
                            />
                            <span>
                              {post.solveCount}{" "}
                              {post.solveCount === 1 ? "solve" : "solves"}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Zap
                              aria-hidden="true"
                              className="h-4 w-4 text-zinc-300"
                            />
                            <span>
                              {post.signalCount}{" "}
                              {post.signalCount === 1 ? "signal" : "signals"}
                            </span>
                          </span>
                        </div>

                        <button
                          type="button"
                          disabled={isBoosted || isBoosting}
                          aria-label={`${isBoosted ? "Signal Boosted" : "Boost Signal"} for ${post.title}`}
                          onClick={() =>
                            void handleBoostSignal(post.id, post.title)
                          }
                          className={[
                            "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border px-4 text-xs font-medium transition-colors disabled:cursor-not-allowed",
                            FOCUS_RING_CLASS,
                            isBoosted
                              ? "border-[#4ade80]/30 bg-[#4ade80]/10 text-[#4ade80]"
                              : "border-white/[0.14] bg-[#111111] text-white hover:border-white/[0.28] hover:bg-white/[0.06] disabled:opacity-60",
                          ].join(" ")}
                        >
                          {isBoosting ? (
                            <Loader2
                              aria-hidden="true"
                              className="h-4 w-4 animate-spin motion-reduce:animate-none"
                            />
                          ) : (
                            <Zap aria-hidden="true" className="h-4 w-4" />
                          )}
                          <span>
                            {isBoosted ? "Signal Boosted" : "Boost Signal"}
                          </span>
                        </button>
                      </div>

                      {signalError ? (
                        <p role="alert" className="text-xs text-red-300">
                          {signalError}
                        </p>
                      ) : null}

                      {post.hasAnswerCheck ? (
                        <div className="border-t border-white/[0.08] pt-4">
                          {isSolved ? (
                            <div
                              role="status"
                              className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-[#4ade80]/30 bg-[#4ade80]/10 px-4 py-3 text-xs text-[#4ade80]"
                            >
                              <CheckCircle2
                                aria-hidden="true"
                                className="h-4 w-4 shrink-0"
                              />
                              <span className="font-mono font-semibold tracking-[0.08em] uppercase">
                                SOLVED
                              </span>
                              <span className="min-w-0 flex-1 break-words text-zinc-200">
                                Your answer matched the hashed dead-drop key.
                              </span>
                            </div>
                          ) : (
                            <form
                              onSubmit={(event) =>
                                void handleVerifyAnswer(event, post.id)
                              }
                              noValidate
                              className="space-y-2"
                            >
                              <label
                                htmlFor={`verify-input-${post.id}`}
                                className="block font-mono text-xs tracking-[0.1em] text-zinc-300 uppercase"
                              >
                                Anonymous Answer Verification
                              </label>
                              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                                <input
                                  id={`verify-input-${post.id}`}
                                  type="text"
                                  autoComplete="off"
                                  maxLength={BOARD_ANSWER_MAX}
                                  value={guessValue}
                                  onChange={(event) => {
                                    const nextVal = event.target.value;
                                    setVerifyInputs((prev) => ({
                                      ...prev,
                                      [post.id]: nextVal,
                                    }));
                                    if (verifyErrors[post.id]) {
                                      setVerifyErrors((prev) => {
                                        const next = { ...prev };
                                        delete next[post.id];
                                        return next;
                                      });
                                    }
                                  }}
                                  placeholder="Enter decoded answer..."
                                  aria-invalid={Boolean(verifyError)}
                                  aria-describedby={
                                    verifyError
                                      ? `verify-error-${post.id}`
                                      : undefined
                                  }
                                  className={[
                                    INPUT_BASE_CLASS,
                                    "min-w-0 flex-1 font-mono",
                                  ].join(" ")}
                                />
                                <button
                                  type="submit"
                                  disabled={isVerifying}
                                  aria-label={`Verify Answer for ${post.title}`}
                                  className={[
                                    "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-white px-5 text-xs font-semibold text-black transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-60",
                                    FOCUS_RING_CLASS,
                                  ].join(" ")}
                                >
                                  {isVerifying ? (
                                    <>
                                      <Loader2
                                        aria-hidden="true"
                                        className="h-4 w-4 animate-spin motion-reduce:animate-none"
                                      />
                                      <span>Verifying...</span>
                                    </>
                                  ) : (
                                    <span>Verify Answer</span>
                                  )}
                                </button>
                              </div>
                              {verifyError ? (
                                <p
                                  id={`verify-error-${post.id}`}
                                  role="alert"
                                  className="text-xs text-red-300"
                                >
                                  {verifyError}
                                </p>
                              ) : null}
                            </form>
                          )}
                        </div>
                      ) : null}
                    </article>
                  </ObsidianCard>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
