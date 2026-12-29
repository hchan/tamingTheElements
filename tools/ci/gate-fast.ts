/**
 * `pnpm gate:fast [--base <ref>]`: the per-merge check (owner, 2026-11-21). Lint of the changed files, typecheck, depcruise,
 * the dom project and the core tests affected by the change (`vitest --changed <base>`, default HEAD~1) and, when any changed path is outside src/, the whole repo project (pin tests read files by path). It stamps a green run per (tree, base tree) and skips an identical rerun (gate-cache.ts, `--force` bypasses); it writes no
 * gate:commit stamp: the full `gate:commit` (all tests, legacy, build, size) runs nightly before the 02:00 push job, which keeps its own
 * `gate:commit` on main. Docs/TESTING.md "Fast gate".
 */
import { registerBgjob } from './e2e-bgjob';
import { usageExit } from './flag-arg';
import { changedFiles, parseBase as parseBaseShared } from './changed-files';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { cpus, loadavg } from 'node:os';
import { checkPcDown, realDownDeps } from './gate-pc-down';
import { isLinkedWorktree, realPcDeps, remoteConfigured, repoRoot, runOnPc, wantPc } from './gate-pc';
import { noLaptopGatesOn } from './merge-queue-pure';
import { execFileSync } from 'node:child_process';
import { redBlock } from './gate-red';
import { writeStamp } from './gate-git';
import { buildGateSummary, crashLine } from './gate-pure';
import { redDetailFromReport, writeGateResult } from './gate-result';
import { EXIT_GATE_STALE_BASE, checkStaleBase } from './gate-stale-base';
import { DOCS_ONLY_ENV, DOCS_ONLY_TESTS, IDEAS_PIN_TESTS } from './gate-docs-only';
import { GATE_FAST_LOG, gateFastLogText } from './gate-fast-log';
import { cacheDisabled, hitLine, lookup, makeCtx, record } from './gate-cache';

const LINTABLE = /\.(ts|tsx|mts|cjs|js|mjs)$/;
/** Changed paths worth linting: existing source files only; a config change means lint everything (undefined). */
export function fastLintFiles(changed: readonly string[], exists: (p: string) => boolean): string[] | undefined {
  if (changed.some((p) => /^(eslint\.config|tsconfig|package\.json|pnpm-lock)/.test(p))) return undefined;
  return changed.filter((p) => LINTABLE.test(p) && exists(p));
}

/** The repo project holds pin tests that read files by path (docs, tools, assets, fixtures), which `--changed` cannot trace, so any change outside src/ runs it in full (owner, 2026-11-24). */
export function repoNeedsFull(changed: readonly string[]): boolean {
  return changed.some((p) => !p.startsWith('src/'));
}

/** Pin tests of the ideas/ tree; run first (and by name) whenever a file under ideas/ changed, so a dangling link or a bad status line fails fast. */
export const IDEAS_TESTS = IDEAS_PIN_TESTS;
export function ideasChanged(changed: readonly string[]): boolean {
  return changed.some((p) => p.startsWith('ideas/'));
}

/** The list-completeness pin for IDEAS_PIN_TESTS. A diff that adds or renames an ideas-*, docs-idea* or known-red-ideas-exist test must run it by name, so an unlisted new pin test fails in the builder's gate, not in the merge. */
export const IDEAS_PINS_LIST_TEST = 'tests/repo/gate-fast-ideas-pins.test.ts';
const IDEAS_PIN_FILE = /^tests\/repo\/(ideas-[^/]+|docs-idea[^/]+|known-red-ideas-exist)\.test\.ts$/;
export function ideasPinTestAdded(changed: readonly string[]): boolean {
  return changed.some((p) => IDEAS_PIN_FILE.test(p));
}

/** Fast whole-repo ratchet and guard tests (measured 2026-12-17: about 0.2-0.6 s each, about 3 s together). `--changed` cannot trace them, so a gate:commit on the PC failed on two of them that gate:fast skipped; they always run by name (gate-fast-always-run-ratchets). */
export const RATCHET_TESTS = [
  'tests/repo/argv-unknown-flag-ratchet.test.ts',
  'tests/repo/no-tmpdir-in-tests.test.ts',
  'tests/repo/axe-ratchet.test.ts',
  'tests/repo/merge-queue-e2e-idea-paths-ratchet.test.ts',
  'tests/repo/merge-queue-e2e-scan-ratchets.test.ts',
  'tests/repo/merge-queue-skip-ideas-ratchet.test.ts',
  'tests/repo/merge-queue-untracked-ratchet.test.ts',
] as const;

