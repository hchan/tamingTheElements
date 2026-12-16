/**
 * Post-merge, pre-check guard of `merge:queue` (rc EXIT_SILENT_REVERT, 20): the merge result must not undo content main already had
 * unless the branch's own diff (merge-base..branch) says so. Refuses (1) a file the merge deletes that the branch did not delete,
 * (2) a file the merge changes that the branch did not touch (an evil merge), (3) a file where main changed since the merge-base but
 * the result equals the branch's version, i.e. a conflict resolved by taking the branch and dropping main's hunks. Pure core
 * `findSilentReverts` plus a thin git reader `silentRevertsInRepo`; unit-tested in tests/repo/merge-queue-revert-guard.test.ts.
 */
import { spawnSync } from 'node:child_process';

export interface RevertInput {
  /** `git diff --name-status <pre> HEAD`: what the merge changed relative to main before it. */
  resultVsPre: readonly { path: string; status: string }[];
  /** `git diff --name-only <merge-base> <branch>`: files the branch touched itself. */
  branchTouched: ReadonlySet<string>;
  branchDeleted: ReadonlySet<string>;
  /** True when main changed the file since the merge-base and the result equals the branch's version (main's hunks dropped). */
  droppedMain: (path: string) => boolean;
  /** Paths whose content is merged on purpose by the runner (additive files, ideas unions, the owed ledger): skipped by checks 2 and 3. */
  exempt: (path: string) => boolean;
}

export function findSilentReverts(i: RevertInput): string[] {
  const out: string[] = [];
  for (const { path, status } of i.resultVsPre) {
    if (status.startsWith('D')) {
      if (!i.branchDeleted.has(path)) out.push(`${path}: deleted by the merge, but the branch did not delete it (main has it)`);
    } else if (!i.exempt(path)) {
      if (!i.branchTouched.has(path)) out.push(`${path}: changed by the merge, but not in the branch's own diff`);
      else if (i.droppedMain(path)) out.push(`${path}: result equals the branch's file, dropping main's newer changes`);
    }
  }
  return out;
}

export function silentRevertMessage(branch: string, found: readonly string[]): string | undefined {
  if (!found.length) return undefined;
  return `${branch}: merge would silently revert work already on main (${String(found.length)} file(s)); refusing, main reset. Merge current main into the branch and keep main's side, then requeue.\n  ${found.slice(0, 10).join('\n  ')}`;
}

const git = (cwd: string, args: string[]): string => spawnSync('git', args, { cwd, encoding: 'utf8', timeout: 60_000, maxBuffer: 1 << 28 }).stdout ?? '';
const lines = (s: string): string[] => s.split('\n').filter(Boolean);

/** Reads the just-made merge commit (HEAD) in `cwd` against `pre` (main before) and `branch`. */
export function silentRevertsInRepo(cwd: string, pre: string, branch: string, exempt: (path: string) => boolean): string[] {
  const base = git(cwd, ['merge-base', pre, branch]).trim();
  const blob = (rev: string, p: string): string => git(cwd, ['rev-parse', '--verify', '-q', `${rev}:${p}`]).trim();
  return findSilentReverts({
    resultVsPre: lines(git(cwd, ['diff', '--name-status', '--no-renames', pre, 'HEAD'])).map((l) => ({ status: l.split('\t')[0] as string, path: l.split('\t')[1] as string })),
    branchTouched: new Set(lines(git(cwd, ['diff', '--name-only', '--no-renames', base, branch]))),
    branchDeleted: new Set(lines(git(cwd, ['diff', '--name-only', '--no-renames', '--diff-filter=D', base, branch]))),
    droppedMain: (p) => {
      const res = blob('HEAD', p);
      return res === blob(branch, p) && blob(pre, p) !== res && blob(pre, p) !== blob(base, p);
    },
    exempt,
  });
}
