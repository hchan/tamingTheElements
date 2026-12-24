/**
 * Rebuild a branch after merge:queue refused it with rc=22 ("queued before the revert", mq-reverted-shas.ts). In the branch's own
 * worktree: keep the branch's own commits (`git log --no-merges main..<branch>`), drop those reachable from a reverted sha of another
 * branch that is not on main, `git reset --hard main`, cherry-pick the rest. On a conflict: `cherry-pick --abort`, reset back to the
 * old tip, exit 1. Never pushes, never touches main. Usage: corepack pnpm exec tsx tools/ci/mq-rebuild.ts <branch> [--dry-run]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { parseReverted, revertedFile, type RevertedEntry } from './mq-reverted-shas';

/** Runs git with the repo/worktree cwd already bound; returns trimmed stdout, throws on a non-zero exit. */
export type GitRunner = (args: string[]) => string;

export function makeGit(cwd: string): GitRunner {
  return (args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 120_000 }).trim();
}

function isAncestor(git: GitRunner, sha: string, ref: string): boolean {
  try { git(['merge-base', '--is-ancestor', sha, ref]); return true; } catch { return false; }
}

/** Oldest-first own commits of `branch` over `main`: no merge commits, none reachable from another branch's reverted sha that is not on main. */
export function selectOwnCommits(git: GitRunner, branch: string, entries: RevertedEntry[]): { keep: string[]; dropped: string[] } {
  const all = git(['log', '--no-merges', '--reverse', '--format=%H', `main..${branch}`]).split('\n').filter(Boolean);
  const live = entries.filter((e) => {
    if (e.branch === branch) return false;
    try { git(['cat-file', '-e', `${e.sha}^{commit}`]); } catch { return false; }
    return !isAncestor(git, e.sha, 'main');
  });
  const keep: string[] = [];
  const dropped: string[] = [];
  for (const c of all) (live.some((e) => isAncestor(git, c, e.sha)) ? dropped : keep).push(c);
  return { keep, dropped };
}

export function worktreeOf(porcelain: string, branch: string): string | undefined {
  let path: string | undefined;
  for (const l of porcelain.split('\n')) {
    if (l.startsWith('worktree ')) path = l.slice('worktree '.length);
    else if (l === `branch refs/heads/${branch}`) return path;
    else if (l === '') path = undefined;
  }
  return undefined;
}

export function rebuild(repo: string, branch: string, dryRun: boolean, text: string, out: (s: string) => void = console.log): number {
  const wt = worktreeOf(makeGit(repo)(['worktree', 'list', '--porcelain']), branch);
  if (!wt) { out(`mq-rebuild: REFUSED: no worktree has ${branch} checked out`); return 2; }
  const git = makeGit(wt);
  if (git(['status', '--porcelain']) !== '') { out(`mq-rebuild: REFUSED: worktree ${wt} is not clean`); return 2; }
  const oldTip = git(['rev-parse', branch]);
  const { keep, dropped } = selectOwnCommits(git, branch, parseReverted(text));
  out(`mq-rebuild: ${branch} old tip ${oldTip} (restore: git -C ${wt} reset --hard ${oldTip})`);
  out(`mq-rebuild: keep ${keep.length}, drop ${dropped.length} (reverted-branch commits)`);
  for (const c of keep) out(`  pick ${c.slice(0, 9)} ${git(['log', '-1', '--format=%s', c])}`);
  for (const c of dropped) out(`  drop ${c.slice(0, 9)} ${git(['log', '-1', '--format=%s', c])}`);
  if (dryRun) { out('mq-rebuild: dry run, nothing changed'); return 0; }
  git(['reset', '--hard', 'main']);
  for (const c of keep) {
    try { git(['cherry-pick', c]); } catch {
      try { git(['cherry-pick', '--abort']); } catch { /* nothing to abort */ }
      git(['reset', '--hard', oldTip]);
      out(`mq-rebuild: FAILED: cherry-pick ${c.slice(0, 9)} conflicted; aborted and restored ${oldTip}`);
      return 1;
    }
  }
  out(`mq-rebuild: done, ${branch} is now ${git(['rev-parse', '--short', branch])} (${keep.length} commits on main)`);
  return 0;
}

if (process.argv[1] && /mq-rebuild\.ts$/.test(process.argv[1])) {
  const args = process.argv.slice(2);
  const branch = args.find((a) => !a.startsWith('--'));
  if (!branch) { console.error('usage: mq-rebuild.ts <branch> [--dry-run]'); process.exit(64); }
  const file = revertedFile();
  const top = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8', timeout: 60_000 }).trim();
  process.exit(rebuild(top, branch, args.includes('--dry-run'), existsSync(file) ? readFileSync(file, 'utf8') : ''));
}