/** Tree-wide pin tests that read the whole tree (REPO-MAP, size budgets, banned words, team-block alias, ideas queue). `--changed` cannot trace them, so a src-only change would skip them; the full repo project takes about 349 s (measured 2026-12-01), so these always run by name (efficiency-2026-11-23 item 3). */
export const PIN_TESTS = [
  'tests/repo/repo-map.test.ts',
  'tests/repo/file-size.test.ts',
  'tests/repo/test-file-size.test.ts',
  'tests/repo/css-size.test.ts',
  'tests/repo/no-banned-words.test.ts',
  'tests/repo/no-team-block-alias.test.ts',
  'tests/repo/no-dom-imports-in-tests.test.ts',
  'tests/repo/no-host-literals.test.ts',
  'tests/repo/no-stray-backup-files.test.ts',
  'tests/repo/lint-targets.test.ts',
  ...RATCHET_TESTS,
  ...IDEAS_TESTS,
] as const;

/** Whole-tree guard that a new src/game or src/ui module has a production importer; `--changed` cannot see it (a module imported only by its own test is "unaffected"), so it runs by name whenever the diff touches those dirs (about 2 s). */
export const MODULE_GUARD_TESTS = ['tests/repo/no-orphan-game-modules.test.ts'] as const;
export const moduleGuardNeeded = (changed: readonly string[]): boolean =>
  changed.some((p) => p.startsWith('src/game/') || p.startsWith('src/ui/'));

/** Child env of gate:fast: vitest workers always capped at max(2, cores/4) (not only under load, so five builders finishing together stay under the load cap); an explicit VITEST_MAX_WORKERS wins. */
export function fastEnv(env: NodeJS.ProcessEnv = process.env, cores: number = cpus().length): NodeJS.ProcessEnv {
  return env['VITEST_MAX_WORKERS'] ? env : { ...env, VITEST_MAX_WORKERS: String(Math.max(2, Math.floor(cores / 4))) };
}

/** The flags gate-fast.ts and gate-pc.ts read; anything else is a typo and exits 2 with a usage line (gate-fast-entry.ts checks it too, before any slot wait). */
export function gateFastArgsExit(argv: readonly string[], script = 'gate-fast.ts'): 2 | undefined {
  return usageExit(argv, `usage: tsx tools/ci/${script} [--base <ref>] [--force] [--pc | --mac]`, ['--force', '--pc', '--mac'], ['--base']);
}

export const parseBase = (argv: readonly string[]): string => parseBaseShared(argv, 'HEAD~1');

export interface FastStep {
  name: string;
  args: string[];
}
export interface FastPlan {
  /** lint, typecheck, depcruise: independent, run together. */
  parallel: FastStep[];
  /** vitest runs: one after another so the machine never hosts several worker pools at once. */
  chain: FastStep[];
}

/** Pure plan of the per-merge check; `lint` is the result of fastLintFiles. */
export function planSteps(changed: readonly string[], base = 'HEAD~1', lint: string[] | undefined = fastLintFiles(changed, existsSync)): FastPlan {
  const parallel: FastStep[] = [];
  if (lint === undefined) parallel.push({ name: 'lint', args: ['lint'] });
  else if (lint.length) parallel.push({ name: 'lint', args: ['exec', 'eslint', '--cache', '--cache-strategy', 'content', '--cache-location', '.scratch/eslintcache', ...lint] });
  parallel.push({ name: 'typecheck', args: ['typecheck'] }, { name: 'depcruise', args: ['depcruise'] });
  const chain: FastStep[] = [{ name: 'test:dom', args: ['exec', 'vitest', 'run', '--project', 'dom'] }];
  if (ideasChanged(changed)) chain.push({ name: 'test:ideas', args: ['exec', 'vitest', 'run', '--project', 'repo', ...IDEAS_TESTS] });
  if (ideasPinTestAdded(changed)) chain.push({ name: 'test:ideas-pins', args: ['exec', 'vitest', 'run', '--project', 'repo', IDEAS_PINS_LIST_TEST] });
  if (repoNeedsFull(changed)) {
    chain.push(
      { name: 'test:core', args: ['exec', 'vitest', 'run', '--project', 'core', '--changed', base, '--passWithNoTests'] },
      { name: 'test:repo', args: ['exec', 'vitest', 'run', '--project', 'repo'] },
    );
  } else {
    chain.push({ name: 'test:pins', args: ['exec', 'vitest', 'run', '--project', 'repo', ...PIN_TESTS, ...(moduleGuardNeeded(changed) ? MODULE_GUARD_TESTS : [])] });
    chain.push({ name: 'test:changed', args: ['exec', 'vitest', 'run', '--project', 'core', '--project', 'repo', '--changed', base, '--passWithNoTests'] });
  }
  return { parallel, chain };
}

