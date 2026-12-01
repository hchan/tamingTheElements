/**
 * Pure classification of linked git worktrees for tools/dev/worktree-prune.ts (no I/O here).
 * Binding rules: .scratch/worktree-cleanup-plan.md section 3 and worktree-cleanup-plan-1.md (slice A).
 */

export const MB = 1024 * 1024;
export const LARGE_UNTRACKED_BYTES = 5 * MB;
export const DEFAULT_MIN_AGE_MIN = 120;
export const UNMERGED_MIN_AGE_H = 24;
export const LOCK_FRESH_MIN = 30;

/** Paths never touched (plan rule 1). Matched against the worktree path. */
export const PROTECTED_RE = /(nightly-wt|hero-sd\/hf|audio\/weights|audio\/\.venv|sdvenv)/;

export interface PruneFacts {
  path: string;
  branch: string | null;
  detached: boolean;
  locked: boolean;
  lockPidAlive: boolean;
  merged: boolean;
  ahead: number;
  /** Merged with no own commits in its HEAD reflog (never landed anything). */
  zeroCommit: boolean;
  /** Subject of the tip commit also appears on main (squash/cherry-pick landed). */
  subjectOnMain: boolean;
  trackedEdits: number;
  untracked: number;
  largeUntracked: number;
  busy: boolean;
  /** Epoch ms of the newest HEAD reflog ENTRY (not the file mtime); null = unknown. */
  reflogMs: number | null;
  /** Epoch ms of the FIRST HEAD reflog entry (worktree creation); null = unknown. */
  createdMs?: number | null;
  /** Path used for the protected-name match: relative to the main checkout, so an ancestor dir named like a protected one (a nested nightly-wt) does not protect every worktree. Defaults to `path`. */
  protectPath?: string;
  /** A file outside node_modules/.git changed within the min-age window. */
  recentFile: boolean;
  /** A file changed within LOCK_FRESH_MIN minutes. */
  lockFreshFile: boolean;
  queued: boolean;
  claimed: boolean;
  underClaudetmp: boolean;
}

export type PruneClass =
  | 'P' | 'A' | 'L' | 'Q' | 'KL'
  | 'M1' | 'M2' | 'M2b' | 'M3' | 'M3b' | 'U0' | 'U1' | 'U2' | 'U3';

export interface Verdict {
  cls: PruneClass;
  action: 'remove' | 'keep';
  /** Keep reason, or for removals the extra step needed ('salvage', 'unlock'). */
  reason: string;
  needsSalvage: boolean;
  needsUnlock: boolean;
}

const v = (cls: PruneClass, action: 'remove' | 'keep', reason: string, o: Partial<Verdict> = {}): Verdict => ({
  cls, action, reason, needsSalvage: false, needsUnlock: false, ...o,
});

/** Classify one worktree. `salvageTracked`: tracked edits may be written to a salvage ref and removed. */
export function classify(f: PruneFacts, nowMs: number, minAgeMin: number, salvageTracked: boolean): Verdict {
  if (f.underClaudetmp) return v('P', 'keep', 'claudetmp');
  if (f.detached || f.branch === null) return v('P', 'keep', 'detached');
  if (f.branch === 'main' || PROTECTED_RE.test(f.protectPath ?? f.path)) return v('P', 'keep', 'protected');
  if (f.busy) return v('A', 'keep', 'busy');
  const ageMs = f.reflogMs === null ? Infinity : nowMs - f.reflogMs;
  if (ageMs < minAgeMin * 60_000) return v('A', 'keep', 'recent-reflog');
  if (f.createdMs != null && nowMs - f.createdMs < minAgeMin * 60_000) return v('A', 'keep', 'young');
  if (f.recentFile) return v('A', 'keep', 'recent-file');
  if (f.locked && f.lockPidAlive && f.lockFreshFile) return v('L', 'keep', 'locked-live');
  if (f.queued) return v('Q', 'keep', 'merge-queue');
  if (f.claimed) return v('Q', 'keep', 'claim');
  if (!f.merged && ageMs < UNMERGED_MIN_AGE_H * 3_600_000) return v('A', 'keep', 'unmerged-young');

  const dirty = f.trackedEdits > 0 || f.untracked > 0;
  const tracked = f.trackedEdits > 0;
  let cls: PruneClass;
  if (f.merged) cls = !dirty ? 'M1' : tracked ? (f.zeroCommit ? 'M3b' : 'M3') : (f.zeroCommit ? 'M2b' : 'M2');
  else cls = !dirty ? (f.subjectOnMain ? 'U0' : 'U1') : tracked ? 'U3' : 'U2';

  if (f.largeUntracked > 0) return v('KL', 'keep', 'large-untracked');
  if (tracked && !salvageTracked) return v(cls, 'keep', 'tracked-edits');
  return v(cls, 'remove', tracked ? 'salvage' : dirty ? 'salvage' : '', {
    needsSalvage: dirty,
    needsUnlock: f.locked,
  });
}

