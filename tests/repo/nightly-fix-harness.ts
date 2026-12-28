import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach } from 'vitest';
import { fix, type FixDeps, type FixRun } from '../../tools/ci/nightly-fix';
import { MERGE_WT } from '../../tools/ci/nightly-fix-state';
import { finishStatus, pendingStatus } from '../../tools/ci/nightly-status';

export const SHA = 'c'.repeat(40);
export const BASE = 'a'.repeat(40);
export const MOVED = 'd'.repeat(40);
/** The merge commit M built in the detached merge worktree, and a tree id for the predicted/actual merge. */
export const MERGED = 'b'.repeat(40);
export const TREE = 'e'.repeat(40);
/** A merged diff that leaves the re-run spec, so the collateral full run is needed. */
export const WIDE = 'tests/e2e/menu.spec.ts\0src/game/x.ts\0';
export const NOON = (): Date => new Date(2026, 10, 20, 12, 0, 0);

export interface Scenario {
  claude?: Partial<FixRun>;
  /** The auth preflight's answer (default: ok). */
  preflight?: Partial<FixRun>;
  names?: string;
  /** Files `find` reports as written since the marker (ignored files included). */
  written?: string;
  diff?: string;
  mergedNames?: string;
  rerunCode?: number;
  /** 1-based index of the first re-run that is red (exit 1). */
  rerunRedFrom?: number;
  gate?: number;
  originMoves?: boolean;
  /** Verify rounds (1-based) whose same-spec run on the merged commit is red. */
  verifyRed?: number[];
  /** The repo checkout has tracked changes: integrateMain refuses. */
  dirtyMain?: boolean;
  headMoves?: boolean;
  commitCode?: number;
  failures?: number;
  env?: Record<string, string>;
  /** Titles that fail in the Nth full run (0-based); a run without an entry is all green. */
  fullReds?: string[][];
  /** Titles that are flaky (passed on retry) in every full run. */
  fullFlaky?: string[];
  /** Exit of the full run's submit and of its attach (default 0 and 0/1 by reds). */
  fullSubmit?: number;
  fullAttach?: number;
  /** Start of the fake clock (default noon); `sleep` advances it. */
  clock?: Date;
  /** Every claude call advances the fake clock by this many ms (the 07:00 stop tests). */
  claudeMs?: number;
  /** Each staged diff differs (a new change every round); without it every round leaves the same diff. */
  varyDiff?: boolean;
  /** Error message of a red per-spec re-run (its signature is compared round to round). */
  rerunError?: string;
  /** 1-based router re-run calls (verify runs count too) that are red. */
  rerunRedOn?: number[];
  /** Staged diff per claude round (cycled), instead of `diff`. */
  diffs?: string[];
  /** From the second claude call on the agent answers like this instead of `claude`. */
  claudeLater?: Partial<FixRun>;
  /** The per-spec re-run / gate:commit time out after the fake clock advanced by this many ms. */
  rerunTimeoutMs?: number;
  gateTimeoutMs?: number;
  /** From the second claude call on, the staged names are this (an empty diff). */
  namesLater?: string;
  /** Exit codes of the collect step's attach, one per try; the last repeats; a code of 1 writes a red result for `opens`. */
  collectCodes?: number[];
  /** Specs in the pre-fix nightly-results.json (all passed). */
  preSpecs?: number;
  /** Playwright stats of every full run. */
  fullStats?: Record<string, number>;
  /** The first kept-branch name already exists. */
  keptExists?: boolean;
  /** The classify retry: titles that pass on it (default none: every red is real) and its router exit (default 0 when all pass, else 1). */
  classifyPass?: string[];
  classifyExit?: number;
  /** The clock jumps here once the first full run was attached. */
  jumpAfterFull?: Date;
}

export let dir: string;
export let out: string;
export let calls: string[];
export let routeEnvs: Record<string, string | undefined>[] = [];
export let routeLog: { line: string; env: Record<string, string | undefined> }[] = [];
export let envs: Record<string, Record<string, string | undefined>>;
export let sleeps: number[];
export let clock: Date;
export let timeoutEnds: number[] = [];
export let classifies: string[] = [];
export const lockSeen: boolean[] = [];
let diffSeq = 0;
export const setClock = (d: Date): void => {
  clock = d;
};
export const resetCalls = (): void => {
  calls = [];
};

/** True for the job's merge worktree itself. The job runs these tests INSIDE that worktree, so a plain "path contains" matched every folder. */
export const inMergeWt = (cwd: string): boolean => cwd.endsWith(MERGE_WT);

