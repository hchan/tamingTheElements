/**
 * Held-under-freeze list for `merge:queue` (pure decisions, IO injected; tests/repo/merge-queue-held.test.ts).
 * A non-fix merge refused under a PC gate freeze (rc 13) is recorded in `<git-common-dir>/tte-gate/merge-held.json`
 * (de-duplicated by branch); `merge:queue --retry-held` merges the held branches in order once the freeze lifts.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export interface HeldEntry {
  branch: string;
  subject: string;
  /** Extra merge:queue flags to replay, e.g. `--allow-stale`, `--keep-worktree` (never `--fix`: fix merges are not held). */
  flags: string[];
  /** ISO time the branch was first held. */
  time: string;
}

export const HELD_FILE = 'merge-held.json';

export function heldPath(gitCommonDir: string): string {
  return join(gitCommonDir, 'tte-gate', HELD_FILE);
}

/** Tolerant parse: anything unreadable or malformed yields an empty list. */
export function parseHeld(text: string): HeldEntry[] {
  try {
    const v = JSON.parse(text) as unknown;
    if (!Array.isArray(v)) return [];
    return v.filter((e): e is HeldEntry => {
      const o = e as Partial<HeldEntry> | null;
      return !!o && typeof o.branch === 'string' && typeof o.subject === 'string' && Array.isArray(o.flags) && typeof o.time === 'string';
    });
  } catch {
    return [];
  }
}

export function readHeld(gitCommonDir: string): HeldEntry[] {
  const p = heldPath(gitCommonDir);
  return existsSync(p) ? parseHeld(readFileSync(p, 'utf8')) : [];
}

/** Atomic write: temp file in the same directory, then rename. */
export function writeHeld(gitCommonDir: string, entries: readonly HeldEntry[]): void {
  const p = heldPath(gitCommonDir);
  mkdirSync(join(gitCommonDir, 'tte-gate'), { recursive: true });
  const tmp = `${p}.${String(process.pid)}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(entries, null, 2)}\n`);
  renameSync(tmp, p);
}

/** Adds the entry unless its branch is already held (the first entry wins, so the original time and order stay). */
export function addHeld(entries: readonly HeldEntry[], e: HeldEntry): { entries: HeldEntry[]; added: boolean } {
  if (entries.some((x) => x.branch === e.branch)) return { entries: [...entries], added: false };
  return { entries: [...entries, e], added: true };
}

export function heldLine(branch: string): string {
  return `held: freeze (${branch}), will retry when the freeze lifts`;
}

export interface RetryIo {
  frozen: () => boolean;
  branchExists: (branch: string) => boolean;
  merged: (branch: string) => boolean;
  /** Runs the merge for one held entry; returns its rc. */
  run: (e: HeldEntry) => number;
}

export interface RetryResult {
  /** Entries to keep in the file (failed or conflicting ones, or all of them while frozen). */
  keep: HeldEntry[];
  merged: string[];
  dropped: string[];
  failed: string[];
  frozen: boolean;
  summary: string;
}

/** Retries every held branch in order. Frozen: does nothing. Merged or deleted branches are dropped; a non-zero rc keeps the entry. */
export function retryHeld(entries: readonly HeldEntry[], io: RetryIo): RetryResult {
  const res: RetryResult = { keep: [], merged: [], dropped: [], failed: [], frozen: false, summary: '' };
  if (entries.length === 0) {
    res.summary = 'retry-held: nothing held';
    return res;
  }
  if (io.frozen()) {
    res.frozen = true;
    res.keep = [...entries];
    res.summary = `retry-held: PC gate still frozen, nothing done; ${String(entries.length)} branch(es) stay held`;
    return res;
  }
  for (const e of entries) {
    if (!io.branchExists(e.branch) || io.merged(e.branch)) {
      res.dropped.push(e.branch);
      continue;
    }
    if (io.run(e) === 0) res.merged.push(e.branch);
    else {
      res.failed.push(e.branch);
      res.keep.push(e);
    }
  }
  res.summary = `retry-held: merged ${String(res.merged.length)}, dropped ${String(res.dropped.length)}, kept ${String(res.keep.length)}${res.failed.length ? ` (failed: ${res.failed.join(', ')})` : ''}`;
  return res;
}
