/**
 * `gate:builder-lite`: the one fallback a builder runs when `gate:fast` exits 3 (skipped in a builder worktree, no-laptop-gates on).
 * Steps: typecheck, depcruise, eslint of files changed vs main, vitest on test files changed vs main except browser tests, which are named with their PC command (plus tests/repo idea tests
 * when ideas/ changed), then the repo guards mq-add and check:builder run for those files. "Changed" includes untracked,
 * non-ignored files; they are named before the last line, because some guards only scan what git tracks. Last line is always `NOT FULL GATE: builder-lite <pass|fail>`; exit is non-zero on any failure.
 * Run through cpu-slot (package.json), so TTE_CPU_SLOTS is respected, never raised.
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { repoGuardTests } from './check-builder';
import { guardList, guardsRefusal } from './mq-add-guards-precheck-pure';

export type LiteStep = { name: string; args: string[] };

const LINTABLE = /\.(ts|tsx|js|mjs|cjs)$/;
const TEST_FILE = /\.test\.ts$/;
/** The vitest browser project (Chromium, Firefox, WebKit) is PC only, and its Firefox cannot start on the Mac. */
const BROWSER_TEST = /\.browser\.test\.ts$/;
/** Idea-file ratchets (tests/repo) run whenever ideas/ changed. */
export const IDEA_TESTS = [
  'tests/repo/done-ideas-no-open-slice.test.ts',
  'tests/repo/done-bug-ideas-name-a-test.test.ts',
  'tests/repo/docs-ideas-links.test.ts',
  'tests/repo/docs-idea-paths.test.ts',
];

/** Guards that scan a source tree (not mapped by guards-for-files): tests/repo/dark-flags-ledger.test.ts reads every file under src/core. */
export const SCAN_GUARDS: readonly { root: string; guard: string }[] = [{ root: 'src/core/', guard: 'tests/repo/dark-flags-ledger.test.ts' }];

/** Pure: extra scan guards for a diff; empty (no slowdown) when nothing under their root changed. */
export function scanGuards(changed: readonly string[]): string[] {
  return SCAN_GUARDS.filter((g) => changed.some((p) => p.startsWith(g.root))).map((g) => g.guard);
}

/** Pure: changed files (repo-relative, existing) in, the pnpm steps out. */
export function liteSteps(changed: readonly string[], mappedGuards?: readonly string[]): LiteStep[] {
  const steps: LiteStep[] = [
    { name: 'typecheck', args: ['typecheck'] },
    { name: 'depcruise', args: ['depcruise'] },
  ];
  const lint = changed.filter((p) => LINTABLE.test(p));
  if (lint.length) steps.push({ name: 'eslint', args: ['exec', 'eslint', '--cache', '--cache-strategy', 'content', '--cache-location', '.scratch/eslintcache', ...lint] });
  const tests = changed.filter((p) => TEST_FILE.test(p) && !BROWSER_TEST.test(p));
  if (changed.some((p) => p.startsWith('ideas/'))) for (const t of IDEA_TESTS) if (!tests.includes(t)) tests.push(t);
  if (tests.length) steps.push({ name: 'vitest', args: ['exec', 'vitest', 'run', ...tests] });
  // The same guard set mq-add runs before queueing (rc 85), so a file-size or ideas guard is red here, not at queue time,
  // plus check:builder's whole-tree guards (doc pins for a src/ or tools/ change), so they are not first seen there.
  if (mappedGuards) steps.push({ name: 'repo-guards', args: ['exec', 'vitest', 'run', '--project', 'repo', ...guardList([...mappedGuards, ...scanGuards(changed), ...repoGuardTests(changed)])] });
  return steps;
}

function mappedGuards(changed: readonly string[]): string[] {
  const r = spawnSync('corepack', ['pnpm', '-s', 'exec', 'tsx', 'tools/ci/guards-for-files.ts', 'main', ...changed], { encoding: 'utf8', timeout: 60_000 });
  return r.status === 0 ? r.stdout.split('\n').filter(Boolean) : [];
}

export const finalLine = (ok: boolean): string => `NOT FULL GATE: builder-lite ${ok ? 'pass' : 'fail'}`;

/** Committed (vs main), uncommitted and untracked (non-ignored) files that exist; `untracked` is also returned on its own. */
export function changedVsMain(cwd: string = process.cwd()): { changed: string[]; untracked: string[] } {
  const git = (a: string[]): string[] => spawnSync('git', a, { cwd, encoding: 'utf8', timeout: 60_000 }).stdout.split('\0').filter(Boolean);
  const committed = git(['diff', '--name-only', '-z', '--diff-filter=d', 'main...HEAD']);
  const edited = git(['diff', '--name-only', '-z', '--diff-filter=d', 'HEAD']);
  const untracked = git(['ls-files', '--others', '--exclude-standard', '-z']);
  return { changed: [...new Set([...committed, ...edited, ...untracked])], untracked };
}

/** Pure: the loud line for untracked files, or undefined when there are none. */
export function untrackedNote(untracked: readonly string[]): string | undefined {
  if (!untracked.length) return undefined;
  return `builder-lite: NOTE ${String(untracked.length)} UNTRACKED file(s) checked here, but guards that list files with \`git ls-files\` may not scan them. \`git add\` them and re-run:\n  ${untracked.join('\n  ')}`;
}

/** Pure: names the changed browser tests this check leaves out and the PC command that runs them, or undefined when there are none. */
export function browserTestsNote(changed: readonly string[]): string | undefined {
  const tests = changed.filter((p) => BROWSER_TEST.test(p));
  if (!tests.length) return undefined;
  return `builder-lite: NOT RUN here (PC only), run: corepack pnpm test:browser:pc -- ${tests.join(' ')}`;
}

function main(): number {
  let ok = true;
  const { changed, untracked } = changedVsMain();
  for (const s of liteSteps(changed, mappedGuards(changed))) {
    console.log(`builder-lite: ${s.name}`);
    if (s.name === 'repo-guards') {
      const args = s.args.filter((a) => !a.startsWith('tests/repo/') || existsSync(a));
      const g = spawnSync('corepack', ['pnpm', '-s', ...args], { encoding: 'utf8', timeout: 300_000, maxBuffer: 64 * 1024 * 1024 });
      const msg = guardsRefusal('this branch', { timedOut: g.status === null, exitCode: g.status ?? 1, output: `${g.stdout}\n${g.stderr}` });
      if (msg) { ok = false; console.log(`${msg}\nbuilder-lite: ${s.name} FAILED`); }
      continue;
    }
    const r = spawnSync('corepack', ['pnpm', '-s', ...s.args], { stdio: 'inherit' });
    if (r.status !== 0) {
      ok = false;
      console.log(`builder-lite: ${s.name} FAILED`);
    }
  }
  const note = untrackedNote(untracked);
  if (note) console.log(note);
  const browserNote = browserTestsNote(changed);
  if (browserNote) console.log(browserNote);
  console.log(finalLine(ok));
  return ok ? 0 : 1;
}

if (process.argv[1]?.endsWith('builder-lite.ts')) process.exit(main());
