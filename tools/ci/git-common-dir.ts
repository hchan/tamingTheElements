/**
 * The git common dir for the nightly/redmain runs, with the spawn result CHECKED. A failed `rev-parse` used to yield '' and a relative
 * `tte-gate` status dir that reads as "nothing pending" instead of "git broke". Failure exits 22 ("unknown", the nightly:diagnose convention).
 */
import { spawnSync, type SpawnSyncReturns } from 'node:child_process';

export const EXIT_UNKNOWN = 22;
type SpawnFn = (cmd: string, args: string[], opts: { cwd: string; encoding: 'utf8' }) => Pick<SpawnSyncReturns<string>, 'status' | 'error' | 'stdout'>;

/** The absolute common dir, or undefined when git failed (spawn error, non-zero status, empty or relative output). */
export function gitCommonDir(repo: string, spawn: SpawnFn = spawnSync as SpawnFn): string | undefined {
  const r = spawn('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: repo, encoding: 'utf8' });
  if (r.error || r.status !== 0) return undefined;
  const out = (r.stdout ?? '').trim();
  return out.startsWith('/') ? out : undefined;
}

/** `gitCommonDir`, or print a message and exit 22 (never returns a path that is empty or relative). */
export function gitCommonDirOrExit(repo: string, spawn?: SpawnFn, exit: (code: number) => never = (c) => process.exit(c)): string {
  const common = gitCommonDir(repo, spawn);
  if (common === undefined) {
    process.stderr.write('git rev-parse --git-common-dir failed: state unknown (exit 22), not reading any status\n');
    return exit(EXIT_UNKNOWN);
  }
  return common;
}
