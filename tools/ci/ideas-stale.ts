/**
 * Read-only report of stale ideas: `corepack pnpm exec tsx tools/ci/ideas-stale.ts [--apply]`.
 * Lists ideas/in-progress files with no commit for 6+ hours, and slugs present in BOTH in-progress and brainstorm.
 * Always exits 0. `--apply` (default off) `git mv`s the stale ones (not the duplicates) back to ideas/brainstorm.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { withStatus } from './idea-move';

export const STALE_SECONDS = 6 * 3600;

export interface IdeaAge { slug: string; lastCommit: number }

/** Slugs whose last commit is at least `thresholdS` seconds before `now` (unix seconds). */
export function staleIdeas(ideas: IdeaAge[], now: number, thresholdS = STALE_SECONDS): string[] {
  return ideas.filter((i) => now - i.lastCommit >= thresholdS).map((i) => i.slug).sort();
}

/** Slugs present in both lists. */
export function duplicateIdeas(inProgress: string[], brainstorm: string[]): string[] {
  const b = new Set(brainstorm);
  return inProgress.filter((s) => b.has(s)).sort();
}

/** True when the file's `## Progress` section (to the next heading) mentions "Still open". */
export function progressStillOpen(text: string): boolean {
  const m = /^#{1,6}\s*Progress\b[^\n]*\n([\s\S]*?)(?=^#{1,6}\s|(?![\s\S]))/im.exec(text);
  return !!m && (/still open/i.test(m[1]!) || /^\s*[-*]\s*OPEN slice\b/m.test(m[1]!));
}

/** Text of an idea returned to brainstorm: `status: idea` (ideas-queue test) plus an optional trailing note line. */
export function returnedToBrainstormText(text: string, note = ''): string {
  const out = withStatus(text, 'idea');
  return note ? `${out.replace(/\n*$/, '\n')}\n${note}\n` : out;
}

/** Why a bulk mover must leave this idea alone, or null when it may move. `done`/`inProgress` are slug lists. */
export function moveBlocker(slug: string, text: string, done: string[], inProgress: string[], movingFrom: 'in-progress' | 'other' = 'other'): string | null {
  if (done.includes(slug)) return 'already in ideas/done';
  if (movingFrom !== 'in-progress' && inProgress.includes(slug)) return 'already in ideas/in-progress';
  if (progressStillOpen(text)) return 'Progress says "Still open"';
  return null;
}

/**
 * Move ideas/in-progress/<slug>.md back to ideas/brainstorm (status: idea, optional note) inside the git repo at `root`, and stage
 * the new content so a plain `git commit` records it. Returns 'skipped' (nothing touched) when the destination already exists.
 */
export function moveToBrainstorm(root: string, slug: string, note = ''): 'moved' | 'skipped' {
  const rel = `ideas/in-progress/${slug}.md`;
  const dst = `ideas/brainstorm/${slug}.md`;
  if (existsSync(join(root, dst))) return 'skipped';
  const txt = returnedToBrainstormText(readFileSync(join(root, rel), 'utf8'), note);
  execFileSync('git', ['mv', rel, dst], { cwd: root });
  writeFileSync(join(root, dst), txt);
  execFileSync('git', ['add', '--', dst], { cwd: root });
  return 'moved';
}

const slugsIn = (dir: string): string[] =>
  existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)) : [];

const USAGE = 'usage: corepack pnpm exec tsx tools/ci/ideas-stale.ts [--apply] [--help]';

if (process.argv[1]?.endsWith('ideas-stale.ts')) {
  const args = process.argv.slice(2);
  if (args.includes('--help')) { console.log(USAGE); process.exit(0); }
  const bad = args.find((a) => a !== '--apply');
  if (bad) { console.error(`ideas-stale: unknown argument ${bad}\n${USAGE}`); process.exit(2); }
  const git = (...a: string[]): string => execFileSync('git', a, { encoding: 'utf8' }).trim();
  const root = git('rev-parse', '--show-toplevel');
  const prog = slugsIn(join(root, 'ideas/in-progress'));
  const brain = slugsIn(join(root, 'ideas/brainstorm'));
  const ages = prog.map((slug) => ({
    slug,
    lastCommit: Number(git('log', '-1', '--format=%ct', '--', `ideas/in-progress/${slug}.md`)) || 0,
  }));
  const now = Math.floor(Date.now() / 1000);
  const stale = staleIdeas(ages, now);
  const dups = duplicateIdeas(prog, brain);
  console.log(`stale in-progress (>= 6 h without a commit): ${stale.length}`);
  for (const s of stale) {
    const a = ages.find((x) => x.slug === s)!;
    console.log(`  ${s} (${a.lastCommit ? ((now - a.lastCommit) / 3600).toFixed(1) + ' h' : 'untracked'})`);
  }
  console.log(`in both in-progress and brainstorm: ${dups.length}`);
  for (const s of dups) console.log(`  ${s}`);
  if (process.argv.includes('--apply')) {
    const done = slugsIn(join(root, 'ideas/done'));
    for (const s of stale.filter((x) => !dups.includes(x))) {
      const why = moveBlocker(s, readFileSync(join(root, `ideas/in-progress/${s}.md`), 'utf8'), done, prog, 'in-progress');
      if (why) { console.log(`skipped ${s}: ${why}`); continue; }
      console.log(moveToBrainstorm(root, s) === 'moved' ? `moved ${s} to brainstorm (status: idea)` : `skipped ${s}: already in ideas/brainstorm`);
    }
  }
}
