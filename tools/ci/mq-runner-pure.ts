/**
 * Pure helpers for the serial merge runner (tools/ci/mq-runner.ts): queue lines are `branch<TAB>subject[<TAB>--fix]`; duplicates by
 * branch are dropped (first wins), and a merge that exits 4 (conflict abort), 5 (conflict markers), 7 (reverted new red) or 10 (invalid JSON), or a stale base (8), yields a
 * "resolve and requeue" row for `ready.md` so the coordinator can refill from it.
 */
import { MAX_FORK_BEHIND } from './merge-queue-pure';
import { EXIT_CONFLICT, EXIT_DIRTY_MAIN, EXIT_MERGE_LOCKED, EXIT_PC_FROZEN, EXIT_STALE_FORK, RC_TABLE } from './mq-rc';

export { EXIT_CONFLICT };
/** Pseudo exit code for a branch the runner refused before merging because its base is stale. */
export const EXIT_STALE_BASE = EXIT_STALE_FORK;
/** A branch whose base is more than this many first-parent commits behind main is refused (estimate, not measured). */
export const MAX_BASE_BEHIND = 100;

/** Git args for the stale check: exit 0 when `main~MAX` is an ancestor of the branch (base fresh enough), 1 when stale. */
export const staleBaseArgs = (branch: string, max: number = MAX_BASE_BEHIND): string[] => ['merge-base', '--is-ancestor', `main~${String(max)}`, branch];

/** `git merge-base --is-ancestor` status: 0 fresh, 1 stale; any other status (e.g. main shorter than max) is treated as fresh. */
export const isStaleBase = (status: number | null): boolean => status === 1;

export const queueBranch = (line: string): string => line.split('\t')[0] as string;

/** Optional third tab field marking a `--fix` row: `branch<TAB>subject<TAB>--fix`; two-field lines (mq-add.sh) still parse as non-fix. */
export const FIX_FIELD = '--fix';
export function parseQueueLine(line: string): { branch: string; subject: string; fix: boolean } {
  const f = line.split('\t');
  const fix = f.length >= 3 && f[f.length - 1] === FIX_FIELD;
  return { branch: f[0] as string, subject: f.slice(1, fix ? -1 : undefined).join('\t'), fix };
}
export const queueLine = (branch: string, subject: string, fix: boolean): string => `${branch}\t${subject}${fix ? `\t${FIX_FIELD}` : ''}\n`;
/** True when every changed path is a `*.md` file under docs/ or ideas/ (and at least one path changed): such a row cannot break code gates, so it may jump the queue. */
export const isDocsOnlyPaths = (paths: readonly string[]): boolean => paths.length > 0 && paths.every((p) => /^(docs|ideas)\/.+\.md$/.test(p));
/** `git diff` argv listing the paths a branch changes against main. */
export const changedPathsArgs = (branch: string): string[] => ['diff', '--name-only', `main...${branch}`];
/**
 * Next row to run, in order: the first `--fix` row (a fix row queued behind non-fix rows starved for hours), then, when not frozen, the first docs-only row
 * (`docsOnly(branch)` is the only I/O, called lazily; omitted = no docs lane), then the head. While the PC gate is frozen only fix rows run (the runner sleeps).
 * Called only between merges: the row being merged is removed before the next pick, so reordering never moves it.
 */