type Result = { name: string; code: number; sec: number; out: string };
const run = (step: FastStep, env: NodeJS.ProcessEnv): Promise<Result> =>
  new Promise((res) => {
    const t0 = performance.now();
    const c = spawn('corepack', ['pnpm', ...step.args], { stdio: ['ignore', 'pipe', 'pipe'], env });
    const chunks: Buffer[] = [];
    c.stdout.on('data', (d: Buffer) => chunks.push(d));
    c.stderr.on('data', (d: Buffer) => chunks.push(d));
    c.on('close', (code, signal) => {
      if (signal) chunks.push(Buffer.from(`\ngate: ${step.name} killed by ${signal}\n`));
      res({ name: step.name, code: code ?? 1, sec: Math.round((performance.now() - t0) / 1000), out: Buffer.concat(chunks).toString() });
    });
  });

/** The printed block of a red step: its last 40 lines and, when it died without a finding, the line that says why. */
export function withCrashLine(r: { name: string; code: number; out: string }): string {
  const died = crashLine(r.name, r.out, r.code);
  return `--- ${r.name} ---\n${r.out.split('\n').slice(-40).join('\n')}${died ? `\n${died}` : ''}`;
}

/** Exit code of a skipped gate:fast: nothing was checked, so it is neither pass (0) nor fail (1). */
export const EXIT_NOT_VERIFIED = 3;
/** Pure: what a builder-worktree skip (no-laptop-gates) prints and exits with; a skip must never look green. */
export const skipVerdict = (): { line: string; code: number } => ({
  line: 'NOT VERIFIED: gate:fast skipped in a builder worktree (no-laptop-gates on); merge:queue runs the cheap check; run `corepack pnpm gate:builder-lite` instead (typecheck, depcruise, eslint and vitest of changed files) UNLESS you are about to run `check:builder --pc-only`: it runs the same checks on the PC, so skip lite (no cpu-slot wait) and run only `corepack pnpm typecheck`',
  code: EXIT_NOT_VERIFIED,
});

/**
 * Pure: a builder worktree lives under `.claude/worktrees/`. Other linked worktrees (the nightly push's `.scratch/nightly-wt`, whose
 * stale-target retry pushes only on a real gate:fast pass) must run the gate, never get the NOT VERIFIED skip (2026-12-11).
 */
export const isBuilderWorktree = (root: string): boolean => /[\\/]\.claude[\\/]worktrees[\\/]/.test(`${root.replace(/[\\/]+$/, '')}/`);

/** Pure: the single skip decision (builder worktree and no-laptop-gates on); the entry runs it before any cpu-slot wait. */
export const shouldSkipBuilder = (d: { linked: boolean; root: string; noLaptopGates: () => boolean }): boolean =>
  d.linked && isBuilderWorktree(d.root) && d.noLaptopGates();

/** The skip decision against the real repo. */
export const builderSkipNow = (): boolean =>
  shouldSkipBuilder({
    linked: isLinkedWorktree(repoRoot()),
    root: repoRoot(),
    noLaptopGates: () => noLaptopGatesOn(dirname(resolve(execFileSync('git', ['rev-parse', '--git-common-dir'], { encoding: 'utf8' }).trim()))),
  });

/** Set when a builder-worktree run is skipped (no-laptop-gates): no gate result is written for it. */
let skipped = false;

