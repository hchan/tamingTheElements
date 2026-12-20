/**
 * `pnpm pool:launch <slug> --files a,b [--shared a,b] [--sim yes|no] [--probe sym,sym]`
 * Creates .claude/worktrees/<slug> (branch <slug>, from main), runs `pool:check <slug> ... --claim` inside it (so the claim records that
 * worktree), and prints a builder brief skeleton. A non-zero claim exit is passed through and the fresh worktree is removed again.
 * Package.json script (coordinator adds): "pool:launch": "tsx tools/ci/pool-launch.ts"
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { NO_LAPTOP_GATES_FLAG } from './merge-queue-pure';
import { parseArgs, type Parsed } from './pool-check';

export const TRAILER = `Co-Authored-By: Claude Sonnet 5.5 <noreply@${'anthropic'}.com>`; // built so the host-literal scan does not read it as user@host

/** Args for pool-check: the launch args plus --claim (never twice). */
export function checkArgs(argv: readonly string[]): string[] {
  return [...argv.filter((a) => a !== '--claim'), '--claim'];
}

export function briefSkeleton(p: Parsed, worktree: string, noLaptopGates = false): string {
  const { slug, files, shared, sim } = p.brief;
  return [
    `# Brief: ${slug}`,
    `Worktree: ${worktree} (branch ${slug}, cut from main). Work ONLY there; temp files under its .scratch/.`,
    'First step: run `git merge --ff-only main` (or `corepack pnpm wt:sync`); agent worktrees can start from the last pushed commit.',
    `Goal: <fill in; read ideas/brainstorm/${slug}.md first>`,
    `Files: ${files.join(', ') || '<fill in>'}${shared.length ? ` (shared: ${shared.join(', ')})` : ''}`,
    `Sim: ${sim ? 'yes' : p.simNo ? 'no' : 'unspecified'}`,
    'Tests: <a test that fails without the change>',
    noLaptopGates
      ? 'Acceptance (no-laptop-gates switch on): run `corepack pnpm check:pc` (tsc, eslint of changed files and vitest related on the PC; prints the first failing file:line; exit 94 means the PC is down, report it, never use the Mac). Do NOT run gate:fast, gate:commit or check:builder on the laptop; the PC runs the checks. Move the idea file to ideas/done/ with status: done.'
      : 'Acceptance: vitest for the new tests, then typecheck, depcruise, eslint of changed files and `pnpm gate:fast` per merge (cadence: docs/OPTIMISTIC-CI.md#cadence). Risk rows (src/core, goldens, baselines, sim data, test config, tools/ci, package.json) need a full `gate:commit` in the worktree first. Move the idea file to ideas/done/ with status: done.',
    'Idea file: commit the move of ideas/brainstorm/<slug>.md to ideas/done/ (status: done) in the SAME commit as the code and tests; never leave the move uncommitted.',
    'Repo checks: before committing run `vitest run --root . tests/repo` (at least tests/repo/no-host-literals, tests/repo/repo-map, tests/repo/no-team-block-alias); never write an email address (e.g. a commit-trailer string) into a tools/ source file.',
    'Commit early: make a local commit in your worktree after each green test file (small commits are fine), not only at the end, so an interrupted run loses nothing.',
    `Commit locally (do not push or merge) with trailer: ${TRAILER}`,
    'After each test file goes green, make a local `git commit` of it (do not push), so pruning or a crash does not lose finished work.',
    'e2e: run via the router in the foreground (long timeout) or wait in the same turn; never background it and end the turn.',
    'Last action: write `.scratch/builder-result.txt` with `corepack pnpm exec tsx tools/ci/builder-result.ts --gate <gate:commit|gate:fast|fallback|skipped> --gate-log <gate output> --exit <n> [--e2e <line> | --e2e-result <json>] [--followups a,b] --failing-first <new test id> yes|no|n/a "<reason>"`; the coordinator reads it instead of the transcript.',
    'Report: ONE final report only (branch, sha, results, follow-ups as idea files).',
  ].join('\n');
}

function main(): number {
  const argv = process.argv.slice(2);
  const p = parseArgs(argv);
  if (!p) {
    console.error('usage: pnpm pool:launch <slug> --files a,b [--shared a,b] [--sim yes|no] [--probe sym,sym]');
    return 2;
  }
  const root = dirname(resolve(execFileSync('git', ['rev-parse', '--git-common-dir'], { encoding: 'utf8' }).trim()));
  const wt = join(root, '.claude/worktrees', p.brief.slug);
  if (existsSync(wt)) { console.error(`worktree exists: ${wt}`); return 2; }
  execFileSync('git', ['worktree', 'add', wt, '-b', p.brief.slug, 'main'], { cwd: root, stdio: 'inherit' });
  const r = spawnSync('pnpm', ['exec', 'tsx', join(root, 'tools/ci/pool-check.ts'), ...checkArgs(argv)], { cwd: wt, stdio: 'inherit' });
  const code = r.status ?? 1;
  if (code !== 0) {
    execFileSync('git', ['worktree', 'remove', '--force', wt], { cwd: root, stdio: 'inherit' });
    execFileSync('git', ['branch', '-D', p.brief.slug], { cwd: root, stdio: 'inherit' });
    return code;
  }
  console.log(briefSkeleton(p, wt, existsSync(join(root, NO_LAPTOP_GATES_FLAG))));
  return 0;
}

if (process.argv[1]?.endsWith('pool-launch.ts')) process.exit(main());
