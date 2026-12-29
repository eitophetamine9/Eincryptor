"use client";

import {
  AlertTriangle,
  Check,
  Copy,
  Eye,
  EyeOff,
  FileCode2,
  FileImage,
  FileText,
  Folder,
  FolderOpen,
  GitCompare,
  RotateCcw,
  ScanSearch,
  ShieldCheck,
  Sliders,
  Terminal,
  Upload,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { ObsidianCard } from "@/components/layout/ObsidianCard";
import {
  OSINT_HTML_EVIDENCE,
  OSINT_HUNT_OBJECTIVES,
  VIRTUAL_FS,
  getNodeAtPath,
  runVirtualCommand,
  verifyHuntObjective,
  type VirtualDirNode,
  type VirtualFileNode,
} from "@/data/osint-cases";
import type { WasmEngineState } from "@/hooks/useWasmEngine";
import {
  DEFAULT_FILTER_PARAMS,
  applyForensicFilter,
  buildSampleForensicPng,
  computePixelDiff,
  renderOfficialVsLeakedPair,
  type ForensicChannel,
  type ImageFilterParams,
} from "@/lib/image-forensics";
import type { MetadataReport } from "@/types/forensics";

export type OsintLabMode = "metadata" | "visual-diff" | "desktop";

interface OsintLabViewProps {
  readonly engineState: WasmEngineState;
  readonly guidedMode?: OsintLabMode;
}

type CompareViewMode = "official" | "leaked" | "split" | "diff";

interface CustomUploadedImage {
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly pixels: Uint8ClampedArray;
}

interface TerminalEntry {
  readonly id: number;
  readonly cwd: string;
  readonly command: string;
  readonly lines: readonly string[];
  readonly error: boolean;
}

const MAX_INSPECT_BYTES = 16 * 1024 * 1024;
const MAX_CANVAS_EDGE = 640;

const MODE_OPTIONS: readonly {
  readonly id: OsintLabMode;
  readonly label: string;
}[] = [
  { id: "metadata", label: "Metadata & Trails" },
  { id: "visual-diff", label: "Visual & Diff Forensics" },
  { id: "desktop", label: "Virtual Desktop Hunt" },
];

const CHANNEL_OPTIONS: readonly {
  readonly id: ForensicChannel;
  readonly label: string;
}[] = [
  { id: "rgb", label: "RGB" },
  { id: "red", label: "R" },
  { id: "green", label: "G" },
  { id: "blue", label: "B" },
  { id: "alpha", label: "Alpha" },
  { id: "lsb-r", label: "LSB-R" },
  { id: "lsb-g", label: "LSB-G" },
  { id: "lsb-b", label: "LSB-B" },
  { id: "lsb-all", label: "LSB-All" },
];

const COMPARE_OPTIONS: readonly {
  readonly id: CompareViewMode;
  readonly label: string;
}[] = [
  { id: "official", label: "Official" },
  { id: "leaked", label: "Leaked" },
  { id: "split", label: "Split Compare" },
  { id: "diff", label: "Diff Heatmap" },
];

const QUICK_TERMINAL_COMMANDS: readonly string[] = [
  "ls -a /briefcase",
  "cat /briefcase/.case_manifest",
  "grep MERIDIAN /archives",
  "strings /drafts/key_fragments.txt",
  "find key",
  "help",
];

function countZeroWidthChars(text: string): number {
  let count = 0;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code === 0x200b || code === 0x200c || code === 0x200d) {
      count += 1;
    }
  }
  return count;
}

function formatByteSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function OsintLabView({
  engineState,
  guidedMode,
}: OsintLabViewProps) {
  const [mode, setMode] = useState<OsintLabMode>(guidedMode ?? "metadata");

  const [inspectedFileName, setInspectedFileName] = useState<string>(
    "evidence-dossier-09.png"
  );
  const [metadataReport, setMetadataReport] = useState<MetadataReport | null>(
    null
  );
  const [metadataError, setMetadataError] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const hasAutoLoadedRef = useRef<boolean>(false);
  const metadataLoadIdRef = useRef<number>(0);
  const metadataFileInputRef = useRef<HTMLInputElement | null>(null);
  const tabButtonRefs = useRef<
    Partial<Record<OsintLabMode, HTMLButtonElement | null>>
  >({});

  const [zwCover, setZwCover] = useState<string>(
    "Obsidian Sector 4 relay heartbeat remains nominal."
  );
  const [zwSecret, setZwSecret] = useState<string>("VAULT-THETA-09");
  const [zwEncoded, setZwEncoded] = useState<string>("");
  const [zwEncodeError, setZwEncodeError] = useState<string | null>(null);
  const [zwCopied, setZwCopied] = useState<boolean>(false);
  const [zwInspectInput, setZwInspectInput] = useState<string>("");
  const copyTimerRef = useRef<number | null>(null);

  const [selectedRevisionIndex, setSelectedRevisionIndex] = useState<number>(2);

  const syntheticPair = useMemo(() => renderOfficialVsLeakedPair(240, 140), []);
  const [customImage, setCustomImage] = useState<CustomUploadedImage | null>(
    null
  );
  const [visualError, setVisualError] = useState<string | null>(null);
  const [compareMode, setCompareMode] = useState<CompareViewMode>("leaked");
  const [splitPercent, setSplitPercent] = useState<number>(50);
  const [diffThreshold, setDiffThreshold] = useState<number>(0);
  const [filters, setFilters] = useState<ImageFilterParams>(
    DEFAULT_FILTER_PARAMS
  );
  const [showAlterationsHint, setShowAlterationsHint] = useState<boolean>(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const visualFileInputRef = useRef<HTMLInputElement | null>(null);
  const visualLoadIdRef = useRef<number>(0);
  const activeObjectUrlRef = useRef<string | null>(null);

  const [showDotfiles, setShowDotfiles] = useState<boolean>(false);
  const [openDirs, setOpenDirs] = useState<Readonly<Record<string, boolean>>>({
    "/briefcase": true,
    "/logs": true,
    "/archives": true,
    "/drafts": true,
  });
  const [selectedFilePath, setSelectedFilePath] = useState<string>(
    "/briefcase/README.txt"
  );
  const [cwd, setCwd] = useState<string>("/");
  const [commandInput, setCommandInput] = useState<string>("");
  const [commandHistory, setCommandHistory] = useState<readonly string[]>([]);
  const [historyCursor, setHistoryCursor] = useState<number>(-1);
  const nextEntryIdRef = useRef<number>(2);
  const [terminalEntries, setTerminalEntries] = useState<
    readonly TerminalEntry[]
  >([
    {
      id: 1,
      cwd: "/",
      command: "ls",
      lines: [
        "briefcase/",
        "logs/",
        "archives/",
        "drafts/",
        "Hint: inspect /briefcase with `ls -a /briefcase` or type `help`.",
      ],
      error: false,
    },
  ]);
  const terminalOutputRef = useRef<HTMLDivElement | null>(null);

  const [objectiveInputs, setObjectiveInputs] = useState<
    Readonly<Record<string, string>>
  >({});
  const [objectiveStatus, setObjectiveStatus] = useState<
    Readonly<Record<string, "idle" | "verified" | "wrong">>
  >({});

  useEffect(() => {
    if (guidedMode) {
      setMode(guidedMode);
    }
  }, [guidedMode]);

  const revokeActiveObjectUrl = useCallback(() => {
    if (activeObjectUrlRef.current !== null) {
      URL.revokeObjectURL(activeObjectUrlRef.current);
      activeObjectUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      metadataLoadIdRef.current += 1;
      visualLoadIdRef.current += 1;
      revokeActiveObjectUrl();
    };
  }, [revokeActiveObjectUrl]);

  const inspectBytes = useCallback(
    (bytes: Uint8Array, label: string) => {
      setInspectedFileName(label);
      if (bytes.byteLength > MAX_INSPECT_BYTES) {
        setMetadataReport(null);
        setMetadataError("File exceeds the 16 MB forensic inspection limit.");
        return;
      }
      if (engineState.status !== "ready") {
        setMetadataError("WASM forensics engine is still initializing.");
        return;
      }
      const res = engineState.engine.inspectFileMetadata(bytes);
      if (res.ok) {
        setMetadataReport(res.value);
        setMetadataError(null);
      } else {
        setMetadataReport(null);
        setMetadataError(res.error);
      }
    },
    [engineState]
  );

  const handleLoadSamplePng = useCallback(() => {
    metadataLoadIdRef.current += 1;
    const sampleBytes = buildSampleForensicPng();
    inspectBytes(sampleBytes, "evidence-dossier-09.png");
  }, [inspectBytes]);

  const handleLoadArchivedHtml = useCallback(() => {
    metadataLoadIdRef.current += 1;
    const htmlBytes = new TextEncoder().encode(OSINT_HTML_EVIDENCE.rawHtml);
    inspectBytes(htmlBytes, OSINT_HTML_EVIDENCE.filename);
  }, [inspectBytes]);

  useEffect(() => {
    if (engineState.status === "ready" && !hasAutoLoadedRef.current) {
      hasAutoLoadedRef.current = true;
      handleLoadSamplePng();
    }
  }, [engineState.status, handleLoadSamplePng]);

  const handleMetadataFile = useCallback(
    async (file: File) => {
      const loadId = metadataLoadIdRef.current + 1;
      metadataLoadIdRef.current = loadId;
      if (file.size > MAX_INSPECT_BYTES) {
        setInspectedFileName(file.name);
        setMetadataReport(null);
        setMetadataError("Selected file exceeds 16 MB inspection limit.");
        return;
      }
      try {
        const buffer = await file.arrayBuffer();
        if (metadataLoadIdRef.current !== loadId) {
          return;
        }
        inspectBytes(new Uint8Array(buffer), file.name);
      } catch {
        if (metadataLoadIdRef.current !== loadId) {
          return;
        }
        setMetadataReport(null);
        setMetadataError("Could not read file bytes for forensic inspection.");
      }
    },
    [inspectBytes]
  );

  const handleMetadataInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      void handleMetadataFile(file);
    }
    event.target.value = "";
  };

  const handleDropMetadataFile = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDraggingFile(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void handleMetadataFile(file);
    }
  };

  const handleZeroWidthEncode = () => {
    if (engineState.status !== "ready") {
      setZwEncodeError("WASM engine is not ready yet.");
      return;
    }
    const res = engineState.engine.zeroWidthEncode(zwCover, zwSecret);
    if (res.ok) {
      setZwEncoded(res.value);
      setZwEncodeError(null);
    } else {
      setZwEncoded("");
      setZwEncodeError(res.error);
    }
  };

  const handleCopyZeroWidth = async () => {
    if (!zwEncoded) {
      return;
    }
    try {
      await navigator.clipboard.writeText(zwEncoded);
      setZwCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setZwCopied(false);
        copyTimerRef.current = null;
      }, 1600);
    } catch {
      setZwCopied(false);
    }
  };

  const zwDecodeResult = useMemo(() => {
    if (engineState.status !== "ready" || !zwInspectInput) {
      return null;
    }
    return engineState.engine.zeroWidthDecode(zwInspectInput);
  }, [engineState, zwInspectInput]);

  const activeRevision =
    OSINT_HTML_EVIDENCE.revisions[selectedRevisionIndex] ??
    OSINT_HTML_EVIDENCE.revisions[0];

  const pairDiff = useMemo(
    () =>
      computePixelDiff(
        syntheticPair.official,
        syntheticPair.leaked,
        diffThreshold
      ),
    [diffThreshold, syntheticPair]
  );

  const updateVisualFilters = useCallback(
    (updater: (prev: ImageFilterParams) => ImageFilterParams) => {
      if (customImage === null && compareMode === "diff") {
        setCompareMode("leaked");
      }
      setFilters(updater);
    },
    [compareMode, customImage]
  );

  const handleUploadVisualImage = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    if (file.size > MAX_INSPECT_BYTES) {
      setVisualError("Image exceeds 16 MB limit.");
      return;
    }
    const loadId = visualLoadIdRef.current + 1;
    visualLoadIdRef.current = loadId;
    revokeActiveObjectUrl();
    const objectUrl = URL.createObjectURL(file);
    activeObjectUrlRef.current = objectUrl;
    const img = new Image();
    img.onload = () => {
      try {
        if (visualLoadIdRef.current !== loadId) {
          return;
        }
        if (img.naturalWidth === 0 || img.naturalHeight === 0) {
          setVisualError("Selected image has invalid 0x0 dimensions.");
          return;
        }
        const scale = Math.min(
          1,
          MAX_CANVAS_EDGE / Math.max(1, img.naturalWidth, img.naturalHeight)
        );
        const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
        const targetH = Math.max(1, Math.round(img.naturalHeight * scale));
        const offscreen = document.createElement("canvas");
        offscreen.width = targetW;
        offscreen.height = targetH;
        const ctx = offscreen.getContext("2d");
        if (!ctx) {
          setVisualError("Browser Canvas 2D context is unavailable.");
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const extracted = ctx.getImageData(0, 0, targetW, targetH);
        setCustomImage({
          name: file.name,
          width: targetW,
          height: targetH,
          pixels: new Uint8ClampedArray(extracted.data),
        });
        setVisualError(null);
      } catch {
        if (visualLoadIdRef.current === loadId) {
          setVisualError(
            "Could not extract pixel data from the selected image."
          );
        }
      } finally {
        if (activeObjectUrlRef.current === objectUrl) {
          activeObjectUrlRef.current = null;
        }
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      if (activeObjectUrlRef.current === objectUrl) {
        activeObjectUrlRef.current = null;
      }
      URL.revokeObjectURL(objectUrl);
      if (visualLoadIdRef.current !== loadId) {
        return;
      }
      setVisualError("Could not decode the selected image file.");
    };
    img.src = objectUrl;
  };

  useEffect(() => {
    if (mode !== "visual-diff") {
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }

    const width = customImage ? customImage.width : syntheticPair.width;
    const height = customImage ? customImage.height : syntheticPair.height;
    canvas.width = width;
    canvas.height = height;

    let rendered: Uint8ClampedArray;
    if (customImage) {
      rendered = applyForensicFilter(customImage.pixels, filters);
    } else if (compareMode === "diff") {
      rendered = pairDiff.diffRgba;
    } else if (compareMode === "official") {
      rendered = applyForensicFilter(syntheticPair.official, filters);
    } else if (compareMode === "leaked") {
      rendered = applyForensicFilter(syntheticPair.leaked, filters);
    } else {
      const leftBuf = applyForensicFilter(syntheticPair.official, filters);
      const rightBuf = applyForensicFilter(syntheticPair.leaked, filters);
      const splitX = Math.round((width * splitPercent) / 100);
      rendered = new Uint8ClampedArray(width * height * 4);
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const idx = (y * width + x) * 4;
          if (Math.abs(x - splitX) <= 0) {
            rendered[idx] = 255;
            rendered[idx + 1] = 255;
            rendered[idx + 2] = 255;
            rendered[idx + 3] = 255;
          } else {
            const src = x < splitX ? leftBuf : rightBuf;
            rendered[idx] = src[idx] ?? 0;
            rendered[idx + 1] = src[idx + 1] ?? 0;
            rendered[idx + 2] = src[idx + 2] ?? 0;
            rendered[idx + 3] = src[idx + 3] ?? 255;
          }
        }
      }
    }

    const imageData = ctx.createImageData(width, height);
    imageData.data.set(rendered);
    ctx.putImageData(imageData, 0, 0);
  }, [
    compareMode,
    customImage,
    filters,
    mode,
    pairDiff.diffRgba,
    splitPercent,
    syntheticPair,
  ]);

  const executeTerminalCommand = useCallback(
    (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) {
        return;
      }
      const result = runVirtualCommand(cwd, trimmed);
      setCwd(result.nextCwd);
      setCommandHistory((prev) => [trimmed, ...prev.slice(0, 39)]);
      setHistoryCursor(-1);

      if (result.clear) {
        setTerminalEntries([]);
        return;
      }

      const entryId = nextEntryIdRef.current;
      nextEntryIdRef.current += 1;
      setTerminalEntries((prev) => [
        ...prev.slice(-40),
        {
          id: entryId,
          cwd,
          command: trimmed,
          lines: result.lines,
          error: Boolean(result.error),
        },
      ]);
    },
    [cwd]
  );

  useEffect(() => {
    if (terminalOutputRef.current) {
      terminalOutputRef.current.scrollTop =
        terminalOutputRef.current.scrollHeight;
    }
  }, [terminalEntries]);

  const handleTerminalSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    executeTerminalCommand(commandInput);
    setCommandInput("");
  };

  const handleTerminalKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (commandHistory.length === 0) {
        return;
      }
      const nextIdx = Math.min(historyCursor + 1, commandHistory.length - 1);
      setHistoryCursor(nextIdx);
      setCommandInput(commandHistory[nextIdx] ?? "");
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      if (historyCursor <= 0) {
        setHistoryCursor(-1);
        setCommandInput("");
      } else {
        const nextIdx = historyCursor - 1;
        setHistoryCursor(nextIdx);
        setCommandInput(commandHistory[nextIdx] ?? "");
      }
    }
  };

  const selectedFileNode = useMemo((): VirtualFileNode | null => {
    const node = getNodeAtPath(selectedFilePath);
    return node && node.kind === "file" ? node : null;
  }, [selectedFilePath]);

  const virtualFolders = useMemo((): readonly VirtualDirNode[] => {
    return VIRTUAL_FS.children.filter(
      (child): child is VirtualDirNode => child.kind === "dir"
    );
  }, []);

  const verifiedCount = useMemo(
    () =>
      OSINT_HUNT_OBJECTIVES.filter(
        (obj) => objectiveStatus[obj.id] === "verified"
      ).length,
    [objectiveStatus]
  );

  const handleVerifyObjective = (objectiveId: string) => {
    const submission = objectiveInputs[objectiveId] ?? "";
    const ok = verifyHuntObjective(objectiveId, submission);
    setObjectiveStatus((prev) => ({
      ...prev,
      [objectiveId]: ok ? "verified" : "wrong",
    }));
  };

  const htmlEntries = useMemo(
    () =>
      (metadataReport?.entries ?? []).filter(
        (entry) =>
          entry.source === "html-comment" || entry.source === "html-meta"
      ),
    [metadataReport]
  );

  const nonHtmlEntries = useMemo(
    () =>
      (metadataReport?.entries ?? []).filter(
        (entry) =>
          entry.source !== "html-comment" && entry.source !== "html-meta"
      ),
    [metadataReport]
  );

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

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="font-mono text-[11px] tracking-[0.16em] text-zinc-500 uppercase">
            OSINT, Image Forensics &amp; Virtual Hunt
          </span>
          <h1 className="mt-1 bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-3xl font-semibold tracking-[-0.04em] text-transparent">
            OSINT Lab
          </h1>
        </div>

        <div
          role="tablist"
          aria-label="OSINT Lab Mode"
          className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-white/[0.08] bg-[#0a0a0a] p-1 sm:rounded-full"
        >
          {MODE_OPTIONS.map((option, idx) => {
            const active = option.id === mode;
            return (
              <button
                key={option.id}
                ref={(el) => {
                  tabButtonRefs.current[option.id] = el;
                }}
                id={`osint-tab-${option.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`osint-panel-${option.id}`}
                tabIndex={active ? 0 : -1}
                onClick={() => setMode(option.id)}
                onKeyDown={(event) => handleTabKeyDown(event, idx)}
                className={[
                  "min-h-11 rounded-full px-4 text-xs font-medium transition-colors",
                  active
                    ? "bg-white text-black"
                    : "text-zinc-400 hover:text-white",
                ].join(" ")}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {mode === "metadata" ? (
        <div
          role="tabpanel"
          id="osint-panel-metadata"
          aria-labelledby="osint-tab-metadata"
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <ObsidianCard className="lg:col-span-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs tracking-[0.14em] text-zinc-400 uppercase">
                    Binary &amp; HTML Inspector
                  </span>
                  <span className="font-mono text-[11px] text-zinc-500">
                    MAX 16 MB
                  </span>
                </div>

                <div
                  onDragOver={(event) => {
                    event.preventDefault();
                    setIsDraggingFile(true);
                  }}
                  onDragLeave={() => setIsDraggingFile(false)}
                  onDrop={handleDropMetadataFile}
                  className={[
                    "flex flex-col items-center justify-center rounded-2xl border border-dashed p-6 text-center transition-colors",
                    isDraggingFile
                      ? "border-white bg-white/[0.06]"
                      : "border-white/[0.14] bg-[#111111]",
                  ].join(" ")}
                >
                  <ScanSearch
                    className="h-7 w-7 text-zinc-300"
                    aria-hidden="true"
                  />
                  <p className="mt-3 text-sm font-medium text-white">
                    Drop PNG, JPEG, HTML, or TXT artifact
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-zinc-500">
                    Parsed locally in Rust/WASM — zero network upload
                  </p>
                  <input
                    ref={metadataFileInputRef}
                    type="file"
                    accept=".png,.jpg,.jpeg,.html,.htm,.txt,image/png,image/jpeg,text/html,text/plain"
                    onChange={handleMetadataInputChange}
                    className="sr-only"
                    aria-label="Choose artifact file for metadata inspection"
                  />
                  <button
                    type="button"
                    onClick={() => metadataFileInputRef.current?.click()}
                    className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full border border-white/[0.14] bg-black px-4 text-xs font-medium text-zinc-200 transition-colors hover:border-white/30 hover:text-white"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    Choose Local File
                  </button>
                </div>

                <div className="space-y-2">
                  <p className="font-mono text-[11px] text-zinc-500 uppercase">
                    Built-In Case Artifacts
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
                    <button
                      type="button"
                      onClick={handleLoadSamplePng}
                      disabled={engineState.status !== "ready"}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-white px-4 text-xs font-semibold text-black transition-colors hover:bg-zinc-200 disabled:opacity-40"
                    >
                      <FileImage className="h-3.5 w-3.5" aria-hidden="true" />
                      Load Sample Evidence PNG
                    </button>
                    <button
                      type="button"
                      onClick={handleLoadArchivedHtml}
                      disabled={engineState.status !== "ready"}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/[0.12] bg-[#111111] px-4 text-xs font-medium text-zinc-200 transition-colors hover:border-white/30 hover:text-white disabled:opacity-40"
                    >
                      <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Load Archived HTML Trail
                    </button>
                  </div>
                </div>
              </div>
            </ObsidianCard>

            <ObsidianCard className="lg:col-span-7">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono text-xs tracking-[0.14em] text-zinc-400 uppercase">
                      WASM Metadata Report
                    </span>
                    <p className="mt-0.5 min-w-0 font-mono text-xs break-all text-zinc-500">
                      {inspectedFileName}
                    </p>
                  </div>
                  {metadataReport ? (
                    <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 font-mono text-[10px] font-semibold text-[#4ade80] uppercase">
                      {metadataReport.format}
                    </span>
                  ) : null}
                </div>

                {metadataError ? (
                  <div
                    role="alert"
                    className="rounded-2xl border border-zinc-700 bg-[#141414] p-4 font-mono text-xs text-zinc-200"
                  >
                    {metadataError}
                  </div>
                ) : metadataReport ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-3">
                        <p className="font-mono text-[10px] text-zinc-500 uppercase">
                          Size
                        </p>
                        <p className="mt-1 font-mono text-sm font-semibold text-white">
                          {formatByteSize(metadataReport.byte_length)}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-3">
                        <p className="font-mono text-[10px] text-zinc-500 uppercase">
                          Dimensions
                        </p>
                        <p className="mt-1 font-mono text-sm font-semibold text-white">
                          {metadataReport.width !== null &&
                          metadataReport.height !== null
                            ? `${metadataReport.width}x${metadataReport.height}`
                            : "N/A"}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-3">
                        <p className="font-mono text-[10px] text-zinc-500 uppercase">
                          Chunks
                        </p>
                        <p className="mt-1 font-mono text-sm font-semibold text-white">
                          {metadataReport.chunks.length}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-3">
                        <p className="font-mono text-[10px] text-zinc-500 uppercase">
                          Trailing
                        </p>
                        <p
                          className={[
                            "mt-1 font-mono text-sm font-semibold",
                            metadataReport.trailing_bytes > 0
                              ? "text-[#4ade80]"
                              : "text-white",
                          ].join(" ")}
                        >
                          {metadataReport.trailing_bytes} B
                        </p>
                      </div>
                    </div>

                    {metadataReport.trailing_bytes > 0 ? (
                      <div className="rounded-2xl border border-emerald-400/25 bg-emerald-400/[0.06] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#4ade80]">
                            <AlertTriangle
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            TRAILING STEGO BYTES DETECTED
                          </span>
                          <span className="font-mono text-[11px] text-zinc-300">
                            +{metadataReport.trailing_bytes} bytes past EOF
                          </span>
                        </div>
                        <p className="mt-2 rounded-xl border border-white/[0.08] bg-black px-3 py-2 font-mono text-xs break-all text-white">
                          {metadataReport.trailing_preview}
                        </p>
                      </div>
                    ) : null}

                    {metadataReport.zero_width_secret ? (
                      <div className="rounded-2xl border border-emerald-400/25 bg-emerald-400/[0.06] p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-[#4ade80] uppercase">
                            Zero-Width Unicode Secret Extracted
                          </span>
                          <span className="rounded-full border border-emerald-400/30 bg-emerald-400/15 px-2 py-0.5 font-mono text-[10px] text-[#4ade80]">
                            FOUND
                          </span>
                        </div>
                        <p className="mt-2 rounded-xl border border-white/[0.08] bg-black px-3 py-2 font-mono text-sm break-all text-white">
                          {metadataReport.zero_width_secret}
                        </p>
                      </div>
                    ) : null}

                    {metadataReport.chunks.length > 0 ? (
                      <div>
                        <p className="mb-2 font-mono text-[10px] text-zinc-500 uppercase">
                          Binary Chunk Stream
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {metadataReport.chunks.map((chunk, idx) => (
                            <span
                              key={`${chunk}-${idx}`}
                              className="rounded-lg border border-white/[0.08] bg-[#111111] px-2.5 py-1 font-mono text-[11px] text-zinc-200"
                            >
                              {chunk}
                            </span>
                          ))}
                        </div>
                      </div>
                    ) : null}

                    {nonHtmlEntries.length > 0 ? (
                      <div>
                        <p className="mb-2 font-mono text-[10px] text-zinc-500 uppercase">
                          Extracted Container Metadata ({nonHtmlEntries.length})
                        </p>
                        <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
                          {nonHtmlEntries.map((entry, idx) => (
                            <div
                              key={`${entry.source}-${entry.key}-${idx}`}
                              className="flex flex-col gap-1 rounded-xl border border-white/[0.07] bg-[#111111] px-3 py-2 font-mono text-xs sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="flex items-center gap-2">
                                <span className="rounded bg-white/[0.08] px-1.5 py-0.5 text-[10px] text-zinc-300">
                                  {entry.source}
                                </span>
                                <span className="text-zinc-400">
                                  {entry.key}
                                </span>
                              </div>
                              <span className="break-all text-white">
                                {entry.value}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}

                    {htmlEntries.length > 0 ? (
                      <div>
                        <p className="mb-2 font-mono text-[10px] text-zinc-500 uppercase">
                          HTML Comments &amp; Meta Breadcrumbs (
                          {htmlEntries.length})
                        </p>
                        <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
                          {htmlEntries.map((entry, idx) => (
                            <div
                              key={`${entry.source}-${entry.key}-${idx}`}
                              className="flex flex-col gap-1 rounded-xl border border-white/[0.07] bg-[#111111] px-3 py-2 font-mono text-xs sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="flex items-center gap-2">
                                <span className="rounded border border-emerald-400/20 bg-emerald-400/10 px-1.5 py-0.5 text-[10px] text-[#4ade80]">
                                  {entry.source}
                                </span>
                                <span className="text-zinc-400">
                                  {entry.key}
                                </span>
                              </div>
                              <span className="break-all text-white">
                                {entry.value}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}

                    {metadataReport.warnings.length > 0 ? (
                      <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-3">
                        <p className="font-mono text-[10px] text-zinc-500 uppercase">
                          Forensic Notices
                        </p>
                        <ul className="mt-1.5 space-y-1 font-mono text-xs text-zinc-300">
                          {metadataReport.warnings.map((warning, idx) => (
                            <li key={`${warning}-${idx}`}>• {warning}</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-6 text-center font-mono text-xs text-zinc-500">
                    Load a sample artifact or drop any PNG, JPEG, or HTML file
                    to inspect chunks, metadata, and trailing payloads.
                  </div>
                )}
              </div>
            </ObsidianCard>
          </div>

          <ObsidianCard>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-medium text-white">
                  Zero-Width Unicode Stego Studio
                </h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Hide UTF-8 secrets invisibly inside cover prose or scan pasted
                  snippets using Rust/WASM.
                </p>
              </div>
              <span className="font-mono text-[10px] text-zinc-500 uppercase">
                U+200B / U+200C / U+200D
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#111111] p-4">
                <p className="font-mono text-[11px] text-zinc-400 uppercase">
                  1. Encode Hidden Payload
                </p>
                <div>
                  <label
                    htmlFor="zw-cover-input"
                    className="font-mono text-[10px] text-zinc-500 uppercase"
                  >
                    Visible Cover Prose
                  </label>
                  <input
                    id="zw-cover-input"
                    type="text"
                    value={zwCover}
                    onChange={(event) => setZwCover(event.target.value)}
                    className="mt-1 min-h-11 w-full rounded-xl border border-white/[0.08] bg-black px-3 font-mono text-xs text-white focus:border-white/30 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="zw-secret-input"
                    className="font-mono text-[10px] text-zinc-500 uppercase"
                  >
                    Hidden Secret (max 256 bytes)
                  </label>
                  <input
                    id="zw-secret-input"
                    type="text"
                    maxLength={256}
                    value={zwSecret}
                    onChange={(event) => setZwSecret(event.target.value)}
                    className="mt-1 min-h-11 w-full rounded-xl border border-white/[0.08] bg-black px-3 font-mono text-xs text-white focus:border-white/30 focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleZeroWidthEncode}
                    disabled={engineState.status !== "ready"}
                    className="min-h-11 rounded-full bg-white px-4 text-xs font-semibold text-black transition-colors hover:bg-zinc-200 disabled:opacity-40"
                  >
                    Embed Zero-Width
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyZeroWidth()}
                    disabled={!zwEncoded}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/[0.12] bg-black px-4 text-xs text-zinc-200 hover:border-white/30 disabled:opacity-40"
                  >
                    {zwCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copy Stego Text
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setZwInspectInput(zwEncoded)}
                    disabled={!zwEncoded}
                    className="min-h-11 rounded-full border border-white/[0.12] bg-black px-4 text-xs text-zinc-300 hover:border-white/30 disabled:opacity-40"
                  >
                    Send to Decoder
                  </button>
                </div>

                {zwEncodeError ? (
                  <p role="alert" className="font-mono text-xs text-zinc-300">
                    {zwEncodeError}
                  </p>
                ) : null}

                {zwEncoded ? (
                  <div className="rounded-xl border border-white/[0.08] bg-black p-3 font-mono text-xs">
                    <div className="flex items-center justify-between text-[10px] text-zinc-500">
                      <span>STEGANOGRAPHIC OUTPUT</span>
                      <span className="text-[#4ade80]">
                        +{countZeroWidthChars(zwEncoded)} HIDDEN CHARS
                      </span>
                    </div>
                    <p className="mt-1.5 break-words text-zinc-100">
                      {zwEncoded}
                    </p>
                  </div>
                ) : null}
              </div>

              <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#111111] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="zw-decode-input"
                    className="font-mono text-[11px] text-zinc-400 uppercase"
                  >
                    2. Inspect &amp; Decode Text
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setZwInspectInput(OSINT_HTML_EVIDENCE.rawHtml)
                    }
                    className="min-h-11 rounded-full border border-white/[0.1] bg-black px-3.5 text-[11px] text-zinc-300 hover:border-white/30 hover:text-white"
                  >
                    Load Archived HTML Snippet
                  </button>
                </div>
                <textarea
                  id="zw-decode-input"
                  rows={4}
                  value={zwInspectInput}
                  onChange={(event) => setZwInspectInput(event.target.value)}
                  placeholder="Paste suspicious text or HTML to scan for invisible zero-width payloads..."
                  className="w-full resize-none rounded-xl border border-white/[0.08] bg-black p-3 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-white/30 focus:outline-none"
                />
                <div className="rounded-xl border border-white/[0.08] bg-black p-3 font-mono text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-zinc-500 uppercase">
                      Decoder Status
                    </span>
                    {zwDecodeResult?.ok ? (
                      <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2 py-0.5 text-[10px] text-[#4ade80]">
                        DECODED
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1.5 break-all text-white">
                    {!zwInspectInput
                      ? "Awaiting input..."
                      : zwDecodeResult?.ok
                        ? zwDecodeResult.value
                        : zwDecodeResult?.error ?? "Scanning..."}
                  </p>
                </div>
              </div>
            </div>
          </ObsidianCard>

          <ObsidianCard>
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-medium text-white">
                  Document Edit-History Diff Viewer
                </h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Trace scrubbed phrases across archived revisions of{" "}
                  <span className="font-mono text-zinc-200">
                    {OSINT_HTML_EVIDENCE.filename}
                  </span>
                </p>
              </div>
              <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-white/[0.08] bg-[#111111] p-1 sm:rounded-full">
                {OSINT_HTML_EVIDENCE.revisions.map((rev, idx) => (
                  <button
                    key={rev.version}
                    type="button"
                    aria-pressed={selectedRevisionIndex === idx}
                    onClick={() => setSelectedRevisionIndex(idx)}
                    className={[
                      "min-h-11 rounded-full px-4 font-mono text-xs font-medium transition-colors",
                      selectedRevisionIndex === idx
                        ? "bg-white text-black"
                        : "text-zinc-400 hover:text-white",
                    ].join(" ")}
                  >
                    {rev.version}
                  </button>
                ))}
              </div>
            </div>

            {activeRevision ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-[#111111] px-4 py-3 font-mono text-xs">
                  <span className="text-white">{activeRevision.summary}</span>
                  <span className="text-zinc-500">
                    {activeRevision.author} · {activeRevision.timestamp}
                  </span>
                </div>
                <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-black font-mono text-xs">
                  {activeRevision.lines.map((line, idx) => (
                    <div
                      key={`${activeRevision.version}-${idx}`}
                      className={[
                        "flex items-start gap-3 border-b border-white/[0.05] px-4 py-2 last:border-b-0",
                        line.kind === "added"
                          ? "bg-emerald-400/[0.07] text-[#4ade80]"
                          : line.kind === "removed"
                            ? "bg-white/[0.06] text-zinc-200 line-through decoration-zinc-400"
                            : "text-zinc-400",
                      ].join(" ")}
                    >
                      <span className="w-4 shrink-0 select-none font-semibold">
                        {line.kind === "added"
                          ? "+"
                          : line.kind === "removed"
                            ? "-"
                            : " "}
                      </span>
                      <span className="break-words">{line.text}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </ObsidianCard>
        </div>
      ) : null}

      {mode === "visual-diff" ? (
        <div
          role="tabpanel"
          id="osint-panel-visual-diff"
          aria-labelledby="osint-tab-visual-diff"
          className="space-y-4"
        >
          <ObsidianCard className="p-4 sm:p-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  aria-pressed={customImage === null}
                  onClick={() => {
                    visualLoadIdRef.current += 1;
                    revokeActiveObjectUrl();
                    setCustomImage(null);
                    setVisualError(null);
                  }}
                  className={[
                    "inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-xs font-medium transition-colors",
                    customImage === null
                      ? "bg-white text-black"
                      : "border border-white/[0.12] bg-[#111111] text-zinc-300 hover:border-white/30",
                  ].join(" ")}
                >
                  <GitCompare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Official vs Leaked Asset
                </button>
                <input
                  ref={visualFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadVisualImage}
                  className="sr-only"
                  aria-label="Upload custom image for forensic visual inspection"
                />
                <button
                  type="button"
                  onClick={() => visualFileInputRef.current?.click()}
                  className={[
                    "inline-flex min-h-11 max-w-full min-w-0 items-center gap-1.5 rounded-full border px-4 text-xs font-medium transition-colors",
                    customImage !== null
                      ? "border-white bg-white text-black"
                      : "border-white/[0.12] bg-[#111111] text-zinc-300 hover:border-white/30 hover:text-white",
                  ].join(" ")}
                >
                  <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {customImage ? customImage.name : "Upload Image"}
                  </span>
                </button>
              </div>

              {customImage === null ? (
                <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-white/[0.08] bg-[#111111] p-1 sm:rounded-full">
                  {COMPARE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={compareMode === opt.id}
                      onClick={() => setCompareMode(opt.id)}
                      className={[
                        "min-h-11 rounded-full px-3.5 text-xs font-medium transition-colors",
                        compareMode === opt.id
                          ? "bg-white text-black"
                          : "text-zinc-400 hover:text-white",
                      ].join(" ")}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
            {visualError ? (
              <p role="alert" className="mt-3 font-mono text-xs text-zinc-300">
                {visualError}
              </p>
            ) : null}
          </ObsidianCard>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <ObsidianCard className="lg:col-span-7">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs tracking-[0.14em] text-zinc-400 uppercase">
                    Forensic Viewport
                  </span>
                  {customImage === null ? (
                    <span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 font-mono text-[11px] text-[#4ade80]">
                      DIFF: {pairDiff.changedPixels.toLocaleString()} /{" "}
                      {pairDiff.totalPixels.toLocaleString()} PX (
                      {pairDiff.changePercent}%)
                    </span>
                  ) : (
                    <span className="font-mono text-[11px] text-zinc-500">
                      {customImage.width}x{customImage.height} PX
                    </span>
                  )}
                </div>

                <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-black p-3">
                  <canvas
                    ref={canvasRef}
                    role="img"
                    aria-label="Forensic image analysis canvas"
                    className="mx-auto block h-auto w-full max-w-[600px] rounded-lg border border-white/[0.06]"
                    style={{
                      imageRendering:
                        customImage === null ? "pixelated" : "auto",
                    }}
                  />
                </div>

                {customImage === null && compareMode === "split" ? (
                  <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-3">
                    <div className="flex items-center justify-between font-mono text-[11px] text-zinc-400">
                      <span>OFFICIAL (LEFT)</span>
                      <span>SPLIT {splitPercent}%</span>
                      <span>LEAKED (RIGHT)</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={splitPercent}
                      aria-label="Split compare divider position"
                      onChange={(event) =>
                        setSplitPercent(Number(event.target.value))
                      }
                      className="mt-1 min-h-11 w-full cursor-pointer bg-transparent accent-white"
                    />
                  </div>
                ) : null}

                {customImage === null ? (
                  <div className="rounded-2xl border border-white/[0.08] bg-[#111111] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-zinc-400 uppercase">
                        Dossier Forensic Hints
                      </span>
                      <button
                        type="button"
                        aria-expanded={showAlterationsHint}
                        onClick={() => setShowAlterationsHint((prev) => !prev)}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/[0.1] bg-black px-3.5 text-xs text-zinc-300 hover:border-white/30"
                      >
                        {showAlterationsHint ? (
                          <>
                            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                            Hide Findings
                          </>
                        ) : (
                          <>
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            Reveal 3 Embedded Tamperings
                          </>
                        )}
                      </button>
                    </div>
                    {showAlterationsHint ? (
                      <ul className="mt-3 space-y-1.5 font-mono text-xs text-zinc-300">
                        {syntheticPair.alterations.map((note, idx) => (
                          <li key={idx}>
                            {idx + 1}. {note}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-1.5 font-mono text-[11px] text-zinc-500">
                        Try boosting Contrast on Leaked, switching to LSB-R, or
                        opening Diff Heatmap to uncover all 3 alterations.
                      </p>
                    )}
                  </div>
                ) : null}
              </div>
            </ObsidianCard>

            <ObsidianCard className="lg:col-span-5">
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs tracking-[0.14em] text-zinc-400 uppercase">
                    <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
                    Pixel &amp; Bit-Plane Controls
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setFilters(DEFAULT_FILTER_PARAMS);
                      setDiffThreshold(0);
                    }}
                    className="inline-flex min-h-11 items-center gap-1 rounded-full border border-white/[0.1] px-3.5 text-xs text-zinc-300 hover:border-white/30 hover:text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Reset
                  </button>
                </div>

                {customImage === null && compareMode === "diff" ? (
                  <p className="rounded-xl border border-white/[0.08] bg-[#111111] px-3 py-2 font-mono text-[11px] text-zinc-400">
                    Diff Heatmap uses Sensitivity Threshold below. Adjusting
                    pixel or bit-plane controls switches automatically to Leaked
                    view.
                  </p>
                ) : null}

                <div className="space-y-2">
                  <div>
                    <div className="flex items-center justify-between font-mono text-xs">
                      <label
                        htmlFor="forensic-contrast"
                        className="text-zinc-400 uppercase"
                      >
                        Contrast
                      </label>
                      <span className="text-white">
                        {filters.contrast > 0
                          ? `+${filters.contrast}`
                          : filters.contrast}
                      </span>
                    </div>
                    <input
                      id="forensic-contrast"
                      type="range"
                      min={-100}
                      max={100}
                      value={filters.contrast}
                      onChange={(event) => {
                        const value = Number(event.target.value);
                        updateVisualFilters((prev) => ({
                          ...prev,
                          contrast: value,
                        }));
                      }}
                      className="min-h-11 w-full cursor-pointer bg-transparent accent-white"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between font-mono text-xs">
                      <label
                        htmlFor="forensic-brightness"
                        className="text-zinc-400 uppercase"
                      >
                        Brightness
                      </label>
                      <span className="text-white">
                        {filters.brightness > 0
                          ? `+${filters.brightness}`
                          : filters.brightness}
                      </span>
                    </div>
                    <input
                      id="forensic-brightness"
                      type="range"
                      min={-100}
                      max={100}
                      value={filters.brightness}
                      onChange={(event) => {
                        const value = Number(event.target.value);
                        updateVisualFilters((prev) => ({
                          ...prev,
                          brightness: value,
                        }));
                      }}
                      className="min-h-11 w-full cursor-pointer bg-transparent accent-white"
                    />
                  </div>

                  {customImage === null && compareMode === "diff" ? (
                    <div>
                      <div className="flex items-center justify-between font-mono text-xs">
                        <label
                          htmlFor="forensic-diff-threshold"
                          className="text-zinc-400 uppercase"
                        >
                          Diff Sensitivity Threshold
                        </label>
                        <span className="text-white">{diffThreshold}</span>
                      </div>
                      <input
                        id="forensic-diff-threshold"
                        type="range"
                        min={0}
                        max={32}
                        value={diffThreshold}
                        onChange={(event) =>
                          setDiffThreshold(Number(event.target.value))
                        }
                        className="min-h-11 w-full cursor-pointer bg-transparent accent-white"
                      />
                    </div>
                  ) : null}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCompareMode("leaked");
                      setFilters((prev) => ({
                        ...prev,
                        channel: "rgb",
                        contrast: 95,
                        brightness: 0,
                      }));
                    }}
                    className="min-h-11 rounded-full bg-white px-4 text-xs font-semibold text-black hover:bg-zinc-200"
                  >
                    Boost Dark Clues
                  </button>
                  <button
                    type="button"
                    aria-pressed={filters.invert}
                    onClick={() =>
                      updateVisualFilters((prev) => ({
                        ...prev,
                        invert: !prev.invert,
                      }))
                    }
                    className={[
                      "min-h-11 rounded-full border px-4 text-xs font-medium transition-colors",
                      filters.invert
                        ? "border-white bg-white text-black"
                        : "border-white/[0.12] bg-[#111111] text-zinc-200 hover:border-white/30",
                    ].join(" ")}
                  >
                    {filters.invert ? "Inverted: ON" : "Invert Colors"}
                  </button>
                </div>

                <div>
                  <p className="mb-2 font-mono text-[11px] text-zinc-500 uppercase">
                    Channel &amp; LSB Bit-Plane Isolation
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {CHANNEL_OPTIONS.map((opt) => {
                      const active = filters.channel === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            updateVisualFilters((prev) => ({
                              ...prev,
                              channel: opt.id,
                            }))
                          }
                          className={[
                            "min-h-11 rounded-xl border font-mono text-xs font-medium transition-colors",
                            active
                              ? "border-white bg-white text-black"
                              : "border-white/[0.08] bg-[#111111] text-zinc-300 hover:border-white/25 hover:text-white",
                          ].join(" ")}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </ObsidianCard>
          </div>
        </div>
      ) : null}

      {mode === "desktop" ? (
        <div
          role="tabpanel"
          id="osint-panel-desktop"
          aria-labelledby="osint-tab-desktop"
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <ObsidianCard className="lg:col-span-5">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs tracking-[0.14em] text-zinc-400 uppercase">
                    Shared Case Drive
                  </span>
                  <button
                    type="button"
                    aria-pressed={showDotfiles}
                    onClick={() => setShowDotfiles((prev) => !prev)}
                    className={[
                      "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors",
                      showDotfiles
                        ? "border-white bg-white text-black"
                        : "border-white/[0.12] bg-[#111111] text-zinc-300 hover:border-white/30",
                    ].join(" ")}
                  >
                    {showDotfiles ? (
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Hidden Dotfiles
                  </button>
                </div>

                <div className="space-y-2">
                  {virtualFolders.map((dir) => {
                    const isOpen = Boolean(openDirs[dir.path]);
                    const visibleChildren = dir.children.filter(
                      (child) => showDotfiles || !child.hidden
                    );
                    return (
                      <div
                        key={dir.path}
                        className="rounded-2xl border border-white/[0.08] bg-[#111111] p-2"
                      >
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() =>
                            setOpenDirs((prev) => ({
                              ...prev,
                              [dir.path]: !prev[dir.path],
                            }))
                          }
                          className="flex min-h-11 w-full items-center justify-between rounded-xl px-2.5 text-left font-mono text-xs text-zinc-200 hover:bg-white/[0.05]"
                        >
                          <span className="inline-flex items-center gap-2">
                            {isOpen ? (
                              <FolderOpen
                                className="h-4 w-4 text-zinc-400"
                                aria-hidden="true"
                              />
                            ) : (
                              <Folder
                                className="h-4 w-4 text-zinc-400"
                                aria-hidden="true"
                              />
                            )}
                            {dir.path}/
                          </span>
                          <span className="text-[10px] text-zinc-500">
                            {visibleChildren.length} items
                          </span>
                        </button>
                        {isOpen ? (
                          <div className="mt-1 space-y-1 pl-3">
                            {visibleChildren.map((item) => {
                              const active = item.path === selectedFilePath;
                              return (
                                <button
                                  key={item.path}
                                  type="button"
                                  onClick={() => setSelectedFilePath(item.path)}
                                  className={[
                                    "flex min-h-11 w-full items-center justify-between rounded-xl px-3 text-left font-mono text-xs transition-colors",
                                    active
                                      ? "bg-white text-black font-semibold"
                                      : "text-zinc-300 hover:bg-white/[0.06]",
                                  ].join(" ")}
                                >
                                  <span className="inline-flex items-center gap-2 truncate">
                                    <FileText
                                      className="h-3.5 w-3.5 shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span className="truncate">
                                      {item.name}
                                    </span>
                                  </span>
                                  {item.hidden ? (
                                    <span
                                      className={[
                                        "rounded px-1.5 py-0.5 text-[9px] uppercase",
                                        active
                                          ? "bg-black/15 text-black"
                                          : "bg-emerald-400/15 text-[#4ade80]",
                                      ].join(" ")}
                                    >
                                      HIDDEN
                                    </span>
                                  ) : null}
                                </button>
                              );
                            })}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>

                {selectedFileNode ? (
                  <div className="rounded-2xl border border-white/[0.08] bg-black p-3.5">
                    <div className="mb-2 flex items-center justify-between font-mono text-[10px] text-zinc-500">
                      <span className="truncate text-zinc-300">
                        {selectedFileNode.path}
                      </span>
                      <span>{selectedFileNode.modified}</span>
                    </div>
                    <pre className="max-h-44 overflow-auto font-mono text-xs leading-relaxed break-words whitespace-pre-wrap text-zinc-200">
                      {selectedFileNode.content}
                    </pre>
                  </div>
                ) : null}
              </div>
            </ObsidianCard>

            <ObsidianCard className="lg:col-span-7">
              <div className="flex h-full flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs tracking-[0.14em] text-zinc-400 uppercase">
                    <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
                    Forensic Shell
                  </span>
                  <span className="rounded-full border border-white/[0.1] bg-[#111111] px-3 py-1 font-mono text-[11px] text-zinc-300">
                    CWD: {cwd}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {QUICK_TERMINAL_COMMANDS.map((cmd) => (
                    <button
                      key={cmd}
                      type="button"
                      onClick={() => executeTerminalCommand(cmd)}
                      className="min-h-11 rounded-full border border-white/[0.08] bg-[#111111] px-3 font-mono text-[11px] text-zinc-300 transition-colors hover:border-white/25 hover:text-white"
                    >
                      {cmd}
                    </button>
                  ))}
                </div>

                <div
                  ref={terminalOutputRef}
                  role="log"
                  aria-live="polite"
                  aria-label="Forensic terminal output"
                  className="h-80 overflow-y-auto rounded-2xl border border-white/[0.08] bg-black p-4 font-mono text-xs leading-relaxed"
                >
                  {terminalEntries.length === 0 ? (
                    <p className="text-zinc-500">
                      Terminal cleared. Type `help` for available commands.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {terminalEntries.map((entry) => (
                        <div key={entry.id} className="space-y-1">
                          <div className="text-zinc-400">
                            <span className="text-[#4ade80]">
                              analyst@obsidian
                            </span>
                            :<span className="text-white">{entry.cwd}</span>${" "}
                            <span className="text-white">{entry.command}</span>
                          </div>
                          {entry.lines.map((line, idx) => (
                            <p
                              key={`${entry.id}-${idx}`}
                              className={[
                                "break-words whitespace-pre-wrap",
                                entry.error ? "text-zinc-400" : "text-zinc-200",
                              ].join(" ")}
                            >
                              {line}
                            </p>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <form
                  onSubmit={handleTerminalSubmit}
                  className="flex flex-col gap-2 sm:flex-row"
                >
                  <div className="flex min-h-11 flex-1 items-center gap-2 rounded-2xl border border-white/[0.1] bg-[#111111] px-3.5 font-mono text-xs">
                    <span className="shrink-0 text-zinc-500">{cwd}$</span>
                    <input
                      type="text"
                      value={commandInput}
                      onChange={(event) => setCommandInput(event.target.value)}
                      onKeyDown={handleTerminalKeyDown}
                      placeholder="ls -a, cd briefcase, cat .case_manifest, grep MERIDIAN..."
                      aria-label="Virtual forensic terminal command"
                      className="min-h-11 w-full bg-transparent text-white placeholder:text-zinc-600 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="min-h-11 rounded-full bg-white px-5 text-xs font-semibold text-black hover:bg-zinc-200"
                  >
                    Run
                  </button>
                </form>
              </div>
            </ObsidianCard>
          </div>

          <ObsidianCard>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-medium text-white">
                  Case Breadcrumb Verification
                </h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Submit tokens recovered from the virtual drive to verify your
                  investigation milestones.
                </p>
              </div>
              <span
                className={[
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs",
                  verifiedCount === OSINT_HUNT_OBJECTIVES.length
                    ? "border-emerald-400/30 bg-emerald-400/15 text-[#4ade80]"
                    : "border-white/[0.1] bg-[#111111] text-zinc-300",
                ].join(" ")}
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {verifiedCount} / {OSINT_HUNT_OBJECTIVES.length} VERIFIED
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {OSINT_HUNT_OBJECTIVES.map((objective) => {
                const state = objectiveStatus[objective.id] ?? "idle";
                const value = objectiveInputs[objective.id] ?? "";
                return (
                  <div
                    key={objective.id}
                    className={[
                      "flex flex-col justify-between gap-3 rounded-2xl border p-4",
                      state === "verified"
                        ? "border-emerald-400/30 bg-emerald-400/[0.05]"
                        : "border-white/[0.08] bg-[#111111]",
                    ].join(" ")}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-medium text-white">
                          {objective.title}
                        </h3>
                        {state === "verified" ? (
                          <span className="rounded-full border border-emerald-400/30 bg-emerald-400/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#4ade80]">
                            VERIFIED
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                        {objective.hint}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <input
                        type="text"
                        value={value}
                        disabled={state === "verified"}
                        onChange={(event) => {
                          const nextVal = event.target.value;
                          setObjectiveInputs((prev) => ({
                            ...prev,
                            [objective.id]: nextVal,
                          }));
                          if (state === "wrong") {
                            setObjectiveStatus((prev) => ({
                              ...prev,
                              [objective.id]: "idle",
                            }));
                          }
                        }}
                        placeholder="Enter discovered token..."
                        aria-label={`Answer for ${objective.title}`}
                        className="min-h-11 w-full rounded-xl border border-white/[0.1] bg-black px-3 font-mono text-xs text-white uppercase placeholder:text-zinc-600 focus:border-white/30 focus:outline-none disabled:opacity-60"
                      />
                      <button
                        type="button"
                        disabled={state === "verified" || !value.trim()}
                        onClick={() => handleVerifyObjective(objective.id)}
                        className="min-h-11 w-full rounded-full bg-white px-4 text-xs font-semibold text-black hover:bg-zinc-200 disabled:opacity-40"
                      >
                        {state === "verified" ? "Verified" : "Verify Token"}
                      </button>
                      {state === "wrong" ? (
                        <p
                          role="alert"
                          className="font-mono text-[11px] text-zinc-400"
                        >
                          Mismatch — re-check {objective.sourcePath}
                        </p>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </ObsidianCard>
        </div>
      ) : null}
    </div>
  );
}