async function main(): Promise<number> {
  const stale = checkStaleBase(process.cwd());
  if (stale.message) console.log(stale.message);
  if (stale.refuse) return EXIT_GATE_STALE_BASE;
  const base = parseBase(process.argv.slice(2));
  const ctx = cacheDisabled(process.argv.slice(2), process.env) ? undefined : makeCtx(process.cwd(), base);
  const hit = ctx && lookup(ctx, 'fast');
  if (hit) {
    console.log(hitLine('gate:fast', hit));
    return 0;
  }
  const linked = isLinkedWorktree(repoRoot());
  if (builderSkipNow()) {
    const v = skipVerdict();
    console.log(v.line);
    skipped = true;
    return v.code;
  }
  if (wantPc(process.argv.slice(2), process.env, loadavg()[0] ?? 0, cpus().length, remoteConfigured(repoRoot()), { linked })) {
    const dd = realDownDeps(repoRoot());
    const down = dd ? await checkPcDown(dd) : undefined;
    if (down) {
      console.log(down.line);
      return down.code;
    }
    const rc = await runOnPc(realPcDeps(repoRoot()));
    if (rc !== undefined) return rc;
  }
  const changed = changedFiles(base);
  const plan: FastPlan = process.env[DOCS_ONLY_ENV] === '1'
    ? { parallel: [], chain: [{ name: 'test:docs', args: ['exec', 'vitest', 'run', '--project', 'repo', ...DOCS_ONLY_TESTS] }] }
    : planSteps(changed, base);
  const nocap = process.env['TTE_GATE_FAST_NOCAP'] === '1';
  const env = nocap ? process.env : fastEnv();
  const serial = async (): Promise<Result[]> => {
    const out: Result[] = [];
    for (const s of plan.chain) out.push(await run(s, env));
    return out;
  };
  const [par, chain] = await Promise.all([
    Promise.all(plan.parallel.map((s) => run(s, env))),
    nocap ? Promise.all(plan.chain.map((s) => run(s, env))) : serial(),
  ]);
  const results = [...par, ...chain];
  let bad = 0;
  process.stdout.write(redBlock(results.filter((r) => r.code !== 0)));
  for (const r of results) {
    if (r.code !== 0) {
      bad++;
      console.log(withCrashLine(r));
    }
    console.log(`  ${r.code === 0 ? 'ok  ' : 'FAIL'} ${r.name.padEnd(13)} ${r.sec} s`);
  }
  if (ctx && !bad) record(ctx, 'fast');
  try {
    // per-file evidence for the PC hourly job (pc-gate collects it); never changes the result
    const tails: Record<string, string> = {};
    for (const r of results) tails[r.name] = r.out.split('\n').slice(-400).join('\n');
    const outputs = Object.fromEntries(results.map((r) => [r.name, r.out]));
    writeStamp(process.cwd(), 'gate-summary.json', buildGateSummary({ results, tails, outputs, totalSec: 0, head: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(), finishedAt: new Date().toISOString() }));
  } catch { /* evidence only */ }
  console.log(`gate:fast (changed vs ${base}): ${bad ? 'FAIL' : 'pass'}; full gate:commit runs nightly`);
  return bad ? 1 : 0;
}

if (process.argv[1]?.endsWith('gate-fast.ts')) {
  const badArgs = gateFastArgsExit(process.argv.slice(2));
  if (badArgs) process.exit(badArgs);
}
if (process.argv[1]?.endsWith('gate-fast.ts')) {
  // A builder waiting on its gate counts as running for the stop hook (stop-agent-pool.sh).
  process.on('exit', registerBgjob(process.cwd(), process.pid, process.env, 'gate'));
}
if (process.argv[1]?.endsWith('gate-fast.ts')) {
  const startedMs = Date.now();
  // tee stdout into .scratch/gate-fast.log (overwritten per run, final line has the exit code)
  let captured = '';
  const realWrite = process.stdout.write.bind(process.stdout) as (...a: unknown[]) => boolean;
  process.stdout.write = ((chunk: unknown, ...rest: unknown[]): boolean => {
    captured += typeof chunk === 'string' ? chunk : Buffer.from(chunk as Uint8Array).toString();
    return realWrite(chunk, ...rest);
  }) as typeof process.stdout.write;
  void main().then((c) => {
    try {
      mkdirSync(resolve(process.cwd(), '.scratch'), { recursive: true });
      writeFileSync(resolve(process.cwd(), GATE_FAST_LOG), gateFastLogText(captured, c));
    } catch { /* evidence only */ }
    if (!skipped) writeGateResult(process.cwd(), 'fast', c, startedMs, c !== 0 ? redDetailFromReport(captured) : undefined);
    process.exit(c);
  });
}