/** Registers the per-test temp dir and call log; call inside a describe. */
export function useHarness(): void {
  beforeEach(() => {
    sleeps = [];
    clock = NOON();
    diffSeq = 0;
    timeoutEnds = [];
    mkdirSync(resolve('.scratch'), { recursive: true });
    // The name holds `nightly-fix-merge` as the real gate's path does (2026-12-27: that alone made a good fix fail its gate).
    dir = mkdtempSync(join(resolve('.scratch'), 'nightly-fix-merge-test-'));
    out = '';
    calls = [];
    classifies = [];
    envs = {};
    routeEnvs = [];
    routeLog = [];
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });
}

export const writeRed = (n = 1): void => {
  const failed = Array.from({ length: n }, (_, i) => ({ file: 'menu.spec.ts', title: i === 0 ? 'opens' : `opens ${String(i)}` }));
  const red = finishStatus(pendingStatus(SHA, 'raw-1', 's'), 1, { passed: 1, failed, flaky: [] }, [], new Date(2026, 10, 20, 6, 0, 0).toISOString(), 'PC');
  mkdirSync(join(dir, 'gate'), { recursive: true });
  writeFileSync(join(dir, 'gate', 'nightly-status.json'), JSON.stringify(red));
};
export const status = (): { state: string; pushed: boolean; blockers: string[]; results: { outcome: string; reason: string }[]; integrated?: boolean; mergeSha?: string; pushedSha?: string; mergedBranch?: string; keptBranch?: string } =>
  JSON.parse(readFileSync(join(dir, 'gate', 'nightly-fix-status.json'), 'utf8')) as ReturnType<typeof status>;
export const pushes = (): string[] => calls.filter((c) => /^git (?:-C \S+ )?push( |$)/.test(c));
export const claudeCalls = (): string[] => calls.filter((c) => c.startsWith('claude ') && !c.includes('reply ok') && !c.includes('--version'));

