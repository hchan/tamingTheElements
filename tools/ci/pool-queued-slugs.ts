/** Claim slugs of branches already in the merge queue: their work is done, so they must not block a follow-up brief's file overlap (exit 23). */
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { claimSlugsFor, parseQueueLine } from './mq-runner-pure';
import { queuedBranches } from './pool-next-overlap';

/** Pure: slugs (branch and subject wp-id, with and without a `worktree-` prefix) of the rows still queued per `mq.queue` text and the runner log. */
export function queuedClaimSlugs(queueText: string | undefined, runnerLog: string | undefined): Set<string> {
  const out = new Set<string>();
  if (!queueText) return out;
  const live = new Set(queuedBranches(queueText, runnerLog));
  for (const line of queueText.split('\n')) {
    if (!line.trim()) continue;
    const { branch, subject } = parseQueueLine(line);
    if (!live.has(branch)) continue;
    for (const s of claimSlugsFor(branch, subject)) { out.add(s); out.add(s.replace(/^worktree-/, '')); }
  }
  return out;
}

export function readQueuedClaimSlugs(dir: string = join(homedir(), 'claudetmp')): Set<string> {
  const rd = (p: string): string | undefined => { try { return existsSync(p) ? readFileSync(p, 'utf8') : undefined; } catch { return undefined; } };
  return queuedClaimSlugs(rd(join(dir, 'mq.queue')), rd(join(dir, 'mq-runner.log')));
}
