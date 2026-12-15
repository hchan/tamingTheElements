/**
 * Pure-ish helpers for the merge lock and the risk-lane shadow line (plan S12). The lock is the shared `merge` lock from
 * gate-locks.ts (stale after 4 h or a dead pid), kept in `<git-common-dir>/tte-locks` so every worktree sees it.
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { acquireLock, lockHolder, makeOwner, releaseLock, type GateLockOptions } from './gate-locks';
import { classify } from './risk-paths';
import { parseOwed, type OwedRerun } from './owed-reruns';
import { dataFileTests } from './data-file-tests';
import { isTestFile } from './redmain-fix-logic';
import { EXIT_CONFLICT, EXIT_DELETED_TESTS, EXIT_DONE_TWIN, EXIT_IDEA_NOT_MOVED, EXIT_INVALID_JSON, EXIT_MERGE_LOCKED, EXIT_NEW_RED, EXIT_PC_FROZEN, EXIT_STALE_FORK } from './mq-rc';

export const MERGE_LOCK = 'merge';
/** A live merge can wait up to 30 min for a gate and then run checks: the merge lock only counts as stale after 4 h (estimate; gate-locks DEFAULT_MAX_AGE_MS stays 30 min for cpu-slot). A dead pid is still reclaimed at once. */
export const MERGE_LOCK_MAX_AGE_MS = 4 * 60 * 60_000;
const mergeLockOpts = (o: GateLockOptions): GateLockOptions => ({ ...o, maxAgeMs: o.maxAgeMs ?? MERGE_LOCK_MAX_AGE_MS });
export { EXIT_MERGE_LOCKED };

export function lockRootFor(gitCommonDir: string): string {
  return join(gitCommonDir, 'tte-locks');
}

/** Shadow output only: which lane the branch diff would take. Never changes behaviour. */
export function riskLaneLine(changed: readonly string[]): string {
  const v = classify(changed);
  return `risk lane: ${v.risk === 'risky' ? 'risky - ' : 'safe - '}${v.reason}`;
}

export function lockedMessage(holder: { pid: number; cwd: string; cmd: string } | undefined): string {
  const who = holder ? `pid ${String(holder.pid)} (${holder.cmd})` : 'another process';
  return `merge lock held by ${who}; a second concurrent merge is refused. Retry when it finishes (stale after 4 h or a dead pid).`;
}

/** Runs `fn` holding the merge lock; releases it on every exit path. Returns `{ locked: true, message }` without running `fn` when held. */
export function withMergeLock<T>(o: GateLockOptions, cmd: string, fn: () => T): { locked: false; value: T } | { locked: true; message: string } {
  const opts = mergeLockOpts(o);
  mkdirSync(opts.root, { recursive: true });
  if (!acquireLock(opts, MERGE_LOCK, makeOwner(cmd))) return { locked: true, message: lockedMessage(lockHolder(opts, MERGE_LOCK)) };
  try {
    return { locked: false, value: fn() };
  } finally {
    releaseLock(opts, MERGE_LOCK);
  }
}

/** True when a live merge holds the lock (owner pid alive and younger than the 4 h stale age). Read-only: never takes or reclaims the lock, never looks at process command lines (a `pgrep -f merge-queue` matches unrelated greps). */
export function mergeLockBusy(o: GateLockOptions, now: number = Date.now(), isAlive: (pid: number) => boolean = pidAlive): boolean {
  const h = lockHolder(o, MERGE_LOCK);
  return h !== undefined && isAlive(h.pid) && now - h.startedAt <= (o.maxAgeMs ?? MERGE_LOCK_MAX_AGE_MS);
}

function pidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'EPERM';
  }
}

export async function withMergeLockAsync<T>(o: GateLockOptions, cmd: string, fn: () => Promise<T>): Promise<{ locked: false; value: T } | { locked: true; message: string }> {
  const opts = mergeLockOpts(o);
  mkdirSync(opts.root, { recursive: true });
  if (!acquireLock(opts, MERGE_LOCK, makeOwner(cmd))) return { locked: true, message: lockedMessage(lockHolder(opts, MERGE_LOCK)) };
  try {
    return { locked: false, value: await fn() };
  } finally {
    releaseLock(opts, MERGE_LOCK);
  }
}

export const OPTIMISTIC_FLAG = '.claude/optimistic-merge.on';

export const NO_LAPTOP_GATES_FLAG = '.claude/no-laptop-gates.on';

export type PostMergeMode = { mode: 'optimistic' | 'full' | 'skip'; reason: string };

let warnedUnreadableFreeze = false;

