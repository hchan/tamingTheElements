/**
 * `ready.md` notes of the form `note: rc N <why>; ... requeue branch <b> ("subject")` (written by mq-runner-pure) go stale once
 * <b> is merged. Pure decision for `pnpm coord:show`: mark such a note `(already merged)` when `isAncestor(<b>)` is true.
 * An unknown branch (check false or throwing) keeps the note unchanged.
 *
 * {@link pruneReadyFile} (run by `pnpm coord:show`) removes a `- resolve-<branch>` row and its note when the branch is gone or main
 * lacks none of its commits (ancestor of main, or `git cherry` shows no `+`). A git failure keeps the row. Branches are never touched.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { briefSlug, rewriteQueue, type QueueIo } from './mq-runner-pure';

const REQUEUE = /requeue branch (\S+)/;
export const MERGED_MARK = ' (already merged)';

/** Key of a merge-queue rejection note: branch + rc + subject; undefined for any other line. */
const NOTE_KEY = /^\s*note:\s*rc (\d+)\b.*requeue branch (\S+)(?: \("(.*)"\))?/;
export function rejectionKey(line: string): string | undefined {
  const m = NOTE_KEY.exec(line);
  return m ? `${m[2] ?? ''}|rc${m[1] ?? ''}|${m[3] ?? ''}` : undefined;
}

/** Drops rejection notes whose key is in `seen`; returns the new text and the keys shown for the first time (the caller persists them). */
export function dropSeenNotes(text: string, seen: ReadonlySet<string>): { text: string; fresh: string[]; hidden: number } {
  const fresh: string[] = [];
  let hidden = 0;
  const kept = text.split('\n').filter((line) => {
    const k = rejectionKey(line);
    if (k === undefined) return true;
    if (seen.has(k)) { hidden++; return false; }
    if (!fresh.includes(k)) fresh.push(k);
    return true;
  });
  return { text: kept.join('\n'), fresh, hidden };
}

export function markMergedNotes(text: string, isAncestor: (branch: string) => boolean): string {
  return text.split('\n').map((line) => {
    if (!/^\s*note:/.test(line) || line.endsWith(MERGED_MARK)) return line;
    const b = REQUEUE.exec(line)?.[1];
    if (!b) return line;
    try { return isAncestor(b) ? line + MERGED_MARK : line; } catch { return line; }
  }).join('\n');
}

/** `git cherry` is slow (all 500 rows took over 5 minutes), so a run checks at most this many branches, least recently checked first. */
export const CHERRY_CAP = 10;
/** No further `git cherry` starts once a run has spent this long on them. */
export const CHERRY_BUDGET_MS = 15_000;

/** Every answer is `undefined` when git failed or timed out. */
export interface PruneGit {
  /** All local branch names. */
  branches: () => readonly string[] | undefined;
  /** Local branches that are ancestors of main (one cheap call, no `git cherry` needed). */
  merged: () => readonly string[] | undefined;
  /** `git cherry main <branch>` output. */
  cherry: (branch: string) => string | undefined;
}

export function realPruneGit(cwd: string): PruneGit {
  const run = (timeout: number, ...args: string[]): string | undefined => {
    try { return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout, maxBuffer: 1 << 26 }); } catch { return undefined; }
  };
  const heads = (...filter: string[]): string[] | undefined =>
    run(30_000, 'for-each-ref', '--format=%(refname)', ...filter, 'refs/heads')?.split('\n').filter(Boolean).map((r) => r.replace('refs/heads/', ''));
  return {
    branches: () => heads(),
    merged: () => heads('--merged=refs/heads/main'),
    cherry: (b) => run(10_000, 'cherry', 'refs/heads/main', `refs/heads/${b}`),
  };
}

/** The branch of the resolve row at `lines[i]`, read from the note under it; undefined unless row and note name the same branch. */
function resolveRowBranch(lines: readonly string[], i: number): string | undefined {
  const slug = /^- (resolve-\S+) \|/.exec(lines[i] ?? '')?.[1];
  if (!slug) return undefined;
  const branch = NOTE_KEY.exec(lines[i + 1] ?? '')?.[2];
  return branch && briefSlug(branch) === slug ? branch : undefined;
}

