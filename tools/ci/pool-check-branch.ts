import { execFileSync } from 'node:child_process';

/** `--branch <name>`: reader of a file as committed on a local branch (an idea filed only on a builder's branch, claimed from another checkout). */
export const branchReader = (branch: string | undefined, cwd?: string) => (rel: string): string | undefined => {
  if (!branch) return undefined;
  try { return execFileSync('git', ['show', `${branch}:${rel}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], cwd }); } catch { return undefined; }
};

/** The `--branch <name>` value of a pool-check command line, if any. */
export const branchFromArgv = (argv: readonly string[]): string | undefined => {
  const i = argv.indexOf('--branch');
  return i >= 0 ? argv[i + 1] : undefined;
};
