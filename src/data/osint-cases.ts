export interface DocumentRevisionLine {
  readonly kind: "context" | "added" | "removed";
  readonly text: string;
}

export interface DocumentRevision {
  readonly version: string;
  readonly timestamp: string;
  readonly author: string;
  readonly summary: string;
  readonly lines: readonly DocumentRevisionLine[];
}

export interface HtmlTrailEvidence {
  readonly filename: string;
  readonly title: string;
  readonly expectedComment: string;
  readonly expectedAuthorMeta: string;
  readonly expectedZeroWidthSecret: string;
  readonly rawHtml: string;
  readonly revisions: readonly DocumentRevision[];
}

export interface VirtualFileNode {
  readonly kind: "file";
  readonly name: string;
  readonly path: string;
  readonly hidden: boolean;
  readonly modified: string;
  readonly content: string;
}

export interface VirtualDirNode {
  readonly kind: "dir";
  readonly name: string;
  readonly path: string;
  readonly hidden: boolean;
  readonly children: readonly VirtualFsNode[];
}

export type VirtualFsNode = VirtualFileNode | VirtualDirNode;

export interface VirtualCommandResult {
  readonly nextCwd: string;
  readonly lines: readonly string[];
  readonly clear?: boolean;
  readonly error?: boolean;
}

export interface OsintHuntObjective {
  readonly id: string;
  readonly title: string;
  readonly hint: string;
  readonly expectedAnswer: string;
  readonly sourcePath: string;
}

const ZW_ZERO = "\u200B";
const ZW_ONE = "\u200C";
const ZW_MARKER = "\u200D";

function encodeZeroWidthInline(cover: string, secret: string): string {
  const bytes = new TextEncoder().encode(secret);
  let bits = ZW_MARKER;
  for (let i = 0; i < bytes.length; i += 1) {
    const byte = bytes[i] ?? 0;
    for (let shift = 7; shift >= 0; shift -= 1) {
      bits += ((byte >> shift) & 1) === 1 ? ZW_ONE : ZW_ZERO;
    }
  }
  bits += ZW_MARKER;
  if (cover.length === 0) {
    return bits;
  }
  return `${cover.charAt(0)}${bits}${cover.slice(1)}`;
}

const EMBEDDED_HTML_ZW_SECRET = "SIGNAL-ECHO-19";

export const OSINT_HTML_EVIDENCE: HtmlTrailEvidence = {
  filename: "obsidian-status-archive-2026.html",
  title: "Archived Obsidian Relay Status Page",
  expectedComment: "ARCHIVE-BREADCRUMB: vault-door-theta",
  expectedAuthorMeta: "k.vance@obsidian.local",
  expectedZeroWidthSecret: EMBEDDED_HTML_ZW_SECRET,
  rawHtml: [
    "<!DOCTYPE html>",
    '<html lang="en">',
    "<head>",
    '  <meta charset="utf-8">',
    '  <meta name="revision-author" content="k.vance@obsidian.local">',
    '  <meta name="archive-snapshot" content="2026-12-28T23:14:00Z">',
    "  <title>Obsidian Relay Status - Mirror 09</title>",
    "</head>",
    "<body>",
    "  <!-- ARCHIVE-BREADCRUMB: vault-door-theta -->",
    "  <!-- SCRUBBED-MIRROR: /archives/edit_history.diff -->",
    "  <main>",
    "    <h1>Obsidian Relay Node 09</h1>",
    `    <p>${encodeZeroWidthInline("All external public relays report nominal uptime across Sector 4.", EMBEDDED_HTML_ZW_SECRET)}</p>`,
    "    <p>Revision v1.2 published after routine compliance redaction.</p>",
    "  </main>",
    "</body>",
    "</html>",
  ].join("\n"),
  revisions: [
    {
      version: "v1.0",
      timestamp: "2026-12-26T09:12:00Z",
      author: "k.vance@obsidian.local",
      summary: "Initial relay status bulletin published with diagnostic corridor key.",
      lines: [
        { kind: "context", text: "Relay Node: OBSIDIAN-09 (Sector 4)" },
        { kind: "added", text: "Status: ONLINE - Mirror sync verified" },
        {
          kind: "added",
          text: "Diagnostic Corridor Token: NIGHTFALL-RELAY-04",
        },
        { kind: "added", text: "Maintainer: k.vance@obsidian.local" },
      ],
    },
    {
      version: "v1.1",
      timestamp: "2026-12-27T18:45:00Z",
      author: "k.vance@obsidian.local",
      summary: "Added vault-door-theta cross-reference before audit freeze.",
      lines: [
        { kind: "context", text: "Relay Node: OBSIDIAN-09 (Sector 4)" },
        { kind: "context", text: "Status: ONLINE - Mirror sync verified" },
        {
          kind: "context",
          text: "Diagnostic Corridor Token: NIGHTFALL-RELAY-04",
        },
        {
          kind: "added",
          text: "Fallback Entry Marker: vault-door-theta (check archive HTML comments)",
        },
      ],
    },
    {
      version: "v1.2",
      timestamp: "2026-12-28T23:14:00Z",
      author: "compliance-bot@obsidian.local",
      summary: "Scrubbed diagnostic corridor token and fallback entry marker.",
      lines: [
        { kind: "context", text: "Relay Node: OBSIDIAN-09 (Sector 4)" },
        { kind: "context", text: "Status: ONLINE - Mirror sync verified" },
        {
          kind: "removed",
          text: "Diagnostic Corridor Token: NIGHTFALL-RELAY-04",
        },
        {
          kind: "removed",
          text: "Fallback Entry Marker: vault-door-theta (check archive HTML comments)",
        },
        { kind: "added", text: "Diagnostic Corridor Token: [REDACTED]" },
        {
          kind: "added",
          text: "Note: Routine compliance redaction completed.",
        },
      ],
    },
  ],
};

