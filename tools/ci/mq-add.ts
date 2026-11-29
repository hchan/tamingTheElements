/**
 * Merge-queue add helper: `pnpm exec tsx tools/ci/mq-add.ts <branch> "<subject>" [--slug <slug>] [--files a,b] [--fix] [--cleanup]`.
 * Prints `queued <branch>`, runs `pnpm merge:queue`, prints `rc <n>`, and on rc 0 releases the pool claim
 * (`pnpm pool:check --release <slug>`; slug defaults to the branch without a `worktree-` prefix). Paths under
 * `.scratch/` (in `--files` or in the branch diff) are refused with rc 2 before anything is queued; a branch with 0 commits ahead of main is refused with rc 3;
 * eslint runs on the changed lintable files and a non-zero exit refuses with rc 4; a diff touching only ideas/done/ files (notes on closed ideas) is refused with rc 5 unless `--allow-note-only`.
 */
import { spawnSync } from 'node:child_process';

export const EXIT_SCRATCH = 2;
export const EXIT_USAGE = 64;
export const EXIT_NO_COMMITS = 3;
export const EXIT_LINT = 4;
export const EXIT_NOTE_ONLY = 5;

export interface MqAddArgs { branch: string; subject: string; slug: string; files: string[]; passthrough: string[]; allowNoteOnly: boolean }

export function parseMqArgs(argv: readonly string[]): MqAddArgs | undefined {
  const pos: string[] = [];
  const passthrough: string[] = [];
  let slug = '';
  let files: string[] = [];
  let allowNoteOnly = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] as string;
    if (a === '--slug') slug = argv[++i] ?? '';
    else if (a === '--files') files = (argv[++i] ?? '').split(',').map((f) => f.trim()).filter(Boolean);
    else if (a === '--allow-note-only') allowNoteOnly = true;
    else if (a === '--fix' || a === '--cleanup' || a === '--allow-stale') passthrough.push(a);
    else pos.push(a);
  }
  if (pos.length !== 2) return undefined;
  const branch = pos[0] as string;
  return { branch, subject: pos[1] as string, slug: slug || branch.replace(/^worktree-/, ''), files, passthrough, allowNoteOnly };
}

export const scratchPaths = (files: readonly string[]): string[] => files.filter((f) => /(^|\/)\.scratch(\/|$)/.test(f.replace(/^\.\//, '')));

export const lintable = (files: readonly string[]): string[] => files.filter((f) => /\.(ts|tsx|js|mjs|cjs)$/.test(f));

/** True when every changed file is under ideas/done/ (a note on an already-closed idea). */
export const noteOnlyDone = (files: readonly string[]): boolean => files.length > 0 && files.every((f) => f.startsWith('ideas/done/'));

export interface MqDeps {
  /** Runs eslint on the given existing files and returns its exit code (errors printed). */
  lint: (files: string[]) => number;
  /** Runs `pnpm <args>` and returns its exit code. */
  pnpm: (args: string[]) => number;
  /** Files changed by the branch against main. */
  diff: (branch: string) => string[];
  /** Commits the branch has ahead of main (`git rev-list --count main..<branch>`); 0 when missing. */
  ahead: (branch: string) => number;
  log: (line: string) => void;
}

export function mqAdd(a: MqAddArgs, d: MqDeps): number {
  if (d.ahead(a.branch) === 0) {
    d.log(`refused ${a.branch}: 0 commits ahead of main, commit first`);
    return EXIT_NO_COMMITS;
  }
  const bad = scratchPaths([...a.files, ...d.diff(a.branch)]);
  if (bad.length) {
    d.log(`refused ${a.branch}: .scratch/ paths must not be merged: ${bad.join(', ')}`);
    return EXIT_SCRATCH;
  }
  const changed = d.diff(a.branch);
  if (noteOnlyDone(changed) && !a.allowNoteOnly) {
    d.log(`refused ${a.branch}: only touches closed ideas (${changed.join(', ')}); pass --allow-note-only to override`);
    return EXIT_NOTE_ONLY;
  }
  const toLint = lintable(changed);
  if (toLint.length) {
    const lrc = d.lint(toLint);
    if (lrc !== 0) {
      d.log(`refused ${a.branch}: eslint failed (rc ${String(lrc)}) on changed files`);
      return EXIT_LINT;
    }
  }
  d.log(`queued ${a.branch}`);
  const rc = d.pnpm(['merge:queue', a.branch, a.subject, ...a.passthrough]);
  d.log(`rc ${String(rc)}`);
  if (rc === 0) {
    const r = d.pnpm(['pool:check', '--release', a.slug]);
    d.log(`released claim ${a.slug} (rc ${String(r)})`);
  }
  return rc;
}

const real: MqDeps = {
  lint: (files) => spawnSync('corepack', ['pnpm', 'exec', 'eslint', '--no-warn-ignored', ...files], { stdio: 'inherit' }).status ?? 1,
  pnpm: (args) => spawnSync('corepack', ['pnpm', ...args], { stdio: 'inherit' }).status ?? 1,
  diff: (b) => spawnSync('git', ['diff', '--name-only', '--diff-filter=d', `main...${b}`], { encoding: 'utf8' }).stdout.split('\n').filter(Boolean),
  ahead: (b) => {
    const r = spawnSync('git', ['rev-list', '--count', `main..${b}`], { encoding: 'utf8' });
    return r.status === 0 ? Number(r.stdout.trim()) : 0;
  },
  log: (l) => { console.log(l); },
};

if (process.argv[1]?.endsWith('mq-add.ts')) {
  const args = parseMqArgs(process.argv.slice(2));
  if (!args) {
    console.error('usage: mq-add.ts <branch> "<subject>" [--slug s] [--files a,b] [--fix] [--cleanup] [--allow-note-only]');
    process.exit(EXIT_USAGE);
  }
  process.exit(mqAdd(args, real));
}