/** Extract the newest reflog entry time (ms) from the text of `<gitdir>/logs/HEAD`; null when empty. */
export function lastReflogEntryMs(text: string): number | null {
  const lines = text.split('\n').filter((l) => l.trim() !== '');
  const last = lines[lines.length - 1];
  if (last === undefined) return null;
  const head = last.split('\t')[0] ?? '';
  const toks = head.trim().split(/\s+/);
  const epoch = Number(toks[toks.length - 2]);
  return Number.isFinite(epoch) && epoch > 0 ? epoch * 1000 : null;
}

/** Epoch ms of the oldest reflog entry (when the worktree was created); null when empty. */
export function firstReflogEntryMs(text: string): number | null {
  const first = text.split('\n').find((l) => l.trim() !== '');
  return first === undefined ? null : lastReflogEntryMs(first);
}

/** Orphan dir entries that are regenerable (no work): the .git pointer, installs and build output. */
export const ORPHAN_REGENERABLE = new Set(['.git', 'node_modules', 'dist', '.vite', '.DS_Store']);

/** True when every entry of an unregistered worktree dir is regenerable (nothing tracked or hand-made is left). */
export function orphanRemovable(entries: readonly string[]): boolean {
  return entries.every((e) => ORPHAN_REGENERABLE.has(e));
}

/** True when the reflog holds no `commit` entry (the branch never recorded own work). */
export function reflogHasNoCommits(text: string): boolean {
  return !text.split('\n').some((l) => /\tcommit[ (:]/.test(l));
}

/** Parse `git status --porcelain` lines into tracked-edit and untracked path lists. */
export function splitStatus(porcelain: string): { tracked: string[]; untracked: string[] } {
  const tracked: string[] = [];
  const untracked: string[] = [];
  for (const l of porcelain.split('\n')) {
    if (l.length < 4) continue;
    const p = l.slice(3).replace(/^"|"$/g, '');
    if (l.startsWith('??')) untracked.push(p);
    else tracked.push(p);
  }
  return { tracked, untracked };
}

/** Branch names of unchecked rows in the coordinator's queue.md. */
export function queuedBranches(queueText: string): Set<string> {
  const out = new Set<string>();
  for (const l of queueText.split('\n')) {
    const m = /^- \[ \] ([^\s|]+)/.exec(l);
    if (m?.[1] !== undefined) out.add(m[1]);
  }
  return out;
}

/** Idea files (ideas/**\/*.md) from `paths` that are not already on main. */
export function harvestIdeas(paths: readonly string[], onMain: (p: string) => boolean): string[] {
  return paths.filter((p) => /^ideas\/.+\.md$/.test(p) && !onMain(p));
}

export type ClassTotals = Record<string, { n: number; gib: number; removable: number }>;

export function totalsByClass(rows: readonly { verdict: Verdict; gib: number }[]): ClassTotals {
  const t: ClassTotals = {};
  for (const r of rows) {
    const e = (t[r.verdict.cls] ??= { n: 0, gib: 0, removable: 0 });
    e.n++;
    e.gib += r.gib;
    if (r.verdict.action === 'remove') e.removable++;
  }
  return t;
}
