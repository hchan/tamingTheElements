import { execFileSync } from 'node:child_process';

/**
 * Fixture repo init plus a repo-local identity, so commits, rebases and merges work on machines with
 * no global identity (the PC). `extra` are added to `init` (for example `-b main`).
 */
export function gitInit(dir: string, extra: string[] = [], env?: NodeJS.ProcessEnv): void {
  const opts = { cwd: dir, stdio: 'ignore' as const, ...(env ? { env } : {}) };
  execFileSync('git', ['init', '-q', ...extra], opts);
  execFileSync('git', ['config', 'user.name', 'Fixture'], opts);
  execFileSync('git', ['config', 'user.email', 'fixture@example.invalid'], opts);
}
