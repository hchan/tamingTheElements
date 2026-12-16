/**
 * `corepack pnpm exec tsx tools/ci/idea-move-stale.ts [--dry-run | --commit]`: move ideas in ideas/brainstorm whose slug is the exact WP id of a
 * `Merge <slug> (<slug>)` or `(<slug>-wp)` commit subject (slice merges never match) on main to ideas/done (git mv, `status: done`, links and doc citations repointed by
 * the idea-move planner). Skips files with uncommitted changes and claimed ideas (claim lock present). Idempotent: a second run finds nothing.
 * Leaves the rename staged; the caller commits it (through merge:queue).
 * `--commit`: only in a linked worktree (refused in the main checkout, nothing changed); when something moved, commits the
 * staged renames as `Move merged ideas to done (pool-next-auto-move-merged-ideas)` and prints the merge:queue command.
 * Queueing stays manual.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { lockDirFor } from './idea-claim';
import { ideaHasOpenWork } from './pool-done';
import { loadIdeaFiles, planMove, rewriteDocPaths } from './idea-move';

const git = (root: string, ...a: string[]): string => execFileSync('git', ['-C', root, ...a], { encoding: 'utf8', maxBuffer: 64 << 20 });

const walkMd = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walkMd(join(dir, e.name)) : e.name.endsWith('.md') ? [join(dir, e.name)] : []));

/**
 * Slugs named by `Merge <slug> (<id>)` subjects where the WP id is exactly `<slug>` or `<slug>-wp`. A slice merge
 * (`Merge <slug> (<slug>-<slice>)`) or a prefix-sharing branch does not count.
 */
export function mergedSlugs(subjects: string[]): Set<string> {
  const out = new Set<string>();
  for (const s of subjects) { const m = /^Merge (\S+) \(([^()\s]+)\)/.exec(s); if (m && (m[2] === m[1] || m[2] === `${m[1]}-wp`)) out.add(m[1]!); }
  return out;
}

export interface MoveResult { moved: string[]; skippedDirty: string[]; skippedClaimed: string[] }

/** Move every merged brainstorm idea to done. `ref` is the branch whose merge subjects count. */
export function moveMergedIdeas(root: string, opts: { ref?: string; dryRun?: boolean } = {}): MoveResult {
  const merged = mergedSlugs(git(root, 'log', opts.ref ?? 'main', '--merges', '--format=%s').split('\n'));
  const ideas = join(root, 'ideas');
  const dirty = new Set(git(root, 'status', '--porcelain', '--', 'ideas').split('\n').filter(Boolean).map((l) => l.slice(3)));
  const claimDir = lockDirFor(root, git(root, 'rev-parse', '--path-format=absolute', '--git-common-dir').trim());
  const result: MoveResult = { moved: [], skippedDirty: [], skippedClaimed: [] };
  const brainstorm = existsSync(join(ideas, 'brainstorm')) ? readdirSync(join(ideas, 'brainstorm')).filter((n) => n.endsWith('.md')) : [];
  for (const n of brainstorm) {
    const slug = n.slice(0, -3);
    if (!merged.has(slug)) continue;
    if (existsSync(join(ideas, 'done', n))) continue; // duplicate: leave for a human
    const isOpenIdea = (d: string): boolean => existsSync(join(ideas, 'brainstorm', `${d}.md`)) || existsSync(join(ideas, 'in-progress', `${d}.md`));
    if (ideaHasOpenWork(readFileSync(join(ideas, 'brainstorm', n), 'utf8'), isOpenIdea)) continue; // Open: note or open blocked-by: merge history is not done
    if (dirty.has(`ideas/brainstorm/${n}`)) { result.skippedDirty.push(slug); continue; }
    if (existsSync(join(claimDir, slug))) { result.skippedClaimed.push(slug); continue; }
    if (opts.dryRun) { result.moved.push(slug); continue; }
    const files = loadIdeaFiles(ideas);
    const plan = planMove(files, slug, 'done');
    git(root, 'mv', join('ideas', plan.from), join('ideas', plan.to));
    for (const [k, t] of Object.entries(plan.files)) if (t !== files[k === plan.to ? plan.from : k]) writeFileSync(join(ideas, k), t);
    const docs = join(root, 'docs');
    if (existsSync(docs)) for (const f of walkMd(docs)) {
      const t = readFileSync(f, 'utf8');
      const u = rewriteDocPaths(t, plan.from, plan.to);
      if (u !== t) writeFileSync(f, u);
    }
    result.moved.push(slug);
  }
  return result;
}

export const COMMIT_SUBJECT = 'Move merged ideas to done (pool-next-auto-move-merged-ideas)';

/** True when `root` is the main checkout (its git dir is the common git dir). */
export function isMainCheckout(root: string): boolean {
  const abs = (flag: string): string => git(root, 'rev-parse', '--path-format=absolute', flag).trim();
  return abs('--git-dir') === abs('--git-common-dir');
}

if (process.argv[1]?.endsWith('idea-move-stale.ts')) {
  const USAGE = 'usage: corepack pnpm exec tsx tools/ci/idea-move-stale.ts [--dry-run | --commit | --help]';
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) { console.log(USAGE); process.exit(0); }
  const unknown = args.filter((a) => a !== '--commit' && a !== '--dry-run');
  if (unknown.length) { console.error(`idea-move-stale: unknown argument(s): ${unknown.join(' ')}\n${USAGE}`); process.exit(2); }
  const root = git(process.cwd(), 'rev-parse', '--show-toplevel').trim();
  const commit = args.includes('--commit');
  if (commit && args.includes('--dry-run')) { console.error('idea-move-stale: --commit and --dry-run are mutually exclusive'); process.exit(2); }
  if (commit && isMainCheckout(root)) {
    console.error('idea-move-stale: --commit refused in the main checkout; run it in a linked worktree (git worktree add). Nothing changed.');
    process.exit(2);
  }
  const r = moveMergedIdeas(root, { dryRun: args.includes('--dry-run') });
  console.log(`idea-move-stale: moved ${r.moved.length}${r.moved.length ? ` (${r.moved.join(', ')})` : ''}; skipped dirty ${r.skippedDirty.length}; skipped claimed ${r.skippedClaimed.length}`);
  if (commit && r.moved.length) {
    git(root, 'add', '-A', ...['ideas', 'docs'].filter((d) => existsSync(join(root, d))));
    git(root, 'commit', '-q', '-m', COMMIT_SUBJECT);
    const branch = git(root, 'rev-parse', '--abbrev-ref', 'HEAD').trim();
    console.log(`next: corepack pnpm merge:queue ${branch}`);
  }
}