export const deps = (sc: Scenario = {}): FixDeps => {
  let originCalls = 0;
  let reruns = 0;
  let commits = 0;
  let fullRuns = 0;
  let collects = 0;
  let mainAt = BASE;
  return {
    env: sc.env ?? {},
    repo: join(dir, 'repo'),
    statusDir: join(dir, 'gate'),
    now: () => (sc.clock ? clock : NOON()),
    sleep: (ms) => {
      sleeps.push(ms);
      clock = new Date(clock.getTime() + ms);
    },
    run: (cmd, args, cwd, env, timeout) => {
      const line = [cmd, ...args].join(' ');
      calls.push(line);
      if (line.includes('e2e-route.ts')) { routeEnvs.push(env); routeLog.push({ line, env }); }
      if (cmd === 'claude' && args.includes('--version')) return { code: 0, stdout: '2.1.0 (Claude Code)', stderr: '' };
      if (cmd === 'claude' && args.includes('reply ok')) return { code: 0, stdout: 'ok', stderr: '', ...sc.preflight };
      if (timeout !== undefined && (cmd === 'claude' || line.includes('e2e-route.ts'))) timeoutEnds.push(clock.getTime() + timeout);
      const ok = (stdout = '', code = 0): FixRun => ({ code, stdout, stderr: '' });
      if (cmd === 'claude') {
        envs['claude'] = env;
        if (sc.claudeMs) clock = new Date(clock.getTime() + sc.claudeMs);
        return { ...ok('TRIAGE: {"verdict":"fixed","reason":"waits for the menu"}'), ...(sc.claudeLater && claudeCalls().length >= 2 ? sc.claudeLater : sc.claude) };
      }
      if (cmd === 'corepack' && line.includes('--pc-detach')) envs['detach'] = env;
      if (cmd === 'corepack' && line.includes('--pc-detach')) return ok(`queued raw-9 in cpu-full\n`, sc.fullSubmit ?? 0);
      if (cmd === 'corepack' && line.includes('--pc-cancel')) return ok();
      if (cmd === 'corepack' && line.includes('--pc-attach')) {
        if (line.includes('raw-9')) envs['attach'] = env;
        else lockSeen.push(existsSync(join(dir, 'gate', 'nightly-fix.lock')));
        const to = env['PLAYWRIGHT_JSON_OUTPUT_FILE'];
        const spec = (title: string, status: string, last: string) => ({ title, file: 'menu.spec.ts', tests: [{ status, results: [{ status: last, errors: [{ message: 'boom' }] }] }] });
        if (line.includes('raw-9')) {
          const reds = sc.fullReds?.[fullRuns] ?? [];
          fullRuns++;
          const specs = [spec('other passing', 'expected', 'passed'), ...reds.map((x) => spec(x, 'unexpected', 'failed')), ...(sc.fullFlaky ?? []).map((x) => spec(x, 'flaky', 'passed'))];
          if (to) writeFileSync(to, JSON.stringify({ stats: sc.fullStats ?? {}, suites: [{ file: 'menu.spec.ts', specs }] }));
          if (sc.jumpAfterFull && fullRuns === 1) clock = sc.jumpAfterFull;
          return ok('', sc.fullAttach ?? (reds.length ? 1 : 0));
        }
        const code = sc.collectCodes ? (sc.collectCodes[Math.min(collects, sc.collectCodes.length - 1)] ?? 0) : 0;
        collects++;
        if (to && code === 1) writeFileSync(to, JSON.stringify({ suites: [{ file: 'menu.spec.ts', specs: [spec('opens', 'unexpected', 'failed')] }] }));
        return ok('', code);
      }
      if (cmd === 'corepack' && line.includes('e2e-route.ts') && env['PLAYWRIGHT_JSON_OUTPUT_FILE']?.endsWith('nightly-fix-classify.json')) {
        classifies.push(line);
        const reds = Array.from({ length: sc.failures ?? 1 }, (_, i) => (i === 0 ? 'opens' : `opens ${String(i)}`));
        const pass = sc.classifyPass ?? [];
        const specs = reds.map((t) => ({ title: t, file: 'menu.spec.ts', tests: [{ status: pass.includes(t) ? 'expected' : 'unexpected', results: [{ status: pass.includes(t) ? 'passed' : 'failed' }] }] }));
        writeFileSync(env['PLAYWRIGHT_JSON_OUTPUT_FILE'], JSON.stringify({ suites: [{ file: 'menu.spec.ts', specs }] }));
        return ok('', sc.classifyExit ?? (reds.every((t) => pass.includes(t)) ? 0 : 1));
      }
      if (cmd === 'corepack' && line.includes('e2e-route.ts')) {
        reruns++;
        if (sc.rerunTimeoutMs && !env['PLAYWRIGHT_JSON_OUTPUT_FILE']?.includes('classify')) {
          clock = new Date(clock.getTime() + sc.rerunTimeoutMs);
          return { code: 1, stdout: '', stderr: '', timedOut: true };
        }
        envs['rerun'] = env;
        const vm = /nightly-fix-verify-(\d+)\.json$/.exec(env['PLAYWRIGHT_JSON_OUTPUT_FILE'] ?? '');
        const vRed = vm !== null && (sc.verifyRed ?? []).includes(Number(vm[1]));
        const code = sc.rerunCode ?? (vRed || (sc.rerunRedFrom !== undefined && reruns >= sc.rerunRedFrom) || (sc.rerunRedOn ?? []).includes(reruns) ? 1 : 0);
        if (vRed && env['PLAYWRIGHT_JSON_OUTPUT_FILE']) {
          const specs = [{ title: 'opens', file: 'menu.spec.ts', tests: [{ status: 'unexpected', results: [{ status: 'failed' }] }] }];
          writeFileSync(env['PLAYWRIGHT_JSON_OUTPUT_FILE'], JSON.stringify({ suites: [{ file: 'menu.spec.ts', specs }] }));
        }
        const to = env['PLAYWRIGHT_JSON_OUTPUT_FILE'];
        if (to && code === 1 && !vRed) {
          const specs = [{ title: 'opens', file: 'menu.spec.ts', tests: [{ status: 'unexpected', results: [{ status: 'failed', errors: [{ message: sc.rerunError ?? '' }] }] }] }];
          writeFileSync(to, JSON.stringify({ suites: [{ file: 'menu.spec.ts', specs }] }));
        }
        if (to && code === 0) {
          const specs = Array.from({ length: sc.failures ?? 1 }, (_, i) => ({ title: i === 0 ? 'opens' : `opens ${String(i)}`, file: 'menu.spec.ts', tests: [{ status: 'expected', results: [{ status: 'passed' }] }] }));
          writeFileSync(to, JSON.stringify({ suites: [{ file: 'menu.spec.ts', specs }] }));
        }
        return ok('', code);
      }
      if (cmd === 'corepack' && line.includes('gate:commit')) {
        envs['gate'] = env;
        if (sc.gateTimeoutMs) {
          clock = new Date(clock.getTime() + sc.gateTimeoutMs);
          return { code: 1, stdout: '', stderr: '', timedOut: true };
        }
        return ok('', sc.gate ?? 0);
      }
      if (cmd === 'find') return ok(sc.written ?? '');
      if (cmd !== 'git') return ok();
      const git = args[0] === '--no-optional-locks' ? args.slice(1) : args;
      switch (git[0]) {
        case 'rev-parse':
          if (git[1] === '--path-format=absolute') return ok(); // nightly-wt linked-worktree check (fake: no answer)
          if (git[1] === '--git-path') return ok(`.git/${git[2] ?? ''}\n`);
          if (git.some((a) => a.endsWith('^{tree}'))) return ok(`${TREE}\n`);
          if (git.includes('refs/heads/main')) return ok(`${mainAt}\n`);
          if (git.some((a) => a.startsWith('refs/heads/nightly-fix-merged/'))) return git.includes('-q') ? ok('', 1) : ok(`${MERGED}\n`);
          if (git[1] === 'origin/main') return ok(`${++originCalls > 1 && sc.originMoves ? MOVED : BASE}\n`);
          if (git[1] === 'HEAD' && inMergeWt(cwd)) return ok(`${MERGED}\n`);
          return ok(`${sc.headMoves && claudeCalls().length > 0 ? MOVED : BASE}\n`);
        case 'symbolic-ref':
          return ok('refs/heads/main\n');
        case 'worktree':
          return git[1] === 'list' ? ok(`worktree ${join(dir, 'repo')}\nHEAD ${BASE}\nbranch refs/heads/main\n`) : ok();
        case 'status':
          return ok(sc.dirtyMain && !inMergeWt(cwd) ? ' M src/x.ts\n' : '');
        case 'merge-tree':
          return ok(`${TREE}\n`);
        case 'merge-base': {
          // The pusher names the ref `origin/main`; the checks below use the full ref name.
          const ref = (x = ''): string => (x === 'origin/main' ? 'refs/remotes/origin/main' : x);
          const [g2, g3] = [ref(git[2]), ref(git[3])];
          // M is not yet in main or origin; main is in M; origin/main is in M unless it moved.
          if (g2 === MERGED && g3 === BASE) return ok('', 1);
          if (g2 === SHA && g3 === 'refs/remotes/origin/main') return ok('', 1); // the tested sha is not yet on origin (the pusher checks)
          if (g2 === MERGED && g3 === 'refs/remotes/origin/main') return ok('', 1);
          if (g2 === 'refs/remotes/origin/main' && g3 === MERGED && sc.originMoves) return ok('', 1);
          return ok();
        }
        case 'merge':
          if (git.includes('--ff-only')) mainAt = MERGED;
          return ok();
        case 'push':
          return ok();
        case 'diff':
          if (args.includes('--cached') && args.includes('--name-only')) return ok(sc.namesLater !== undefined && claudeCalls().length >= 2 ? sc.namesLater : (sc.names ?? 'tests/e2e/menu.spec.ts\0'));
          if (args.includes('--cached')) return ok(`${sc.diffs ? (sc.diffs[(claudeCalls().length - 1) % sc.diffs.length] ?? '') : (sc.diff ?? '+  await page.waitForSelector("#menu");\n')}${sc.varyDiff ? `+  tick(${String(++diffSeq)});\n` : ''}`);
          return ok(sc.mergedNames ?? 'tests/e2e/menu.spec.ts\0');
        case 'rev-list':
          if (args.some((a) => a === `origin/main..${SHA}`)) return ok('3\n'); // the tested commit is ahead of origin
          return ok(`${String(commits)}\n`);
        case 'branch':
          return ok(sc.keptExists && args[1] === '--list' && args[2] === 'nightly-fix-kept/2026-11-20' ? 'nightly-fix-kept/2026-11-20\n' : '');
        case 'grep':
          return ok('', 1);
        case 'commit':
          if ((sc.commitCode ?? 0) === 0 && args.includes('-m') && !args.includes('--no-ff') && !args.includes('--no-verify')) commits++;
          return ok('', sc.commitCode ?? 0);
        default:
          return ok();
      }
    },
    out: (s) => {
      out += s;
    },
    err: (s) => {
      out += s;
    },
  };
};
export const go = (sc: Scenario = {}): number => {
  writeRed(sc.failures);
  if (sc.preSpecs !== undefined) {
    const specs = Array.from({ length: sc.preSpecs }, (_, i) => ({ title: `pre ${String(i)}`, file: 'menu.spec.ts', tests: [{ status: 'expected', results: [{ status: 'passed' }] }] }));
    writeFileSync(join(dir, 'gate', 'nightly-results.json'), JSON.stringify({ stats: {}, suites: [{ file: 'menu.spec.ts', specs }] }));
  }
  if (sc.jumpAfterFull && !sc.clock) clock = new Date(2026, 10, 20, 2, 0, 0);
  if (sc.clock) clock = sc.clock;
  const startAt = sc.clock ?? (sc.jumpAfterFull ? new Date(2026, 10, 20, 2, 0, 0) : undefined);
  return fix(deps({ ...sc, clock: startAt ?? sc.clock }), false, startAt ? { startMs: startAt.getTime() } : {});
};
export const fullRunCalls = (): string[] => calls.filter((c) => c.includes('--pc-detach'));
export const kept = (): boolean => calls.some((c) => c.startsWith('git branch nightly-fix-kept/2026-11-20 nightly-fix/2026-11-20'));

