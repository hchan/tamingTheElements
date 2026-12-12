/**
 * `corepack pnpm exec tsx tools/ci/idea-move-stale.ts [--dry-run]`: move ideas in ideas/brainstorm whose slug appears in a
 * `Merge <slug> (` commit subject on main to ideas/done (git mv, `status: done`, links and doc citations repointed by
 * the idea-move planner). Skips files with uncommitted changes and claimed ideas (claim lock present). Idempotent: a second run finds nothing.
 * Leaves the rename staged; the caller commits it (through merge:queue).
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { lockDirFor } from './idea-claim';
import { mergedSlugs as trailingSlugs } from './ideas-shipped';
import { IDEA_FOLDERS, planMove, rewriteDocPaths } from './idea-move';

const git = (root: string, ...a: string[]): string => execFileSync('git', ['-C', root, ...a], { encoding: 'utf8', maxBuffer: 64 << 20 });

const walkMd = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walkMd(join(dir, e.name)) : e.name.endsWith('.md') ? [join(dir, e.name)] : []));

/** Slugs named by `Merge <slug> (` subjects, plus the trailing `(<slug>)` / `(<slug>-wp)` of any Merge subject (same matcher as ideas:shipped). */
export function mergedSlugs(subjects: string[]): Set<string> {
  const out = new Set<string>();
  for (const s of subjects) { const m = /^Merge (\S+) \(/.exec(s); if (m) out.add(m[1]!); }
  for (const slug of trailingSlugs(subjects.join('\n'))) out.add(slug);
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
    if (dirty.has(`ideas/brainstorm/${n}`)) { result.skippedDirty.push(slug); continue; }
    if (existsSync(join(claimDir, slug))) { result.skippedClaimed.push(slug); continue; }
    if (opts.dryRun) { result.moved.push(slug); continue; }
    const files: Record<string, string> = {};
    for (const d of IDEA_FOLDERS) {
      if (!existsSync(join(ideas, d))) continue;
      for (const f of readdirSync(join(ideas, d)).filter((x) => x.endsWith('.md'))) files[`${d}/${f}`] = readFileSync(join(ideas, d, f), 'utf8');
    }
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

if (process.argv[1]?.endsWith('idea-move-stale.ts')) {
  const root = git(process.cwd(), 'rev-parse', '--show-toplevel').trim();
  const r = moveMergedIdeas(root, { dryRun: process.argv.includes('--dry-run') });
  console.log(`idea-move-stale: moved ${r.moved.length}${r.moved.length ? ` (${r.moved.join(', ')})` : ''}; skipped dirty ${r.skippedDirty.length}; skipped claimed ${r.skippedClaimed.length}`);
}
