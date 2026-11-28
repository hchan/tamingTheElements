/**
 * 09:00 push nudge (read-only). Fetches origin/main and compares it with local main. Prints ONE line only when local main
 * has commits origin/main lacks and origin/main is not ahead (fast-forward push possible), telling the owner to run
 * /push-to-main-and-deploy-if-green. Never pushes, merges or resets. Diverged or equal states print nothing.
 * Exit: 0 printed or silent, 2 git failed (fetch or rev-list).
 */
import { execFileSync } from 'node:child_process';

export type NudgeVerdict = 'nudge' | 'silent' | 'diverged';

/** `git rev-list --left-right --count main...origin/main` prints "<ahead>\t<behind>" (left = local main). */
export function parseCounts(out: string): { ahead: number; behind: number } {
  const m = /^\s*(\d+)\s+(\d+)\s*$/.exec(out);
  if (!m) throw new Error(`unexpected rev-list output: ${JSON.stringify(out)}`);
  return { ahead: Number(m[1]), behind: Number(m[2]) };
}

export function decideNudge(counts: { ahead: number; behind: number }): NudgeVerdict {
  if (counts.ahead === 0) return 'silent';
  return counts.behind === 0 ? 'nudge' : 'diverged';
}

export function nudgeLine(counts: { ahead: number; behind: number }): string {
  const n = counts.ahead;
  return `main not pushed: ${n} local commit${n === 1 ? '' : 's'} ahead of origin/main. Type /push-to-main-and-deploy-if-green to ship.`;
}

function git(root: string, args: string[]): string {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

export function main(root = process.cwd()): number {
  try {
    git(root, ['fetch', '--quiet', 'origin', 'main']);
  } catch {
    process.stderr.write('push-nudge: git fetch origin main failed\n');
    return 2;
  }
  let counts: { ahead: number; behind: number };
  try {
    counts = parseCounts(git(root, ['rev-list', '--left-right', '--count', 'main...origin/main']));
  } catch (e) {
    process.stderr.write(`push-nudge: ${(e as Error).message}\n`);
    return 2;
  }
  if (decideNudge(counts) === 'nudge') process.stdout.write(`${nudgeLine(counts)}\n`);
  return 0;
}

if (process.argv[1]?.endsWith('push-nudge.ts')) process.exit(main());
