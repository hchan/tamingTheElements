// Shared changed-file listing and --base parsing for the check:* and gate tools.
// Reads git with -z (NUL-separated, never C-quoted) so non-ASCII paths come back verbatim.
import { execFileSync } from 'node:child_process';
import { flagValue } from './flag-arg';

const gitLines = (a: string[]): string[] => execFileSync('git', a, { encoding: 'utf8' }).split('\0').filter(Boolean);

export interface ChangedFilesOpts {
  /** Only files committed since `base` (`base...HEAD`); no worktree changes, no untracked files. */
  committedOnly?: boolean;
}

/** Files changed vs `base` (renames as delete plus add) plus untracked files. */
export function changedFiles(base: string, opts: ChangedFilesOpts = {}): string[] {
  if (opts.committedOnly) return gitLines(['diff', '--no-renames', '--name-only', '-z', `${base}...HEAD`]);
  return [...new Set([...gitLines(['diff', '--no-renames', '--name-only', '-z', base]), ...gitLines(['ls-files', '--others', '--exclude-standard', '-z'])])];
}

/** Value after `--base` in argv, else `def` (an empty value, `--base ''` or `--base=`, counts as missing). */
export function parseBase(argv: readonly string[], def = 'main'): string {
  const v = flagValue(argv, '--base');
  return v === undefined || v === '' ? def : v;
}
