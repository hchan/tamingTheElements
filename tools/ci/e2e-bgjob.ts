/**
 * Registers a running e2e router (or, with kind 'gate', a gate:fast/gate:commit run) as a background job so .claude/hooks/stop-agent-pool.sh counts the waiting builder:
 * `<lock root>/bgjobs/<name>.json` = {"worktree": "<abs path>", "pid": <n>}. Lock root: $TTE_LOCK_ROOT, else
 * `<git common dir>/tte-locks`. The file is removed on exit (normal, failure or signal-driven exit).
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

export function lockRootOf(cwd: string, env: Record<string, string | undefined>): string | undefined {
  if (env['TTE_LOCK_ROOT']) return env['TTE_LOCK_ROOT'];
  const r = spawnSync('git', ['-C', cwd, 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' });
  const out = r.status === 0 ? r.stdout.trim() : '';
  return out ? join(out, 'tte-locks') : undefined;
}

export function bgjobFile(lockRoot: string, cwd: string, pid: number, kind = 'e2e'): string {
  return join(lockRoot, 'bgjobs', `${basename(cwd)}-${kind}-${pid}.json`);
}

/** Writes the registration and returns the remover; never throws (a missing lock root just means no registration). */
export function registerBgjob(cwd: string, pid: number, env: Record<string, string | undefined>, kind = 'e2e'): () => void {
  try {
    const root = lockRootOf(cwd, env);
    if (!root) return () => {};
    const file = bgjobFile(root, cwd, pid, kind);
    mkdirSync(join(root, 'bgjobs'), { recursive: true });
    writeFileSync(file, `${JSON.stringify({ worktree: cwd, pid })}\n`);
    return () => rmSync(file, { force: true });
  } catch {
    return () => {};
  }
}
