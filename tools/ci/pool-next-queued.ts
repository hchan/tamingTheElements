import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { queuedBranches } from './pool-next-overlap';

/** Files changed on each queued merge-queue branch (`git diff --name-only main...<branch>`); a missing queue or a failing diff gives no entry, never a throw. */
export function readQueuedFiles(cwd: string, dir: string = join(homedir(), 'claudetmp')): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const rd = (p: string): string | undefined => { try { return existsSync(p) ? readFileSync(p, 'utf8') : undefined; } catch { return undefined; } };
  for (const b of queuedBranches(rd(join(dir, 'mq.queue')), rd(join(dir, 'mq-runner.log')))) {
    try { out.set(b, execFileSync('git', ['diff', '--name-only', `main...${b}`], { cwd, encoding: 'utf8', timeout: 15000, maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter(Boolean)); } catch { /* skip branch */ }
  }
  return out;
}