export const VIRTUAL_FS: VirtualDirNode = {
  kind: "dir",
  name: "/",
  path: "/",
  hidden: false,
  children: [
    {
      kind: "dir",
      name: "briefcase",
      path: "/briefcase",
      hidden: false,
      children: [
        {
          kind: "file",
          name: "README.txt",
          path: "/briefcase/README.txt",
          hidden: false,
          modified: "2026-12-28 08:15",
          content: [
            "OBSIDIAN CASE BRIEFCASE - DOSSIER #39",
            "-------------------------------------",
            "Investigator onboarding notes from ARCHIVIST-09:",
            "1. Standard directory listings omit hidden manifest dotfiles. Try `ls -a /briefcase`.",
            "2. Cross-check anomalous IP traffic in `/logs/access.log`.",
            "3. Inspect scrubbed lines in `/archives/edit_history.diff`.",
            "4. Combine findings using `/drafts/key_fragments.txt` and submit in Case Verification.",
          ].join("\n"),
        },
        {
          kind: "file",
          name: ".case_manifest",
          path: "/briefcase/.case_manifest",
          hidden: true,
          modified: "2026-12-28 08:16",
          content: [
            "CASE_ID=OBS-2026-39",
            "CUSTODIAN=ARCHIVIST-09",
            "MANIFEST_TOKEN=PHANTOM-LEDGER-07",
            "NEXT_TRACE=/logs/access.log",
            "CHECKSUM=7f9c4e1a",
          ].join("\n"),
        },
      ],
    },
    {
      kind: "dir",
      name: "logs",
      path: "/logs",
      hidden: false,
      children: [
        {
          kind: "file",
          name: "access.log",
          path: "/logs/access.log",
          hidden: false,
          modified: "2026-12-28 22:04",
          content: [
            "2026-12-28T21:58:10Z 10.0.4.12 GET /status 200 ok",
            "2026-12-28T21:59:42Z 10.0.4.18 GET /briefcase/README.txt 200 ok",
            "2026-12-28T22:01:09Z 198.51.100.77 POST /vault/drop 202 X-Relay-Token=V0FURVJNQVJLLTk5",
            "2026-12-28T22:02:14Z 10.0.4.12 GET /health 200 ok",
            "2026-12-28T22:03:55Z 10.0.4.19 GET /archives/index 403 denied",
          ].join("\n"),
        },
        {
          kind: "file",
          name: "redacted_memo.md",
          path: "/logs/redacted_memo.md",
          hidden: false,
          modified: "2026-12-28 23:20",
          content: [
            "# Internal Compliance Redaction Notice",
            "",
            "- Author on record: `k.vance@obsidian.local`",
            "- Cross-platform mirror handle: `@archivist_k9`",
            "- Action taken: Scrubbed legacy clearance line from `/archives/edit_history.diff`.",
            "- Reminder: Do not leave raw key fragments inside `/drafts/`.",
          ].join("\n"),
        },
      ],
    },
    {
      kind: "dir",
      name: "archives",
      path: "/archives",
      hidden: false,
      children: [
        {
          kind: "file",
          name: "edit_history.diff",
          path: "/archives/edit_history.diff",
          hidden: false,
          modified: "2026-12-28 23:14",
          content: [
            "--- a/relay_policy.cfg",
            "+++ b/relay_policy.cfg",
            "@@ -12,5 +12,5 @@",
            " RELAY_REGION=SECTOR-04",
            " MIRROR_OWNER=k.vance@obsidian.local",
            "-CLEARANCE_PHRASE=SILENT-MERIDIAN-42",
            "+CLEARANCE_PHRASE=[REDACTED]",
            " AUDIT_LOCK=ENABLED",
          ].join("\n"),
        },
        {
          kind: "file",
          name: "forum_post_2024.txt",
          path: "/archives/forum_post_2024.txt",
          hidden: false,
          modified: "2024-11-03 14:37",
          content: [
            "THREAD: Mirror Topology Archive (2024-11-03)",
            "HANDLE: @archivist_k9",
            "BODY:",
            "Moved the old obsidian backup keys off the public status host.",
            "If you are tracing my handle across mirrors, remember our node suffix is 09.",
            "Draft synthesis notes remain under /drafts/key_fragments.txt.",
          ].join("\n"),
        },
      ],
    },
    {
      kind: "dir",
      name: "drafts",
      path: "/drafts",
      hidden: false,
      children: [
        {
          kind: "file",
          name: "key_fragments.txt",
          path: "/drafts/key_fragments.txt",
          hidden: false,
          modified: "2026-12-29 01:05",
          content: [
            "FRAGMENT_A: prefix from /briefcase/.case_manifest -> PHANTOM",
            "FRAGMENT_B: core word from /archives/edit_history.diff -> MERIDIAN",
            "FRAGMENT_C: node suffix from @archivist_k9 forum post -> 09",
            "RAW_DUMP: \u0000\u0007\u0002SIG::PHANTOM-MERIDIAN-09\u0000\u0003END",
            "FINAL_CASE_KEY=PHANTOM-MERIDIAN-09",
          ].join("\n"),
        },
      ],
    },
  ],
};