/** Reads the PC gate freeze from `<git-common-dir>/tte-gate/pc-gate-status.json`. A missing file means not frozen (normal before the first PC run); an unreadable or unparsable file fails closed (frozen) with one stderr line per process. */
export function isFrozen(gitCommonDir: string, read: (p: string) => string = (p) => readFileSync(p, 'utf8')): boolean {
  const file = join(gitCommonDir, 'tte-gate', 'pc-gate-status.json');
  try {
    const s = JSON.parse(read(file)) as { freeze?: { on?: unknown } } | null;
    return s?.freeze?.on === true;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return false;
    if (!warnedUnreadableFreeze) {
      warnedUnreadableFreeze = true;
      process.stderr.write(`merge:queue: ${file} is unreadable (${e instanceof Error ? e.message : String(e)}); treating the PC gate as frozen (fail closed)\n`);
    }
    return true;
  }
}

/** Optimistic mode (plan S13; owner 2026-11-28: gate:fast dropped everywhere): with the opt-in flag every merge gets the cheap check, including risky paths, `--fix` and PC-freeze merges. The risk lane is information only; the nightly gate:commit is the full check. */
export function postMergeMode(i: { flagOn: boolean; frozen: boolean; fix: boolean; changed: readonly string[]; noLaptopGates?: boolean }): PostMergeMode {
  if (i.noLaptopGates) return { mode: 'skip', reason: 'no-laptop-gates switch on: the conflict-marker scan, the changed-JSON check and `tsc -b` run; the PC runs the other checks' };
  if (!i.flagOn) return { mode: 'full', reason: 'optimistic mode off' };
  const v = classify(i.changed);
  const extra = [i.fix ? '--fix merge' : '', i.frozen ? 'PC gate freeze on' : ''].filter(Boolean);
  const lane = v.risk === 'risky' ? `risk lane (info only): ${v.reason}` : v.reason;
  return { mode: 'optimistic', reason: [...extra, lane].join('; ') };
}

/** Under a PC gate freeze only `--fix` merges land (coordinator-loop rule 5); returns the refusal text for any other merge, undefined when allowed. */
export function freezeRefusal(i: { frozen: boolean; fix: boolean }): string | undefined {
  if (!i.frozen || i.fix) return undefined;
  return `merge:queue: refusing to merge: the PC gate is frozen and only --fix merges land under a freeze (rc ${String(EXIT_PC_FROZEN)}). Re-run with --fix for a fix, or wait for the freeze to lift; the branch is untouched.`;
}

/** Decision for a failed `git merge`: how to resolve the conflicted `files` (ideas-only union, additive ledgers) or abort with rc. `resolvable(f)` says whether additive file `f` has only additive hunks. */
export type ConflictPlan = { action: 'ideas-union' } | { action: 'ledger' } | { action: 'additive'; files: string[] } | { action: 'abort'; rc: number };
export function conflictPlan(i: { files: readonly string[]; additive: readonly string[]; resolvable: (f: string) => boolean }): ConflictPlan {
  if (isIdeasOnly(i.files)) return { action: 'ideas-union' };
  if (i.files.length === 1 && i.files[0] === OWED_LEDGER) return { action: 'ledger' };
  const hard = i.files.filter((f) => !i.additive.includes(f));
  if (hard.length > 0 || i.files.length === 0 || !i.files.every(i.resolvable)) return { action: 'abort', rc: EXIT_CONFLICT };
  return { action: 'additive', files: [...i.files] };
}

export const noLaptopGatesOn = (repoRoot: string): boolean => existsSync(join(repoRoot, NO_LAPTOP_GATES_FLAG));

export const flagExists = (repoRoot: string): boolean => existsSync(join(repoRoot, OPTIMISTIC_FLAG));

/** Cheap check commands (as `corepack` args): typecheck, depcruise (core-only-via-index slips past typecheck), plus eslint on the changed lintable files that still exist. */
export function cheapCheckSteps(changed: readonly string[], exists: (p: string) => boolean): string[][] {
  const lint = changed.filter((p) => /\.(ts|tsx|mts|cjs|js|mjs)$/.test(p) && exists(p));
  const steps = [['pnpm', 'typecheck'], ['pnpm', 'depcruise']];
  if (lint.length) steps.push(['pnpm', 'exec', 'eslint', ...lint]);
  const ratchets = ratchetTestsFor(changed);
  if (ratchets.length) steps.push(['pnpm', 'exec', 'vitest', 'run', '--project', 'repo', ...ratchets]);
  return steps;
}

