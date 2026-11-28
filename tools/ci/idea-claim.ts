/**
 * `pnpm idea:claim <slug>`: atomically claim an idea so two builders never take the same one. Builders call it first.
 * Takes a mkdir lock `<lockDir>/<slug>` (atomic across worktrees when lockDir is under the git common dir), then moves
 * ideas/brainstorm/<slug>.md to ideas/in-progress/. Exit 0 claimed, 10 already done, 11 already taken, 2 unknown or bad slug.
 */
import { existsSync, mkdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

export interface ClaimResult { code: 0 | 2 | 10 | 11; msg: string }

export function claimIdea(ideasDir: string, lockDir: string, slug: string): ClaimResult {
  if (!/^[a-z0-9][a-z0-9._-]*$/i.test(slug)) return { code: 2, msg: `bad slug: ${slug}` };
  const file = `${slug}.md`;
  const src = join(ideasDir, 'brainstorm', file);
  const dst = join(ideasDir, 'in-progress', file);
  if (existsSync(join(ideasDir, 'done', file))) return { code: 10, msg: `${slug}: already done` };
  if (existsSync(dst)) return { code: 11, msg: `${slug}: already in progress` };
  mkdirSync(lockDir, { recursive: true });
  try { mkdirSync(join(lockDir, slug)); } catch { return { code: 11, msg: `${slug}: claimed by another builder` }; }
  if (!existsSync(src)) return { code: 2, msg: `${slug}: not in ideas/brainstorm` };
  mkdirSync(join(ideasDir, 'in-progress'), { recursive: true });
  renameSync(src, dst);
  return { code: 0, msg: `${slug}: claimed` };
}

if (process.argv[1]?.endsWith('idea-claim.ts')) {
  const slug = process.argv[2];
  if (!slug) { console.error('usage: pnpm idea:claim <slug>'); process.exit(2); }
  const git = (...a: string[]): string => execFileSync('git', a, { encoding: 'utf8' }).trim();
  const common = join(git('rev-parse', '--show-toplevel'), git('rev-parse', '--git-common-dir'));
  const r = claimIdea(join(git('rev-parse', '--show-toplevel'), 'ideas'), join(common, 'tte-gate', 'idea-claims'), slug);
  console.log(r.msg);
  process.exit(r.code);
}
