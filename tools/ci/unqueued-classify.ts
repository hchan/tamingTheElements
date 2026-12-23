/**
 * Read-only triage of failed-not-retried merge-queue branches (coord:show). Pure logic; git sits behind `ClassifyDeps`.
 * Classes: in-main (tip or patch already on main), superseded (a later row with the same WP id landed rc 0),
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
}

export interface FailedRow { branch: string; rc: number; at: number }
export interface ClassifiedRow extends FailedRow { cls: FailedClass; wp: string }

export function wpIdOf(deps: ClassifyDeps, branch: string): string {
  const r = deriveWpId(undefined, branch, deps.changedFiles(branch));
  return 'slug' in r ? r.slug : branch;
}

/** `passed`: every branch whose last `mq:` row is rc=0, with its log index. */
export function classifyFailed(failed: FailedRow[], passed: { branch: string; at: number }[], deps: ClassifyDeps): ClassifiedRow[] {
  const passedWp = passed.map((p) => ({ wp: wpIdOf(deps, p.branch), at: p.at, branch: p.branch }));
  return failed.map((f) => {
    const wp = wpIdOf(deps, f.branch);
    let cls: FailedClass = 'other';
    if (deps.inMain(f.branch)) cls = 'in-main';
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
    changedFiles: (b) => { try { return git('diff', '--name-only', `main...${b}`).split('\n').filter(Boolean); } catch { return []; } },
  };
}
