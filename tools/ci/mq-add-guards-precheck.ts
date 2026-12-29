/**
 * CLI for mq-add.sh: `tsx mq-add-guards-precheck.ts <branch>` (cwd = the branch worktree). Exit 85 (MQ_ADD_TOUCHED_GUARDS) when a touched tests/repo guard is red; MQ_ADD_SKIP_GUARDS=1 skips; capped at 60 s.
 * `check:builder` calls `touchedGuards` too, before it sends anything to the PC, so the two cannot pick different tests.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exitUsage } from '../assets/bake-rig-args';
import { MQ_ADD_TOUCHED_GUARDS } from './mq-rc';
import { guardList, guardsRefusal } from './mq-add-guards-precheck-pure';
import { queueTestEnv } from './mq-test-env';

const root = join(fileURLToPath(import.meta.url), '..', '..', '..');
const CAP_MS = 60_000;

/** Only `green` and `red` mean the guards ran to a verdict; the other states must never be reported as a pass. */
export type TouchedGuards =
  | { state: 'skipped' | 'unmapped' | 'none' | 'unrun'; why: string }
  | { state: 'green'; guards: string[] }
  | { state: 'red'; output: string; refusal: string };

export interface GuardDeps {
  env: NodeJS.ProcessEnv;
  changed: (ref: string) => string[];
  map: (files: string[]) => string[];
  isFile: (path: string) => boolean;
  vitest: (guards: string[]) => { status: number | null; error?: Error; output: string };
}

const lines = (out: string): string[] => out.split('\n').filter(Boolean);

export function realGuardDeps(env: NodeJS.ProcessEnv = process.env): GuardDeps {
  return {
    env,
    changed: (ref) => lines(execFileSync('git', ['diff', '--name-only', `main...${ref}`, '--'], { encoding: 'utf8', timeout: 30_000 })),
    map: (files) => lines(execFileSync(join(root, 'node_modules/.bin/tsx'), [join(root, 'tools/ci/guards-for-files.ts'), 'main', ...files], { encoding: 'utf8', timeout: 30_000 })),
    isFile: (t) => spawnSync('test', ['-f', t], { timeout: 5_000 }).status === 0,
    vitest: (list) => {
      const r = spawnSync(join(root, 'node_modules/.bin/vitest'), ['run', '--project', 'repo', ...list], { encoding: 'utf8', timeout: CAP_MS, maxBuffer: 64 * 1024 * 1024, env: queueTestEnv(env) });
      return { status: r.status, ...(r.error ? { error: r.error } : {}), output: `${r.stdout}\n${r.stderr}` };
    },
  };
}

/** The tests/repo guards of `ref`'s committed changes against main: selection, skip rules and verdict. */
export function touchedGuards(ref: string, deps: GuardDeps = realGuardDeps()): TouchedGuards {
  if (deps.env.MQ_ADD_SKIP_GUARDS === '1') return { state: 'skipped', why: 'MQ_ADD_SKIP_GUARDS=1' };
  let mapped: string[];
  try {
    mapped = deps.map(deps.changed(ref));
  } catch (e) { return { state: 'unmapped', why: `could not map changed files to guards: ${e instanceof Error ? e.message : String(e)}` }; }
  const list = guardList(mapped).filter((t) => deps.isFile(t));
  if (list.length === 0) return { state: 'none', why: 'no guard test file to run' };
  const r = deps.vitest(list);
  const timedOut = r.error !== undefined || r.status === null;
  if (timedOut) return { state: 'unrun', why: r.error ? `the guard run did not start or finish: ${r.error.message}` : 'the guard run was killed before it finished' };
  const refusal = guardsRefusal(ref, { timedOut, exitCode: r.status ?? 1, output: r.output });
  return refusal ? { state: 'red', output: r.output, refusal } : { state: 'green', guards: list };
}

if (process.argv[1]?.endsWith('mq-add-guards-precheck.ts')) {
  const args = process.argv.slice(2);
  if (args.length !== 1 || (args[0] ?? '').startsWith('--')) exitUsage('mq-add-guards-precheck.ts <branch>');
  // Anything but red never blocks queueing.
  const r = touchedGuards(args[0] ?? '');
  if (r.state === 'red') { console.error(r.refusal); process.exit(MQ_ADD_TOUCHED_GUARDS); }
}