export const OSINT_HUNT_OBJECTIVES: readonly OsintHuntObjective[] = [
  {
    id: "hidden-manifest",
    title: "Hidden Manifest Token",
    hint: "Reveal hidden dotfiles in /briefcase to extract MANIFEST_TOKEN.",
    expectedAnswer: "PHANTOM-LEDGER-07",
    sourcePath: "/briefcase/.case_manifest",
  },
  {
    id: "scrubbed-diff",
    title: "Scrubbed Diff Phrase",
    hint: "Inspect the removed line inside /archives/edit_history.diff.",
    expectedAnswer: "SILENT-MERIDIAN-42",
    sourcePath: "/archives/edit_history.diff",
  },
  {
    id: "final-case-key",
    title: "Assembled Case Key",
    hint: "Combine fragments or run `strings` on /drafts/key_fragments.txt.",
    expectedAnswer: "PHANTOM-MERIDIAN-09",
    sourcePath: "/drafts/key_fragments.txt",
  },
];

function normalizeAnswer(value: string): string {
  return value
    .trim()
    .toUpperCase()
    .replace(/[\s_]+/g, "-");
}

export function verifyHuntObjective(
  objectiveId: string,
  submission: string
): boolean {
  const objective = OSINT_HUNT_OBJECTIVES.find(
    (item) => item.id === objectiveId
  );
  if (!objective) {
    return false;
  }
  return normalizeAnswer(submission) === normalizeAnswer(objective.expectedAnswer);
}

export function resolveVirtualPath(cwd: string, target?: string): string {
  const trimmedTarget = (target ?? "").trim();
  const base =
    trimmedTarget === ""
      ? cwd
      : trimmedTarget === "~"
        ? "/"
        : trimmedTarget.startsWith("~/")
          ? `/${trimmedTarget.slice(2)}`
          : trimmedTarget.startsWith("/")
            ? trimmedTarget
            : `${cwd === "/" ? "" : cwd}/${trimmedTarget}`;

  const segments = base.split("/");
  const stack: string[] = [];
  for (const segment of segments) {
    if (segment === "" || segment === ".") {
      continue;
    }
    if (segment === "..") {
      stack.pop();
    } else {
      stack.push(segment);
    }
  }
  return stack.length === 0 ? "/" : `/${stack.join("/")}`;
}

