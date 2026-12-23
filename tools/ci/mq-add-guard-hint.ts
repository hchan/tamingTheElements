/** Pure recovery hint for the mq-add stray-commit refusals (exit 79): split the branch's commits into own and foreign, print a ready-to-run reset and cherry-pick. */
import type { Commit } from './mq-add-guard';

/** The branch's own commits (oldest first): `commits` is newest first (git log order); stray and wip-marker commits are dropped. */
export function ownCommits(commits: Commit[], stray: Commit[]): Commit[] {
  const bad = new Set(stray.map((c) => c.sha));
  return commits.filter((c) => !bad.has(c.sha) && c.subject !== 'wip-marker').reverse();
}

/** `sources` maps a stray sha to the other branches (or queue rows) that contain it. */
export function recoveryHint(commits: Commit[], stray: Commit[], sources: ReadonlyMap<string, string[]> = new Map()): string {
  const from = (c: Commit): string => { const s = sources.get(c.sha) ?? []; return s.length > 0 ? ` (also on ${s.join(', ')})` : ''; };
  const own = ownCommits(commits, stray);
  const strayList = stray.map((c) => `  ${c.sha.slice(0, 9)} ${c.subject}${from(c)}`).join('\n');
  const ownList = own.length > 0 ? own.map((c) => `  ${c.sha.slice(0, 9)} ${c.subject}`).join('\n') : '  (none)';
  const pick = own.length > 0 ? ` && git cherry-pick ${own.map((c) => c.sha.slice(0, 9)).join(' ')}` : '';
  return `Stray (another branch's work):\n${strayList}\nOwn commits (oldest first):\n${ownList}\nRecover in one step, then re-run mq-add:\n  git reset --hard refs/heads/main${pick}`;
}
