/**
 * `pnpm idea:audit [--apply]`: lists ideas in ideas/in-progress with no commit for 6+ hours (last commit touching the
 * file, or on a branch whose name contains the slug, e.g. wt-<slug>). Dry-run by default; --apply git mv's them back to
 * ideas/brainstorm with a note.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { moveBlocker, moveToBrainstorm } from '../ci/ideas-stale';

export const STALE_HOURS = 6;

/** Pure age rule: stale when the newest activity (unix seconds) is at least `hours` old. No activity at all is not stale. */
export function isStale(lastActivitySec: number | null, nowSec: number, hours = STALE_HOURS): boolean {
  if (lastActivitySec === null || !Number.isFinite(lastActivitySec)) return false;
  return nowSec - lastActivitySec >= hours * 3600;
}

/** Newest of the given timestamps (null entries ignored), or null when none. */
export function newestActivity(times: Array<number | null>): number | null {
  const t = times.filter((x): x is number => x !== null && Number.isFinite(x));
  return t.length ? Math.max(...t) : null;
}

const git = (...a: string[]): string => execFileSync('git', a, { encoding: 'utf8' }).trim();

function lastCommit(file: string): number | null {
  const s = git('log', '-1', '--format=%ct', '--', file);
  return s ? Number(s) : null;
}

/** A branch is activity for a slug only if it equals the slug or ends with `-<slug>` (wt-idea-<slug>, wt-gap-<slug>). */
export function branchMatchesSlug(branch: string, slug: string): boolean {
  return branch === slug || branch.endsWith(`-${slug}`);
}

function branchActivity(slug: string): number | null {
  const out = git('for-each-ref', '--format=%(committerdate:unix) %(refname:short)', 'refs/heads');
  return newestActivity(out.split('\n').filter((l) => branchMatchesSlug(l.split(' ')[1] ?? '', slug)).map((l) => Number(l.split(' ')[0])));
}

if (process.argv[1]?.endsWith('idea-audit.ts')) {
  const usage = 'Usage: idea-audit.ts [--apply] [--help]';
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) { console.log(usage); process.exit(0); }
  const unknown = args.filter((a) => a.startsWith('-') && a !== '--apply');
  if (unknown.length) { console.error(`idea-audit: unknown flag ${unknown.join(' ')}\n${usage}`); process.exit(2); }
  const apply = args.includes('--apply');
  const root = git('rev-parse', '--show-toplevel');
  const dir = join(root, 'ideas', 'in-progress');
  const now = Math.floor(Date.now() / 1000);
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.md') && f !== 'README.md') : [];
  const doneDir = join(root, 'ideas', 'done');
  const done = existsSync(doneDir) ? readdirSync(doneDir).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)) : [];
  let stale = 0;
  for (const f of files) {
    const slug = f.replace(/\.md$/, '');
    const rel = `ideas/in-progress/${f}`;
    const mtime = Math.floor(statSync(join(dir, f)).mtimeMs / 1000);
    const last = newestActivity([lastCommit(rel), branchActivity(slug), mtime]);
    if (!isStale(last, now)) continue;
    const why = moveBlocker(slug, readFileSync(join(dir, f), 'utf8'), done, [], 'in-progress');
    if (why) { console.log(`${slug}: skipped, ${why}`); continue; }
    const hrs = Math.floor((now - (last as number)) / 3600);
    if (apply) {
      const note = `- Returned to brainstorm by idea:audit: no activity for ${hrs} h (limit ${STALE_HOURS} h).`;
      if (moveToBrainstorm(root, slug, note) === 'skipped') { console.log(`${slug}: skipped, already in ideas/brainstorm`); continue; }
    }
    stale++;
    console.log(`${slug}: idle ${hrs} h${apply ? ' -> brainstorm' : ''}`);
  }
  console.log(`${stale} stale of ${files.length} in progress${apply ? '' : ' (dry run, pass --apply to move)'}`);
}