export function nextRow(lines: readonly string[], frozen: boolean, docsOnly?: (branch: string) => boolean): string | undefined {
  const fix = lines.find((l) => parseQueueLine(l).fix);
  if (fix !== undefined || frozen) return fix;
  return (docsOnly ? lines.find((l) => docsOnly(queueBranch(l))) : undefined) ?? lines[0];
}
/** Queue lines with the branch's row rewritten in place as a `--fix` row; undefined when the branch is not queued or already a fix row. */
export function upgradeToFix(lines: readonly string[], branch: string, subject: string): string[] | undefined {
  const i = lines.findIndex((l) => queueBranch(l) === branch);
  if (i < 0 || parseQueueLine(lines[i] as string).fix) return undefined;
  return lines.map((l, k) => (k === i ? queueLine(branch, subject, true).trimEnd() : l));
}
/** merge:queue argv for a queue row. */
export const mergeQueueArgs = (r: { branch: string; subject: string; fix: boolean }): string[] => ['pnpm', 'merge:queue', ...(r.fix ? [FIX_FIELD] : []), r.branch, r.subject];
/** rc 6 (merge lock held), rc 13 (PC gate frozen, non-fix row) and rc 17 (main checkout dirty: global, not the branch's fault) keep the row queued and wait; every other rc drops it. */
export const keepsRow = (rc: number): boolean => rc === EXIT_MERGE_LOCKED || rc === EXIT_PC_FROZEN || rc === EXIT_DIRTY_MAIN;
/** Inverse of {@link keepsRow}: every other rc (red rows, `--fix` rows too) drops the row after its result line is logged. */
export const dropsRow = (rc: number): boolean => !keepsRow(rc);

/** Queue text with every row for `branch` removed (`--fix` rows too) and blank lines dropped, applied to the text as it is now so rows appended meanwhile (other branches) stay. */
export const removeBranchRows = (raw: string, branch: string): string =>
  raw
    .split('\n')
    .filter((l) => l.trim() && queueBranch(l) !== branch)
    .map((l) => `${l}\n`)
    .join('');

/** Drops blank lines and later lines for a branch already queued (first position wins); the kept row becomes the `--fix` variant when any duplicate is `--fix`. */
export function dedupeQueue(lines: readonly string[]): string[] {
  const idx = new Map<string, number>();
  const out: string[] = [];
  for (const l of lines) {
    if (!l.trim()) continue;
    const b = queueBranch(l);
    const at = idx.get(b);
    if (at === undefined) {
      idx.set(b, out.length);
      out.push(l);
    } else if (parseQueueLine(l).fix && !parseQueueLine(out[at] as string).fix) {
      out[at] = queueLine(b, parseQueueLine(l).subject, true).trimEnd();
    }
  }
  return out;
}

export const briefSlug = (branch: string): string => `resolve-${branch.replace(/[^A-Za-z0-9._-]/g, '-')}`;

const WHY: Record<number, string> = { ...Object.fromEntries(RC_TABLE.filter((e) => e.why).map((e) => [e.code, e.why as string])), [EXIT_STALE_BASE]: `stale fork: merge:queue refuses a base more than ${String(MAX_FORK_BEHIND)} first-parent commits behind main (the runner pre-check refuses more than ${String(MAX_BASE_BEHIND)})` };

/** ` why: <reason>` for a refusal rc (so the `mq: <branch> rc=N` result line carries it), '' for rc 0 and codes without a reason. */
export const refusalSuffix = (rc: number): string => (rc !== 0 && WHY[rc] ? ` why: ${WHY[rc]}` : '');

/** Claim slugs a landed row releases: the branch itself and the subject's trailing `(wp-id)` (the idea slug the builder claimed under). */
export function claimSlugsFor(branch: string, subject: string): string[] {
  const wp = /\(([A-Za-z0-9._-]+)\)\s*$/.exec(subject)?.[1];
  return wp && wp !== branch ? [branch, wp] : [branch];
}

/**
 * ready.md text to append for a failed merge (rc 4, 5, 7, 8 or 10), or '' when rc needs no brief or the slug is already listed.
 * The second line is a non-row note (parseReady skips it).
 */
export function resolveBrief(branch: string, subject: string, rc: number, existingReady: string, markerAt = ''): string {
  const why = WHY[rc];
  if (!why) return '';
  const slug = briefSlug(branch);
  if (existingReady.split('\n').some((l) => l.startsWith(`- ${slug} |`))) return '';
  return `- ${slug} | size:S | files: | shared: | sim:no | probe:\n  note: rc ${String(rc)} ${why}${markerAt ? ` (first at ${markerAt})` : ''}; resolve against current main and requeue branch ${branch} ("${subject}")\n`;
}