/** `text` without the resolve rows (and their notes) of the branches in `drop`; every other line is kept as it is. */
export function dropResolveRows(text: string, drop: ReadonlySet<string>): string {
  const lines = text.split('\n');
  const gone = new Set<number>();
  lines.forEach((_, i) => {
    const b = resolveRowBranch(lines, i);
    if (b !== undefined && drop.has(b)) gone.add(i).add(i + 1);
  });
  return lines.filter((_, i) => !gone.has(i)).join('\n');
}

export interface StaleVerdict {
  drop: Set<string>;
  gone: number;
  onMain: number;
  cherried: number;
  /** branch -> when `git cherry` last ran on it and the row stayed (drives the rotation). */
  checked: Record<string, number>;
}
export interface PruneLimits { cap?: number; budgetMs?: number; now?: () => number }

export function staleResolveBranches(text: string, git: PruneGit, lastChecked: Readonly<Record<string, number>>, limits: PruneLimits = {}): StaleVerdict {
  const { cap = CHERRY_CAP, budgetMs = CHERRY_BUDGET_MS, now = Date.now } = limits;
  const out: StaleVerdict = { drop: new Set(), gone: 0, onMain: 0, cherried: 0, checked: {} };
  const lines = text.split('\n');
  const rows = [...new Set(lines.flatMap((_, i) => resolveRowBranch(lines, i) ?? []))];
  const all = new Set(rows.length ? git.branches() : []);
  if (!all.has('main')) return out; // a list without main is not a usable answer
  const merged = new Set(git.merged() ?? []);
  const open: string[] = [];
  for (const b of rows) {
    if (!all.has(b)) { out.drop.add(b); out.gone++; }
    else if (merged.has(b)) { out.drop.add(b); out.onMain++; }
    else open.push(b);
  }
  for (const b of open) {
    const at = lastChecked[b];
    if (at !== undefined) out.checked[b] = at;
  }
  const start = now();
  const next = [...open].sort((a, b) => (lastChecked[a] ?? 0) - (lastChecked[b] ?? 0)).slice(0, cap);
  for (const b of next) {
    if (now() - start >= budgetMs) break;
    const cherry = git.cherry(b);
    out.cherried++;
    if (cherry !== undefined && !/^\+ /m.test(cherry)) {
      out.drop.add(b);
      out.onMain++;
    } else out.checked[b] = now(); // a failing check also moves to the back, so it cannot starve the rest
  }
  return out;
}

/** Rotation memory, beside ready.md. */
export const CHECKED_FILE = 'ready-cherry-checked.json';

/**
 * Prunes `<dir>/ready.md`. The git checks run outside `lock`; only the rewrite (re-read, temp file, rename; retried when a plain append
 * lands meanwhile) runs under it. Returns the line to print, or '' when nothing was dropped.
 */
export function pruneReadyFile(dir: string, git: PruneGit, lock: (fn: () => boolean) => boolean, limits: PruneLimits = {}): string {
  const file = join(dir, 'ready.md');
  const state = join(dir, CHECKED_FILE);
  let text: string;
  try { text = readFileSync(file, 'utf8'); } catch { return ''; }
  let last: Record<string, number> = {};
  try { last = JSON.parse(readFileSync(state, 'utf8')) as Record<string, number>; } catch { /* first run */ }
  const v = staleResolveBranches(text, git, last, limits);
  try { writeFileSync(state, JSON.stringify(v.checked)); } catch { /* advisory */ }
  if (v.drop.size === 0) return '';
  const tmp = `${file}.prune.tmp`;
  const io: QueueIo = { read: () => readFileSync(file, 'utf8'), size: () => statSync(file).size, writeTmp: (t) => writeFileSync(tmp, t), commit: () => renameSync(tmp, file) };
  if (!lock(() => rewriteQueue(io, (cur) => dropResolveRows(cur, v.drop)))) return '';
  return `dropped ${String(v.drop.size)} stale resolve row(s): ${String(v.gone)} branch gone, ${String(v.onMain)} already on main`;
}