/** The steps after a merge per mode. no-laptop-gates keeps the typecheck plus the cheap ideas/ and docs/ metadata ratchets (vitest --project repo, about 2.5 s); src/ and tests/e2e/ ratchets stay out to spare the laptop (three test-file type errors reached main without the typecheck, 2026-11-30; an empty idea `status:` reached main at e1a7a37 without the ratchet, 2026-12-11). */
export function postMergeSteps(mode: PostMergeMode['mode'], changed: readonly string[], exists: (p: string) => boolean): string[][] {
  if (mode === 'skip') {
    // Metadata-only ratchets (ideas/, docs/ text checks, about 2.5 s) still run: an empty `status:` in ideas/done reached main at e1a7a37 on 2026-12-11 because skip mode ran the typecheck alone.
    const ratchets = ratchetTestsFor(changed.filter((p) => /^(ideas|docs)\//.test(p)));
    return ratchets.length ? [['pnpm', 'typecheck'], ['pnpm', 'exec', 'vitest', 'run', '--project', 'repo', ...ratchets]] : [['pnpm', 'typecheck']];
  }
  return mode === 'optimistic' ? cheapCheckSteps(changed, exists) : [['pnpm', 'gate:fast']];
}

export interface StepResult { status: number; stdout: string; stderr: string }
/** Runs steps in order through an injectable runner; stops at the first non-zero status. */
export function runSteps(cmds: readonly string[][], run: (c: string[]) => StepResult): { status: number; failedCmd?: string[]; out: string } {
  for (const c of cmds) {
    const r = run(c);
    if (r.status !== 0) return { status: r.status, failedCmd: c, out: `${r.stdout}\n${r.stderr}` };
  }
  return { status: 0, out: '' };
}

/** The first `n` tsc error lines (`file(line,col): error TSxxxx`) of a failed typecheck; falls back to the first n non-empty lines. */
export function firstErrorLines(out: string, n = 10): string[] {
  const lines = out.split('\n').filter((l) => l.trim());
  const errs = lines.filter((l) => /error TS\d+/.test(l));
  return (errs.length ? errs : lines).slice(0, n);
}

export { EXIT_INVALID_JSON };

/** Changed JSON ledgers the cheap check must parse: tools/ci/*.json and tests/fixtures/** /*.json. */
export const isCheckedJsonPath = (p: string): boolean => /^tools\/ci\/[^/]+\.json$/.test(p) || /^tests\/fixtures\/.+\.json$/.test(p);

/** Changed paths to JSON-check: checked JSON paths that still exist (a deleted file has nothing to parse). */
export const jsonFilesToCheck = (changed: readonly string[], exists: (p: string) => boolean): string[] => changed.filter((p) => isCheckedJsonPath(p) && exists(p));

/** One message per file whose text is not valid JSON (a trailing comma once broke owed-reruns.json on main). */
export function invalidJsonFiles(files: readonly { path: string; text: string }[]): string[] {
  const out: string[] = [];
  for (const f of files) {
    if (!isCheckedJsonPath(f.path)) continue;
    try {
      JSON.parse(f.text);
    } catch (e) {
      out.push(`${f.path}: invalid JSON (${e instanceof Error ? e.message : String(e)})`);
    }
  }
  return out;
}

/** Changed-path prefix -> the fast tests/repo ratchets it can break (a new e2e spec once broke three of them past the cheap check). */
/** Repo tests that fail when an idea path cited by a spec or doc no longer exists. */
export const IDEA_PATH_TESTS = ['tests/repo/e2e-idea-paths.test.ts', 'tests/repo/docs-idea-paths.test.ts'] as const;

export const E2E_SCAN_TESTS = [
  'tests/repo/touched-specs.test.ts', 'tests/repo/e2e-inline-raf-guard.test.ts', 'tests/repo/e2e-swallowed-catch.test.ts', 'tests/repo/e2e-spec-banned-words.test.ts',
  'tests/repo/e2e-no-screenshot-in-poll.test.ts', 'tests/repo/e2e-arena-ready-single-def.test.ts', 'tests/repo/e2e-capture-fixture-adopted.test.ts', 'tests/repo/known-red-titles-exist.test.ts',
] as const;

export const RATCHET_TESTS_BY_PATH: readonly (readonly [RegExp, readonly string[]])[] = [
  [/^tests\/e2e\//, ['tests/repo/e2e-raw-waits.test.ts', 'tests/repo/e2e-screenshot-paths.test.ts', 'tests/repo/test-tiers.test.ts', 'tests/repo/test-file-size.test.ts']],
  [/^src\//, ['tests/repo/file-size.test.ts', 'tests/repo/tte-hook-guard.test.ts']],
  [/^docs\/REPO-MAP\.md$/, ['tests/repo/repo-map.test.ts']],
  // Metadata edits that reached main red four times on 2026-11-30 (ideas links/status, durations canonical form, ledger count); the four files run in about 2.5 s.
  [/^ideas\//, ['tests/repo/ideas-links.test.ts', 'tests/repo/ideas-queue.test.ts', ...IDEA_PATH_TESTS]],
  // An idea moved or renamed leaves a spec citing the old path, and a spec edit can cite a missing path (two PC-gate reds, 2026-12-11).
  [/^tests\/e2e\//, [...IDEA_PATH_TESTS, 'tests/repo/ideas-queue.test.ts']],
  [/^tools\/ci\/e2e-durations(\.json|\.ts)$/, ['tests/repo/touched-specs.test.ts']],
  [/^tests\/e2e\/.*\.spec\.ts$/, ['tests/repo/touched-specs.test.ts']],
  // Every tests/repo guard that scans tests/e2e: a spec-only change broke touched-specs and e2e-inline-raf-guard past the cheap check (red main, 2026-12-14).
  [/^tests\/e2e\//, E2E_SCAN_TESTS],
  [/^tools\/ci\/owed-reruns(\.json|\.ts)$/, ['tests/repo/owed-reruns.test.ts']],
];

export function ratchetTestsFor(changed: readonly string[]): string[] {
  const out = new Set<string>();
  for (const [re, tests] of RATCHET_TESTS_BY_PATH) if (changed.some((p) => re.test(p))) for (const t of tests) out.add(t);
  // Data files read at runtime (durations.json -> e2e-p0.test.ts) that no import trace reaches.
  for (const t of dataFileTests(changed)) out.add(t);
  return [...out];
}

/** True for the cheap-check ratchet step (`pnpm exec vitest run --project repo ...`). */
export const isRatchetStep = (cmd: readonly string[]): boolean => cmd.includes('vitest') && cmd.includes('--project') && cmd.includes('repo');

/** Untracked files the ratchets read from disk (ideas/, tests/e2e/); a clean parent worktree lacks them, so a ratchet failure with any present is not proof of a new red. */
export const untrackedRatchetInputs = (untracked: readonly string[]): string[] => untracked.filter((p) => p.startsWith('ideas/') || p.startsWith('tests/e2e/'));

/** Keep-and-warn (not revert) only when the failed step is the ratchet step and its output names an untracked ratchet input (the clean parent lacks that file); returns those files, or [] when the verdict stands (an unrelated red still reverts). */
export const ratchetUntrackedKeep = (failedCmd: readonly string[], untracked: readonly string[], output: string): string[] =>
  isRatchetStep(failedCmd) ? untrackedRatchetInputs(untracked).filter((p) => output.includes(p)) : [];

/** Coordinator load cap (coordinator-loop rule 3): the cheap check waits until load1 is under this. */
export const CHEAP_CHECK_LOAD_CAP = 28;
export const CHEAP_CHECK_MAX_WAIT_MS = 10 * 60 * 1000;
export const CHEAP_CHECK_POLL_MS = 15000;

export interface LoadWaitDeps {
  readLoad: () => number;
  sleep: (ms: number) => Promise<void>;
  log: (line: string) => void;
}

/** Waits (bounded, logged) until load1 < cap; true when it dropped below, false when the bound expired (the check then runs anyway). */
export async function waitForLoad(deps: LoadWaitDeps, cap = CHEAP_CHECK_LOAD_CAP, maxMs = CHEAP_CHECK_MAX_WAIT_MS, pollMs = CHEAP_CHECK_POLL_MS): Promise<boolean> {
  let waited = 0;
  for (;;) {
    const load = deps.readLoad();
    if (load < cap) return true;
    if (waited >= maxMs) {
      deps.log(`merge:queue: load1 ${load.toFixed(1)} still >= ${String(cap)} after ${String(Math.round(waited / 1000))}s; running the check anyway`);
      return false;
    }
    deps.log(`merge:queue: load1 ${load.toFixed(1)} >= ${String(cap)}; waiting ${String(Math.round(pollMs / 1000))}s before the cheap check`);
    await deps.sleep(pollMs);
    waited += pollMs;
  }
}

/** Exit code when the cheap check failed on the merge but passes on the pre-merge parent: the merge was undone (`git reset --hard`). */
export { EXIT_NEW_RED };

export interface RedVerdict {
  action: 'revert' | 'keep';
  /** Steps that fail after the merge but pass on the parent (introduced by the merge). */
  newRed: string[];
  /** Steps that fail on the parent too (known / pre-existing). */
  preexisting: string[];
}

/** `parentPassed[step]` is true when the failing step passes on the pre-merge parent. Any new red reverts; all-pre-existing keeps the merge. */
export function redVerdict(failed: readonly string[], parentPassed: Readonly<Record<string, boolean>>): RedVerdict {
  const newRed = failed.filter((s) => parentPassed[s] === true);
  return { action: newRed.length ? 'revert' : 'keep', newRed, preexisting: failed.filter((s) => parentPassed[s] !== true) };
}

/** Undo is safe only when HEAD is still the merge commit we made and its first parent is the sha recorded before the merge. */
export function canRevert(i: { pre: string; head: string; merge: string; firstParent: string }): boolean {
  return i.pre !== i.merge && i.head === i.merge && i.firstParent === i.pre;
}

/** Why a reset was refused (HEAD is no longer our merge on the recorded parent); undefined when the reset is safe. */
export function resetRefusal(i: { pre: string; head: string; merge: string; firstParent: string }): string | undefined {
  if (canRevert(i)) return undefined;
  return `HEAD is ${i.head.slice(0, 12)}, not our merge ${i.merge.slice(0, 12)} on ${i.pre.slice(0, 12)} (another merge or commit landed); not resetting`;
}

/** Refusal text for tracked changes in the main checkout (`git status --porcelain --untracked-files=no` output); undefined when clean. */
export function dirtyMainMessage(porcelain: string): string | undefined {
  const lines = porcelain.split('\n').filter(Boolean);
  if (!lines.length) return undefined;
  return `merge:queue: refusing to merge: the main checkout has uncommitted tracked changes (${lines.slice(0, 5).join('; ')}${lines.length > 5 ? '; ...' : ''}); commit or discard them and requeue. Nothing was touched.`;
}

export const tail = (text: string, n = 40): string => text.split('\n').slice(-n).join('\n');

export const isIdeasOnly = (files: readonly string[]): boolean => files.length > 0 && files.every((f) => f.startsWith('ideas/'));

const FOLDER_STATUS: Record<string, string[]> = { brainstorm: ['idea', 'planned'], 'in-progress': ['in-progress'], done: ['done'], epics: ['epic'] };
const splitFm = (t: string): { fm: string[]; body: string[] } => {
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(t);
  return m ? { fm: (m[1] as string).split('\n'), body: (m[2] as string).split('\n') } : { fm: [], body: t.split('\n') };
};

/** Line with markdown link targets blanked, so a repointed link compares equal. */
const looseKey = (l: string): string => l.trim().replace(/\]\([^)]*\)/g, '](#)');
/** Text before the first markdown link (only when long enough to identify the line); undefined for a line without one. */
const linkPrefix = (l: string): string | undefined => {
  const i = l.indexOf('[');
  const p = i > 0 && /\]\([^)]*\)/.test(l) ? l.slice(0, i).trim() : '';
  return p.length >= 20 ? p : undefined;
};

/**
 * Union of two sides of a conflicted ideas/ file: our front matter (plus keys only theirs has), `status:` forced to match the
 * destination folder, our body followed by every non-blank line of theirs that ours lacks. `path` is e.g. `ideas/done/x.md`.
 */
export function mergeIdeaSides(path: string, ours: string, theirs: string): string {
  const o = splitFm(ours);
  const t = splitFm(theirs);
  const allowed = FOLDER_STATUS[path.split('/')[1] ?? ''];
  const key = (l: string): string => l.split(':')[0] as string;
  const fm = [...o.fm];
  for (const l of t.fm) if (!fm.some((x) => key(x) === key(l))) fm.push(l);
  if (allowed && fm.length) {
    const i = fm.findIndex((l) => l.startsWith('status:'));
    const cur = /^status: (\S+)$/.exec(fm[i] ?? '')?.[1] ?? '';
    const want = allowed.includes(cur) ? cur : (allowed[0] as string);
    if (i >= 0) fm[i] = `status: ${want}`;
    else fm.unshift(`status: ${want}`);
  }
  const have = new Set(o.body.map((l) => l.trim()));
  const haveLoose = new Set(o.body.map((l) => looseKey(l)));
  const havePrefix = new Set(o.body.map((l) => linkPrefix(l)).filter((p): p is string => p !== undefined));
  const extra = t.body.filter((l) => {
    const s = l.trim();
    if (!s || have.has(s) || haveLoose.has(looseKey(l))) return false;
    const p = linkPrefix(l);
    return p === undefined || !havePrefix.has(p);
  });
  const body = [...o.body];
  while (body.length && body[body.length - 1] === '') body.pop();
  const text = [...body, ...extra].join('\n') + '\n';
  return fm.length ? `---\n${fm.join('\n')}\n---\n${text}` : text;
}

/** `git grep -E` pattern for conflict markers, including the diff3 `|||||||` base separator. */
export const CONFLICT_MARKER_GREP = '^(<{7,}|>{7,}|\\|{7,}) ';

/** True when text has a conflict-marker line (`<<<<<<< `, `>>>>>>> ` or the diff3 `||||||| ` separator). */
export const hasConflictMarkers = (text: string): boolean => /^(<{7,}|>{7,}|\|{7,})( |$)/m.test(text);

export const SLOW_CHECK_MS = 5 * 60 * 1000;

const fmtSecs = (s: number): string => (s >= 60 ? `${String(Math.floor(s / 60))}m${String(s % 60).padStart(2, '0')}s` : `${String(s)}s`);

/** Log line for a check that ran longer than the threshold (default 5 min); undefined when it was fast enough. */
export function slowCheckLine(slug: string, step: string, ms: number, thresholdMs = SLOW_CHECK_MS): string | undefined {
  if (ms <= thresholdMs) return undefined;
  return `merge:queue: SLOW check ${slug} step "${step}" took ${String(Math.round(ms / 1000))}s (over ${String(Math.round(thresholdMs / 1000))}s) while holding the merge lock`;
}

/** For coord:show: "pid 123 (merge:queue x) held 3m05s", or undefined when no lock is held. */
export function lockHolderSummary(holder: { pid: number; cmd: string; startedAt: number } | undefined, now: number): string | undefined {
  if (!holder) return undefined;
  return `pid ${String(holder.pid)} (${holder.cmd}) held ${fmtSecs(Math.max(0, Math.round((now - holder.startedAt) / 1000)))}`;
}

export interface QueueItem {
  branch: string;
  /** Epoch ms the branch became ready (e.g. its tip commit time). */
  readyAt: number;
  /** Sweep merges (bulk housekeeping such as ideas-only moves) wait for an idle queue. */
  sweep?: boolean;
}

/** Newest-ready first; a sweep item is served only when no non-sweep item is waiting. Ties keep input order. */
export function orderQueue(items: readonly QueueItem[]): QueueItem[] {
  const byNewest = (a: QueueItem, b: QueueItem): number => b.readyAt - a.readyAt;
  const real = items.filter((i) => !i.sweep).sort(byNewest);
  return real.length ? real : items.filter((i) => i.sweep).sort(byNewest);
}

/** Most first-parent commits main may be ahead of a branch's fork point before merge:queue refuses it (override: --allow-stale). */
export const MAX_FORK_BEHIND = 20;
export { EXIT_STALE_FORK };

/** First-parent commits on `into` (default HEAD) that the branch does not contain; merges count once, not their side commits. */
export function forkBehind(branch: string, cwd: string, into = 'HEAD'): number {
  return Number(execFileSync('git', ['rev-list', '--first-parent', '--count', `${branch}..${into}`], { cwd, encoding: 'utf8' }).trim());
}

/** ANSI colour escapes; ESC built from its char code so no-control-regex stays quiet. */
const ANSI_SGR = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');

/** True when the branch tip is already an ancestor of `into` (default HEAD): nothing to merge. */
export function alreadyMerged(branch: string, cwd: string, into = 'HEAD'): boolean {
  return spawnSync('git', ['merge-base', '--is-ancestor', branch, into], { cwd }).status === 0;
}

/** Refusal text when the branch is stale (more than `max` behind), else undefined. */
export function staleForkMessage(branch: string, behind: number, max = MAX_FORK_BEHIND): string | undefined {
  if (behind <= max) return undefined;
  return `${branch} forked ${String(behind)} first-parent commits behind main (limit ${String(max)}); merging could silently revert newer main work. To rebase: git checkout -B ${branch} main and redo, or git rebase main in its worktree; or pass --allow-stale.`;
}

export interface ForkFreshDeps {
  behind: () => number;
  /** Rebases the branch onto main in its own worktree; true on success (a failed rebase must be aborted by the callee). */
  rebase: () => boolean;
}
export type ForkFresh = { ok: true; rebased: boolean } | { ok: false; message: string };

/** Stale-fork gate with one auto-rebase: a stale branch is rebased once and rechecked; refuses only if the rebase fails or it is still stale. */
export function ensureForkFresh(branch: string, deps: ForkFreshDeps, max = MAX_FORK_BEHIND): ForkFresh {
  const first = staleForkMessage(branch, deps.behind(), max);
  if (!first) return { ok: true, rebased: false };
  if (!deps.rebase()) return { ok: false, message: `${first} (auto-rebase failed: conflicts or no worktree; rebase by hand)` };
  const again = staleForkMessage(branch, deps.behind(), max);
  return again ? { ok: false, message: again } : { ok: true, rebased: true };
}

const relTo = (root: string, p: string): string => (p.startsWith(`${root}/`) ? p.slice(root.length + 1) : p);

/** `file: message` signatures (no line numbers) of the eslint (stylish) and tsc errors in a check's output; `root` is stripped from paths. */
export function failureSignatures(output: string, root: string): string[] {
  const sigs = new Set<string>();
  let file = '';
  for (const raw of output.split('\n')) {
    const line = raw.replace(ANSI_SGR, '');
    const tsc = /^(.+?)\(\d+,\d+\): error (TS\d+: .*)$/.exec(line);
    if (tsc) sigs.add(`${relTo(root, tsc[1] as string)}: ${tsc[2] as string}`);
    else if (/^\S.*\.(?:ts|tsx|js|mjs|cjs)$/.test(line)) file = relTo(root, line.trim());
    else {
      const es = /^\s+\d+:\d+\s+error\s+(.*?)\s{2,}(\S+)\s*$/.exec(line);
      if (es && file) sigs.add(`${file}: ${es[1] as string} (${es[2] as string})`);
    }
  }
  return [...sigs];
}

/**
 * A failure is pre-existing only when every failing signature also fails on the parent and none sits in a file the merge changed.
 * With no parsable signatures (other tools) the step-level answer decides: pre-existing when the step also failed on the parent.
 */
export function preexistingVerdict(i: { merged: readonly string[]; parent: readonly string[]; changed: readonly string[]; parentStepFailed: boolean }): { preexisting: boolean; newSignatures: string[] } {
  if (!i.merged.length) return { preexisting: i.parentStepFailed, newSignatures: [] };
  const onParent = new Set(i.parent);
  const newSignatures = i.merged.filter((s) => !onParent.has(s) || i.changed.includes(s.split(': ')[0] as string));
  return { preexisting: i.parentStepFailed && newSignatures.length === 0, newSignatures };
}

export { EXIT_DELETED_TESTS, EXIT_DONE_TWIN, EXIT_IDEA_NOT_MOVED };

const OPEN_IDEA_RE = /^ideas\/(?:brainstorm|in-progress)\/([^/]+)\.md$/;

/**
 * Refusal text when `added` files include an open idea (ideas/brainstorm|in-progress/<slug>.md) whose slug is already in
 * ideas/done (`doneExists(slug)`: on main or added by the same branch); else undefined.
 */
export function doneTwinMessage(branch: string, added: readonly string[], doneExists: (slug: string) => boolean): string | undefined {
  const slugs = added.map((f) => OPEN_IDEA_RE.exec(f)?.[1]).filter((s): s is string => s !== undefined && doneExists(s));
  if (!slugs.length) return undefined;
  return `${branch} adds idea file(s) whose slug is already in ideas/done: ${[...new Set(slugs)].sort().join(', ')}; refusing. Delete the brainstorm/in-progress stub (or pick a new slug) and requeue.`;
}
/**
 * Refusal text when the merge subject's WP id (the last `(<slug>)`) names a slug whose idea file is still in ideas/brainstorm on the
 * branch tip (`brainstormOnTip(slug)`), i.e. the work is merged but the idea was never moved to done; else undefined.
 */
export function ideaNotMovedMessage(subject: string, brainstormOnTip: (slug: string) => boolean): string | undefined {
  const slug = /\(([a-z0-9][a-z0-9-]*)\)\s*$/.exec(subject.trim())?.[1];
  if (!slug || !brainstormOnTip(slug)) return undefined;
  return `merge:queue: subject names WP ${slug} but ideas/brainstorm/${slug}.md is still on the branch; refusing. Fix: pnpm idea:move ${slug} done (commit it on the branch) and requeue.`;
}
const DELETE_OK = /split|delete|remove|drop|move/i;

/** Refusal text when the branch deletes test files and its tip subject does not say split, delete, remove, drop or move; else undefined. */
export function deletedTestsMessage(branch: string, deleted: readonly string[], tipSubject: string): string | undefined {
  const tests = deleted.filter(isTestFile);
  if (!tests.length || DELETE_OK.test(tipSubject)) return undefined;
  return `${branch} deletes test file(s) (${tests.slice(0, 5).join(', ')}) but its tip subject "${tipSubject}" does not say split, delete, remove, drop or move; refusing. Reword the tip commit if the deletion is intended.`;
}

/** Subject markers of a PC-gate red fix: `redmain-fix`, `red-fix`, `fix red`, `pc-gate red`. */
const RED_FIX_RE = /\b(red-?main[- ]?fix|red[- ]fix|fix(?:es|ed)? (?:the )?(?:pc[- ]gate )?reds?|pc[- ]gate red)\b/i;

export type PcRunDecision = { submit: boolean; reason: string };

/** Pure: should a merge auto-submit the PC unit run for the merged sha? Only red-fix merges, never under a freeze. */
export function pcRunAfterMerge(i: { subject: string; branch: string; frozen: boolean }): PcRunDecision {
  if (!RED_FIX_RE.test(i.subject) && !RED_FIX_RE.test(i.branch.replace(/-/g, ' ').replace(/\bred fix\b/i, 'red-fix'))) return { submit: false, reason: 'not a red-fix merge' };
  if (i.frozen) return { submit: false, reason: 'PC gate freeze' };
  return { submit: true, reason: 'red-fix merge: verify on the PC' };
}

/** Fire-and-forget `pc-gate.ts submit` (non-force: it already skips a sha that was tested and never doubles a pending job). Never throws. */
export function triggerPcRun(cwd: string, spawnFn: typeof spawn = spawn): string {
  try {
    const c = spawnFn('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/pc-gate.ts', 'submit'], { cwd, detached: true, stdio: 'ignore' });
    c.on('error', () => undefined);
    c.unref();
    return 'submitted';
  } catch (e) {
    return `failed (${e instanceof Error ? e.message : String(e)})`;
  }
}

export interface CleanupInput {
  keepWorktree: boolean;
  /** Worktree path of the merged branch, undefined when it has none. */
  path: string | undefined;
  /** The checkout the queue runs in (never removed). */
  cwd: string;
  /** `git status --porcelain` lines of the worktree. */
  statusLines: readonly string[];
  /** A gate/vitest process has its cwd inside the worktree: keep it. */
  busy?: boolean;
}

/** True when `lsof -d cwd -Fn` output (lines `n<path>`) has a process cwd at or below `path`. Pure. */
export function busyFromLsof(out: string, path: string): boolean {
  const root = path.replace(/\/+$/, '');
  return out.split('\n').some((l) => l.startsWith('n') && (l.slice(1) === root || l.startsWith(`n${root}/`)));
}
export type CleanupPlan = { action: 'keep'; reason: string } | { action: 'remove'; archiveUntracked: boolean; reason: string };

/** Safe removal after a green merge (worktree-cleanup plan rules 3-5): tracked edits keep the worktree, untracked files are archived first. Pure. */
export function cleanupPlan(i: CleanupInput): CleanupPlan {
  if (i.keepWorktree) return { action: 'keep', reason: '--keep-worktree' };
  if (!i.path) return { action: 'keep', reason: 'branch has no worktree' };
  if (i.path === i.cwd) return { action: 'keep', reason: 'it is the current checkout' };
  if (i.busy) return { action: 'keep', reason: 'gate running' };
  const tracked = i.statusLines.filter((l) => l.trim() !== '' && !l.startsWith('??'));
  if (tracked.length > 0) return { action: 'keep', reason: `${String(tracked.length)} tracked edit(s) in the worktree` };
  const untracked = i.statusLines.some((l) => l.startsWith('??'));
  return { action: 'remove', archiveUntracked: untracked, reason: untracked ? 'merged; untracked files archived' : 'merged and clean' };
}

export interface RebaseIdeasDeps {
  /** Conflicted paths of the rebase step in progress. */
  unmerged: () => string[];
  /** Index stage text (2 = main side, 3 = branch commit) of a conflicted path; undefined when that side deleted it. */
  stage: (n: 2 | 3, file: string) => string | undefined;
  /** Writes the resolved file and stages it. */
  write: (file: string, text: string) => void;
  /** `git rebase --continue`; true when the rebase is finished, false when it stopped again (more conflicts). */
  next: () => boolean;
  /** Where the side that deleted `file` (2 = main, 3 = branch) now has the same idea (same basename elsewhere under ideas/); undefined for a true delete. */
  moved?: (side: 2 | 3, file: string) => { path: string; text: string } | undefined;
  /** Removes the old path from the index and worktree. */
  remove?: (file: string) => void;
}

/**
 * Drives a stopped rebase to its end while every conflict is ideas/-only and both sides have the file (bodies unioned, the
 * branch's front matter kept). Returns false on the first other conflict (the caller aborts the rebase).
 */
export function resolveIdeasRebase(deps: RebaseIdeasDeps, maxSteps = 50): boolean {
  for (let i = 0; i < maxSteps; i++) {
    const files = deps.unmerged();
    if (!isIdeasOnly(files)) return false;
    const sides = files.map((f) => ({ f, main: deps.stage(2, f), branch: deps.stage(3, f) }));
    // One-sided delete/move: follow the move and apply the other side's edit at the new path.
    const unions: { f: string; old?: string; text: string }[] = [];
    for (const s of sides) {
      if (s.main !== undefined && s.branch !== undefined) {
        unions.push({ f: s.f, text: mergeIdeaSides(s.f, s.branch, s.main) });
        continue;
      }
      if (s.main === undefined && s.branch === undefined) return false;
      const deletedBy = s.main === undefined ? 2 : 3;
      const mv = deps.moved?.(deletedBy, s.f);
      if (!mv || !isIdeasOnly([mv.path])) return false;
      const edited = (deletedBy === 2 ? s.branch : s.main) as string;
      unions.push({ f: mv.path, old: s.f, text: deletedBy === 2 ? mergeIdeaSides(mv.path, edited, mv.text) : mergeIdeaSides(mv.path, mv.text, edited) });
    }
    if (unions.some((u) => hasConflictMarkers(u.text))) return false;
    for (const u of unions) {
      if (u.old !== undefined) deps.remove?.(u.old);
      deps.write(u.f, u.text);
    }
    if (deps.next()) return true;
  }
  return false;
}

export const OWED_LEDGER = 'tools/ci/owed-reruns.json';

/**
 * Resolves a conflict limited to the owed-reruns ledger by a three-way merge per spec (base = stage 1, main = stage 2, branch = stage 3):
 * a spec only the branch changed (added, edited, marked done, deleted) takes the branch's version, a spec only main changed keeps main's,
 * order is main's then the branch's new specs. Returns undefined when a side is unparseable or both sides changed the same spec differently.
 */
export function resolveLedgerConflict(base: string, main: string, branch: string): string | undefined {
  try {
    const load = (t: string): OwedRerun[] => parseOwed(JSON.parse(t) as unknown);
    const index = (l: OwedRerun[]): Map<string, OwedRerun> => new Map(l.map((e) => [e.spec, e]));
    const [b, m, r] = [load(base), load(main), load(branch)];
    const [bi, mi, ri] = [index(b), index(m), index(r)];
    const same = (x: OwedRerun | undefined, y: OwedRerun | undefined): boolean => JSON.stringify(x) === JSON.stringify(y);
    const out: OwedRerun[] = [];
    for (const spec of [...mi.keys(), ...[...ri.keys()].filter((k) => !mi.has(k))]) {
      const [eb, em, er] = [bi.get(spec), mi.get(spec), ri.get(spec)];
      let pick: OwedRerun | undefined;
      if (same(em, er) || same(er, eb)) pick = em;
      else if (same(em, eb)) pick = er;
      else return undefined;
      if (pick) out.push(pick);
    }
    return JSON.stringify({ entries: parseOwed({ entries: out }) }, null, 2) + '\n';
  } catch {
    return undefined;
  }
}
