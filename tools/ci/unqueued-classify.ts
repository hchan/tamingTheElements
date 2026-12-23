/**
 * Read-only triage of failed-not-retried merge-queue branches (coord:show). Pure logic; git sits behind `ClassifyDeps`.
 * Classes: in-main (tip or patch already on main, or its WP id is done on main: a `(...)` suffix of a merge subject
 * on main or an ideas/done/<WP>.md file; the WP id is the queued one or a `(<WP>)` suffix of the branch's own commit subjects),
 * superseded (a later row with the same WP id landed rc 0),
 * rebuild (rc 21/22, not superseded), conflict (rc 4), other.
 */
import { deriveWpId } from './mq-wp-id-pure';

export const FAILED_CLASSES = ['in-main', 'superseded', 'rebuild', 'conflict', 'other'] as const;
export type FailedClass = (typeof FAILED_CLASSES)[number];

export interface ClassifyDeps {
  /** True when the branch tip is an ancestor of main or `git cherry main <branch>` shows no `+` lines. */
  inMain(branch: string): boolean;
  /** Files the branch changed against main; used to derive the WP id like mq-add. */
  changedFiles(branch: string): string[];
  /** WP ids from the `(...)` suffix of `Merge <what> (<WP id>)` subjects on main (`git log main --merges --format=%s`). */
  landedWpIds?(): Set<string>;
  /** Slugs of ideas/done/*.md on main (one directory listing per run). */
  doneIdeaIds?(): Set<string>;
  /** `(<WP id>)` suffixes of the branch's own commit subjects not on main. */
  branchWpIds?(branch: string): string[];
  /** WP id from the subject the branch was queued with (mq.queue history), when known. */
  queuedWp?(branch: string): string | undefined;
}

/** `Merge <what> (<WP id>)` -> `<WP id>`. */
export function wpFromSubject(subject: string): string | undefined {
  return /^Merge .*\(([^()\s]+)\)\s*$/.exec(subject.trim())?.[1];
}

/** WP ids per branch from `branch<TAB>subject` queue rows (any number of history files concatenated). */
export function queuedWpMap(text: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const line of text.split('\n')) {
    const [b, subj] = line.split('\t');
    const wp = subj ? wpFromSubject(subj) : undefined;
    if (b && wp) out.set(b.trim(), wp);
  }
  return out;
}

export interface FailedRow { branch: string; rc: number; at: number }
export interface ClassifiedRow extends FailedRow { cls: FailedClass; wp: string }

export function wpIdOf(deps: ClassifyDeps, branch: string): string {
  const queued = deps.queuedWp?.(branch);
  if (queued) return queued;
  const r = deriveWpId(undefined, branch, deps.changedFiles(branch));
  return 'slug' in r ? r.slug : branch;
}

/** `passed`: every branch whose last `mq:` row is rc=0, with its log index. */
export function classifyFailed(failed: FailedRow[], passed: { branch: string; at: number }[], deps: ClassifyDeps): ClassifiedRow[] {
  const landed = deps.landedWpIds?.() ?? new Set<string>();
  const done = deps.doneIdeaIds?.() ?? new Set<string>();
  const isDone = (id: string): boolean => landed.has(id) || done.has(id);
  const passedWp = passed.map((p) => ({ wp: wpIdOf(deps, p.branch), at: p.at, branch: p.branch }));
  return failed.map((f) => {
    const wp = wpIdOf(deps, f.branch);
    let cls: FailedClass = 'other';
    if (deps.inMain(f.branch)) cls = 'in-main';
    else if (isDone(wp) || (deps.branchWpIds?.(f.branch) ?? []).some(isDone)) cls = 'in-main';
    else if (passedWp.some((p) => p.wp === wp && p.at > f.at && p.branch !== f.branch)) cls = 'superseded';
    else if (f.rc === 21 || f.rc === 22) cls = 'rebuild';
    else if (f.rc === 4) cls = 'conflict';
    return { ...f, cls, wp };
  });
}

export function classCounts(rows: ClassifiedRow[]): Record<FailedClass, number> {
  const out: Record<FailedClass, number> = { 'in-main': 0, superseded: 0, rebuild: 0, conflict: 0, other: 0 };
  for (const r of rows) out[r.cls] += 1;
  return out;
}

export function classCountsText(rows: ClassifiedRow[]): string {
  const c = classCounts(rows);
  return FAILED_CLASSES.map((k) => `${k} ${String(c[k])}`).join(', ');
}

/** One line per failed branch, newest first. */
export function failedListText(rows: ClassifiedRow[]): string {
  return rows.length ? rows.map((r) => `${r.cls.padEnd(10)} ${r.branch} rc=${String(r.rc)} wp=${r.wp}`).join('\n') : 'failed not retried: none';
}

/** Real-git deps over a `git(...args)` runner (cwd and timeout are the caller's). */
export function gitClassifyDeps(git: (...args: string[]) => string): ClassifyDeps {
  return {
    inMain: (b) => {
      try { git('merge-base', '--is-ancestor', b, 'main'); return true; } catch { /* not an ancestor */ }
      return !git('cherry', 'main', b).split('\n').some((l) => l.startsWith('+'));
    },
    landedWpIds: () => {
      try { return new Set(git('log', 'main', '--merges', '--format=%s').split('\n').flatMap((l) => wpFromSubject(l) ?? [])); } catch { return new Set<string>(); }
    },
    doneIdeaIds: () => {
      try { return new Set(git('ls-tree', '--name-only', 'main', 'ideas/done/').split('\n').flatMap((l) => /^ideas\/done\/(.+)\.md$/.exec(l)?.[1] ?? [])); } catch { return new Set<string>(); }
    },
    branchWpIds: (b) => {
      try { return git('log', `main..${b}`, '--format=%s').split('\n').flatMap((l) => /\(([^()\s]+)\)\s*$/.exec(l.trim())?.[1] ?? []); } catch { return []; }
    },
    changedFiles: (b) => { try { return git('diff', '--name-only', `main...${b}`).split('\n').filter(Boolean); } catch { return []; } },
  };
}