/** Runner log file name (inside ~/claudetmp); the skip line is appended here as well as printed. */
export const RUNNER_LOG = 'mq-runner.log';
export const skipLine = (branch: string): string => `mq: skip ${branch} (0 ahead or missing)`;

/** New queue file text with the finished row removed from the CURRENT file contents, so rows appended during a long merge survive (blank lines dropped). */
export const removeRow = (currentRaw: string, line: string): string =>
  currentRaw
    .split('\n')
    .filter((l) => l.trim() && l !== line)
    .map((l) => `${l}\n`)
    .join('');

/** Queue text with duplicate branches and blank lines dropped, applied to whatever the file holds now. */
export const dedupeRaw = (currentRaw: string): string =>
  dedupeQueue(currentRaw.split('\n'))
    .map((l) => `${l}\n`)
    .join('');

/** File access for {@link rewriteQueue}; the runner passes real fs calls, tests pass an in-memory fake. */
export interface QueueIo {
  read: () => string;
  /** Byte size of the live queue file right now. */
  size: () => number;
  /** Writes the text to a temp file in the queue's directory. */
  writeTmp: (text: string) => void;
  /** Renames the temp file over the queue. */
  commit: () => void;
}

export const REWRITE_ATTEMPTS = 10;

/**
 * Concurrent-append-safe queue rewrite: re-reads the CURRENT file, applies `transform` to it (never to an older snapshot), writes a temp file,
 * and renames it over the queue only if the file did not grow meanwhile (mq-add.sh appends with a plain `>>`); otherwise retries.
 * Returns false when the text did not change (nothing written) or when every attempt lost the race (queue left untouched).
 */
export function rewriteQueue(io: QueueIo, transform: (currentRaw: string) => string, attempts: number = REWRITE_ATTEMPTS): boolean {
  for (let i = 0; i < attempts; i++) {
    const cur = io.read();
    const next = transform(cur);
    if (next === cur) return false;
    io.writeTmp(next);
    if (io.size() !== Buffer.byteLength(cur)) continue;
    io.commit();
    return true;
  }
  return false;
}

export const MQ_RUNNER_USAGE = 'usage: tsx tools/ci/mq-runner.ts [queue-file]';

/** Error text when argv (after the script) is not at most one queue-file path (a leading `-` is a flag, never a file), else undefined. */
export function runnerArgsError(argv: readonly string[]): string | undefined {
  const flag = argv.find((a) => a.startsWith('-'));
  if (flag !== undefined) return `mq-runner: unknown flag ${flag}\n${MQ_RUNNER_USAGE}`;
  if (argv.length > 1) return `mq-runner: takes at most one queue file, got ${String(argv.length)} arguments\n${MQ_RUNNER_USAGE}`;
  return undefined;
}

/** Print a runner line and also append it to the log only when stdout is not that log already (the usual launch redirects stdout into it, which printed every `mq:` line twice). */
export function emitRunnerLine(line: string, stdoutIsLog: boolean, print: (l: string) => void, append: (l: string) => void): void {
  print(line);
  if (!stdoutIsLog) append(`${line}\n`);
}

/** Stop file name inside the queue runtime dir: `mq-runner-stop.sh` touches it; the runner checks it only at the top of a pass, never mid-merge. */
export const STOP_FILE = 'mq-runner.stop';
export const STOP_LINE = 'mq: runner stopped by stop file';
/** True when the stop file exists; `exists` is the only I/O (the runner passes real fs, tests a fake). */
export const stopRequested = (exists: (file: string) => boolean, dir: string): boolean => exists(`${dir}/${STOP_FILE}`);