export function getNodeAtPath(path: string): VirtualFsNode | null {
  const normalized = resolveVirtualPath("/", path);
  if (normalized === "/") {
    return VIRTUAL_FS;
  }
  const parts = normalized.slice(1).split("/");
  let current: VirtualFsNode = VIRTUAL_FS;
  for (const part of parts) {
    if (current.kind !== "dir") {
      return null;
    }
    const next: VirtualFsNode | undefined = current.children.find(
      (child) => child.name === part
    );
    if (!next) {
      return null;
    }
    current = next;
  }
  return current;
}

function collectFiles(
  node: VirtualFsNode,
  includeHidden: boolean,
  acc: VirtualFileNode[]
): void {
  if (node.kind === "file") {
    if (includeHidden || !node.hidden) {
      acc.push(node);
    }
    return;
  }
  for (const child of node.children) {
    collectFiles(child, includeHidden, acc);
  }
}

export function listVirtualFiles(
  includeHidden: boolean
): readonly VirtualFileNode[] {
  const files: VirtualFileNode[] = [];
  collectFiles(VIRTUAL_FS, includeHidden, files);
  return files;
}

function collectAllNodes(node: VirtualFsNode, acc: VirtualFsNode[]): void {
  acc.push(node);
  if (node.kind === "dir") {
    for (const child of node.children) {
      collectAllNodes(child, acc);
    }
  }
}

function tokenizeCommand(rawCommand: string): readonly string[] {
  const tokens: string[] = [];
  let current = "";
  let quote: '"' | "'" | null = null;

  for (let i = 0; i < rawCommand.length; i += 1) {
    const ch = rawCommand.charAt(i);
    if (quote !== null) {
      if (ch === quote) {
        quote = null;
      } else {
        current += ch;
      }
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current);
        current = "";
      }
    } else {
      current += ch;
    }
  }

  if (current.length > 0) {
    tokens.push(current);
  }
  return tokens;
}

function extractPrintableStrings(content: string, minLength = 4): readonly string[] {
  const found: string[] = [];
  let run = "";
  for (let i = 0; i < content.length; i += 1) {
    const code = content.charCodeAt(i);
    if (code >= 0x20 && code <= 0x7e) {
      run += content.charAt(i);
    } else {
      const trimmed = run.trim();
      if (trimmed.length >= minLength) {
        found.push(trimmed);
      }
      run = "";
    }
  }
  const trailing = run.trim();
  if (trailing.length >= minLength) {
    found.push(trailing);
  }
  return found;
}

export function runVirtualCommand(
  cwd: string,
  rawCommand: string
): VirtualCommandResult {
  const safeCwd = resolveVirtualPath("/", cwd);
  const tokens = tokenizeCommand(rawCommand.trim());
  const cmd = tokens[0]?.toLowerCase();

  if (!cmd) {
    return { nextCwd: safeCwd, lines: [] };
  }

  switch (cmd) {
    case "help":
      return {
        nextCwd: safeCwd,
        lines: [
          "AVAILABLE FORENSIC SHELL COMMANDS:",
          "  help                   Show this command reference",
          "  pwd                    Print current working directory",
          "  ls [-a] [path]         List directory entries (-a reveals hidden dotfiles)",
          "  cd <dir>               Change working directory",
          "  cat <file>             Display full file contents",
          "  grep <term> [path]     Search files recursively for a case-insensitive term",
          "  strings <file>         Extract printable ASCII sequences from a file",
          "  find <term>            Locate paths matching a filename or keyword",
          "  clear                  Clear terminal scrollback",
        ],
      };

    case "pwd":
      return { nextCwd: safeCwd, lines: [safeCwd] };

    case "clear":
      return { nextCwd: safeCwd, lines: [], clear: true };

    case "ls": {
      let showHidden = false;
      let targetArg: string | undefined;
      for (let i = 1; i < tokens.length; i += 1) {
        const arg = tokens[i] ?? "";
        if (arg.startsWith("-")) {
          if (arg.includes("a")) {
            showHidden = true;
          }
        } else if (targetArg === undefined) {
          targetArg = arg;
        }
      }
      const targetPath = resolveVirtualPath(safeCwd, targetArg);
      const node = getNodeAtPath(targetPath);
      if (!node) {
        return {
          nextCwd: safeCwd,
          lines: [`ls: cannot access '${targetArg ?? targetPath}': No such file or directory`],
          error: true,
        };
      }
      if (node.kind === "file") {
        return { nextCwd: safeCwd, lines: [node.path] };
      }
      const visible = node.children.filter(
        (child) => showHidden || !child.hidden
      );
      if (visible.length === 0) {
        return { nextCwd: safeCwd, lines: ["(empty directory)"] };
      }
      const formatted = visible.map((child) =>
        child.kind === "dir"
          ? `${child.name}/`
          : `${child.name}  [${child.modified}]`
      );
      return { nextCwd: safeCwd, lines: formatted };
    }

    case "cd": {
      const targetArg = tokens[1];
      const nextPath =
        targetArg === undefined ? "/" : resolveVirtualPath(safeCwd, targetArg);
      const node = getNodeAtPath(nextPath);
      if (!node) {
        return {
          nextCwd: safeCwd,
          lines: [`cd: no such directory: ${targetArg ?? nextPath}`],
          error: true,
        };
      }
      if (node.kind !== "dir") {
        return {
          nextCwd: safeCwd,
          lines: [`cd: not a directory: ${targetArg ?? nextPath}`],
          error: true,
        };
      }
      return { nextCwd: node.path, lines: [] };
    }

    case "cat": {
      const targetArg = tokens[1];
      if (!targetArg) {
        return {
          nextCwd: safeCwd,
          lines: ["cat: missing file operand"],
          error: true,
        };
      }
      const targetPath = resolveVirtualPath(safeCwd, targetArg);
      const node = getNodeAtPath(targetPath);
      if (!node) {
        return {
          nextCwd: safeCwd,
          lines: [`cat: ${targetArg}: No such file or directory`],
          error: true,
        };
      }
      if (node.kind !== "file") {
        return {
          nextCwd: safeCwd,
          lines: [`cat: ${targetArg}: Is a directory`],
          error: true,
        };
      }
      return { nextCwd: safeCwd, lines: node.content.split("\n") };
    }

    case "grep": {
      const term = tokens[1];
      if (!term) {
        return {
          nextCwd: safeCwd,
          lines: ["grep: usage: grep <term> [path]"],
          error: true,
        };
      }
      const searchRootPath = resolveVirtualPath(safeCwd, tokens[2]);
      const searchNode = getNodeAtPath(searchRootPath);
      if (!searchNode) {
        return {
          nextCwd: safeCwd,
          lines: [`grep: ${tokens[2] ?? searchRootPath}: No such file or directory`],
          error: true,
        };
      }
      const targetFiles: VirtualFileNode[] = [];
      collectFiles(searchNode, true, targetFiles);
      const needle = term.toLowerCase();
      const matches: string[] = [];
      for (const file of targetFiles) {
        const fileLines = file.content.split("\n");
        for (let idx = 0; idx < fileLines.length; idx += 1) {
          const line = fileLines[idx] ?? "";
          if (line.toLowerCase().includes(needle)) {
            matches.push(`${file.path}:${idx + 1}: ${line}`);
          }
        }
      }
      if (matches.length === 0) {
        return {
          nextCwd: safeCwd,
          lines: [`grep: no matches found for '${term}' in ${searchRootPath}`],
        };
      }
      return { nextCwd: safeCwd, lines: matches };
    }

    case "strings": {
      const targetArg = tokens[1];
      if (!targetArg) {
        return {
          nextCwd: safeCwd,
          lines: ["strings: missing file operand"],
          error: true,
        };
      }
      const targetPath = resolveVirtualPath(safeCwd, targetArg);
      const node = getNodeAtPath(targetPath);
      if (!node || node.kind !== "file") {
        return {
          nextCwd: safeCwd,
          lines: [`strings: ${targetArg}: No readable file found`],
          error: true,
        };
      }
      const extracted = extractPrintableStrings(node.content, 4);
      return {
        nextCwd: safeCwd,
        lines:
          extracted.length > 0
            ? extracted
            : ["(no printable ASCII strings of length >= 4)"],
      };
    }

    case "find": {
      const term = tokens[1];
      if (!term) {
        return {
          nextCwd: safeCwd,
          lines: ["find: usage: find <term>"],
          error: true,
        };
      }
      const allNodes: VirtualFsNode[] = [];
      collectAllNodes(VIRTUAL_FS, allNodes);
      const needle = term.toLowerCase();
      const hits = allNodes
        .filter(
          (node) =>
            node.path !== "/" &&
            (node.name.toLowerCase().includes(needle) ||
              node.path.toLowerCase().includes(needle))
        )
        .map((node) => (node.kind === "dir" ? `${node.path}/` : node.path));
      return {
        nextCwd: safeCwd,
        lines:
          hits.length > 0 ? hits : [`find: no paths matching '${term}'`],
      };
    }

    default:
      return {
        nextCwd: safeCwd,
        lines: [
          `Command not found: ${cmd}. Type 'help' to list supported forensic commands.`,
        ],
        error: true,
      };
  }
}
