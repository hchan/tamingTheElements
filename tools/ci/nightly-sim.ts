/**
 * Nightly chain rehearsal (`corepack pnpm exec tsx tools/ci/nightly-sim.ts <setup|run|schedule>`), never touching origin:
 *   setup [--src <repo>]        a scratch bare repo plus a scratch clone of local main under <repo>/.scratch/nightly-sim/ (TTE_NIGHTLY_SIM_ROOT
 *                               overrides; setup only deletes an absent, empty or marker-bearing root); the clone's origin is the scratch bare repo, whose main starts one commit behind.
 *   run <clean|red|gate-red> [--stage s] the real stages against the clone: precheck (23:00), push (02:00, `pushCleanNight`), diagnose (05:00
 *                               `diagnose`), fix (the fix loop in dry-run form). `red` commits one failing test in the CLONE and records a
 *                               new red; `gate-red` keeps e2e green but commits `tests/sim-injected-gate-red.mjs` (exit 1) so the stubbed 02:00 gate:commit fails. Prints a stage table, writes report-<scenario>.json next to the clone.
 *   schedule                    prints three one-time cron expressions (not installed; the coordinator CronCreates them).
 * The real job has no scratch-remote mode and gains none: the sim calls the same library function with deps pointing at the clone, and its
 * `run` wrapper allows `git push` only when `guardRemote` passes (env TTE_NIGHTLY_SIM_REMOTE equals the clone's origin, which is the scratch
 * bare repo and not the source repo's origin). gh, installs and the heavy `gate:commit` are stubbed (the stub runs the clone's injected sim
 * test). No URL or host is printed. Tests: tests/repo/nightly-sim.test.ts.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { claudeCheckStep, fixDryRunStep } from './nightly-collect-precheck';
import { diagnose, type StatusLite } from './nightly-diagnose';
import { fix } from './nightly-fix';
import type { FixDeps } from './nightly-fix-types';
import { gateLogPath, pushCleanNight, pushRoute, readPushStatus, recordEarlyExit } from './nightly-push';
import { osLocalMinutes } from './os-local-clock';
import { osOffsetMin, shiftLocal } from './pc-gate-logic';
import { steppedClock } from './pusher';
import type { NightlyStatus } from './nightly-status';

export type Scenario = 'clean' | 'red' | 'gate-red';
export type Verdict = 'held' | 'broke' | 'not-reached';
export interface StageResult { readonly stage: string; readonly verdict: Verdict; readonly evidence: string }
export interface SimReport {
  readonly scenario: Scenario;
  readonly remoteBefore: string;
  readonly remoteAfter: string;
  readonly gateMachine: string;
  readonly readsPcGate: Readonly<Record<string, boolean>>;
  readonly stages: readonly StageResult[];
}

const REPO_ROOT = resolve(import.meta.dirname, '../..');
export const SIM_MARKER = '.nightly-sim-root';
export const simRoot = (env: Readonly<Record<string, string | undefined>> = process.env, repoRoot: string = REPO_ROOT): string => env['TTE_NIGHTLY_SIM_ROOT'] || join(repoRoot, '.scratch', 'nightly-sim');

/** Throws unless `root` may be wiped: absent, empty or carrying the setup marker; never `/`, the home dir, the repo root or an ancestor of it. */
export function assertWipeable(root: string, repoRoot: string = REPO_ROOT): void {
  const r = resolve(root);
  const repo = resolve(repoRoot);
  const isAncestor = (a: string, b: string): boolean => b === a || b.startsWith(a.endsWith(sep) ? a : a + sep);
  if (r === resolve('/') || r === resolve(homedir()) || isAncestor(r, repo)) throw new Error('nightly-sim: refusing to use this scratch root (filesystem root, home, or the repo or one of its ancestors)');
  if (existsSync(r) && readdirSync(r).length > 0 && !existsSync(join(r, SIM_MARKER))) throw new Error(`nightly-sim: refusing to delete a non-empty directory without ${SIM_MARKER}`);
}
const STAGES = ['precheck', 'push', 'diagnose', 'fix'] as const;
const PC_GATE = /pc[-:]gate/i;

const git = (cwd: string, ...args: string[]): { code: number; out: string } => {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', env });
  return { code: r.status ?? 1, out: (r.stdout ?? '').trim() };
};

/** Throws unless the clone's origin is the scratch bare repo: not the source repo's origin, and named by TTE_NIGHTLY_SIM_REMOTE. Messages carry no URL. */
export function guardRemote(cloneOrigin: string, realOrigin: string | undefined, env: Readonly<Record<string, string | undefined>>): void {
  const norm = (u: string): string => resolve(u.trim()).replace(/\/+$/, '');
  if (!cloneOrigin.trim()) throw new Error('nightly-sim: the scratch clone has no origin; refusing');
  if (realOrigin && (cloneOrigin.trim() === realOrigin.trim() || norm(cloneOrigin) === norm(realOrigin))) throw new Error('nightly-sim: the scratch origin equals the real origin; refusing');
  const allowed = env['TTE_NIGHTLY_SIM_REMOTE'];
  if (!allowed || norm(allowed) !== norm(cloneOrigin)) throw new Error('nightly-sim: TTE_NIGHTLY_SIM_REMOTE is unset or is not the scratch origin; refusing to push');
}

/** Scratch bare repo (main one commit behind) and a clone of `src` main whose origin is that bare repo. */
export function setup(root: string, src: string, repoRoot: string = REPO_ROOT): void {
  assertWipeable(root, repoRoot);
  rmSync(root, { recursive: true, force: true });
  mkdirSync(root, { recursive: true });
  writeFileSync(join(root, SIM_MARKER), 'written by tools/ci/nightly-sim.ts setup; safe to wipe\n');
  const bare = join(root, 'origin.git');
  const clone = join(root, 'clone');
  const must = (r: { code: number; out: string }, what: string): void => { if (r.code !== 0) throw new Error(`nightly-sim: setup step failed: ${what}`); };
  must(git(root, 'clone', '--bare', '--quiet', src, bare), 'bare clone');
  must(git(bare, 'update-ref', 'refs/heads/main', 'main~1'), 'rewind scratch bare main');
  must(git(root, 'clone', '--quiet', '--branch', 'main', bare, clone), 'clone');
  must(git(clone, 'fetch', '--quiet', src, 'main'), 'fetch source main');
  must(git(clone, 'merge', '--quiet', '--ff-only', 'FETCH_HEAD'), 'fast-forward clone to source main');
  must(git(clone, 'config', 'user.email', 'nightly-sim.invalid'), 'config');
  must(git(clone, 'config', 'user.name', 'nightly-sim'), 'config');
}

const realOriginOf = (src: string): string | undefined => { const r = git(src, 'remote', 'get-url', 'origin'); return r.code === 0 ? r.out : undefined; };

/** Where gate:commit is placed by tools/ci/offload-routes.json (the machine the nightly gate is meant to use). */
export function gatePlacement(repo: string): string {
  try {
    const j = JSON.parse(readFileSync(join(repo, 'tools/ci/offload-routes.json'), 'utf8')) as { routes: { job: string; placement: string }[] };
    return j.routes.find((r) => r.job === 'gate:commit')?.placement ?? 'unknown';
  } catch { return 'unknown'; }
}

/** Per stage-source file: does it mention pc:gate / pc-gate at all? (the known gap: the nightly gate runs on the Mac while the PC gate can freeze). */
export function readsPcGate(toolsDir: string): Record<string, boolean> {
  const files = ['nightly-push.ts', 'nightly-collect-precheck.ts', 'nightly-diagnose.ts', 'nightly-diagnose-slot.ts', 'nightly-fix.ts', 'nightly-fix-loop.ts', 'nightly-fix-prep.ts'];
  return Object.fromEntries(files.map((f) => [f, existsSync(join(toolsDir, f)) && PC_GATE.test(readFileSync(join(toolsDir, f), 'utf8'))]));
}

const simStatus = (scenario: Scenario, sha: string, at: string): NightlyStatus => {
  const green = scenario !== 'red'; // gate-red: the e2e run is green, only the gate fails
  const failed = green ? [] : [{ file: 'tests/sim-injected.test.mjs', title: 'sim injected failure' }];
  return { schema: 1, state: green ? 'pass' : 'red', sha, rawId: 'sim', startedAt: at, finishedAt: at, exit: green ? 0 : 1, ranOn: 'sim-scratch', failed, flaky: [], unrecorded: failed, reason: green ? 'sim green' : 'sim injected red' };
};

const INJECTED: Readonly<Partial<Record<Scenario, string>>> = { red: 'sim-injected.test.mjs', 'gate-red': 'sim-injected-gate-red.mjs' };

/** Commits the scenario's failing test in the scratch clone (red, gate-red); the stub gate runs `tests/sim-injected*.mjs`. */
function injectFailure(clone: string, scenario: Scenario): void {
  const name = INJECTED[scenario];
  if (!name || existsSync(join(clone, 'tests', name))) return;
  mkdirSync(join(clone, 'tests'), { recursive: true });
  writeFileSync(join(clone, 'tests', name), 'process.exit(1); // sim: deliberately failing test (scratch clone only)\n');
  git(clone, 'add', `tests/${name}`);
  git(clone, 'commit', '--quiet', '-m', 'sim: inject failing test');
}

/** The gate-red push expectations: blocker text, gateTail, gate log file. Returns the problems found (empty when all hold). */
export function gateRedProblems(ps: { blockers?: readonly string[]; gateTail?: readonly string[] } | undefined, statusDir: string): string[] {
  const out: string[] = [];
  if (!(ps?.blockers ?? []).includes('gate:commit failed on the tested commit')) out.push('blocker "gate:commit failed on the tested commit" missing');
  if (!(ps?.gateTail ?? []).length) out.push('gateTail missing');
  if (!existsSync(gateLogPath(statusDir))) out.push('nightly-push-gate.log missing');
  return out;
}

/** gate-red seeds a frozen PC-red verdict for the tested sha; expected: the push status carries label agree-red with freeze on (read-only note, nothing blocked by it). */
export function seedPcGate(statusDir: string, sha: string, at: string): void {
  writeFileSync(join(statusDir, 'pc-gate-status.json'), `${JSON.stringify({ state: 'red', sha, updatedAt: at, failed: ['sim-injected-gate-red'], freeze: { on: true, reason: 'sim freeze' } })}\n`);
}

/** Problems with the push status pc gate note (empty when it names agree-red, the frozen gate and the failing item). */
export function pcNoteProblems(ps: { pcGate?: { label?: string; freeze?: { on?: boolean }; failing?: readonly string[] } } | undefined): string[] {
  const n = ps?.pcGate;
  const out: string[] = [];
  if (n?.label !== 'agree-red') out.push(`pc gate label ${n?.label ?? 'missing'}, expected agree-red`);
  if (n?.freeze?.on !== true) out.push('pc gate freeze not reported');
  if (!(n?.failing ?? []).includes('sim-injected-gate-red')) out.push('pc gate failing item missing');
  return out;
}

interface Ctx { readonly clone: string; readonly statusDir: string; readonly env: Record<string, string>; readonly sim: Date; readonly pushes: string[][]; readonly stubbed: string[] }

function simDeps(c: Ctx, repoRoot: string, out: string[]): FixDeps & { sleepSync: (ms: number) => void } {
  const run: FixDeps['run'] = (cmd, args, cwd) => {
    const line = `${cmd} ${args.join(' ')}`;
    if (cmd === 'git' && args.includes('push')) {
      guardRemote(git(c.clone, 'remote', 'get-url', 'origin').out, realOriginOf(repoRoot), c.env);
      if (cwd !== c.clone || args[0] !== 'push' || args[1] !== 'origin') throw new Error('nightly-sim: only `git push origin <sha>:main` from the scratch clone may run');
      c.pushes.push([...args]);
      const r = git(cwd, ...args);
      return { code: r.code, stdout: r.out, stderr: '' };
    }
    if (cmd === 'git') { const r = git(cwd, ...args); return { code: r.code, stdout: r.out, stderr: '' }; }
    if (line.includes('gate:commit')) {
      c.stubbed.push('gate:commit (stub: runs the clone\'s injected sim tests only)');
      const tests = existsSync(join(cwd, 'tests')) ? readdirSync(join(cwd, 'tests')).filter((f) => /^sim-injected.*\.mjs$/.test(f)) : [];
      for (const t of tests) if (spawnSync(process.execPath, [join(cwd, 'tests', t)]).status !== 0) return { code: 1, stdout: `sim test ${t} failed`, stderr: '' };
      return { code: 0, stdout: 'sim gate ok', stderr: '' };
    }
    c.stubbed.push(line);
    return { code: 0, stdout: 'stubbed by nightly-sim', stderr: '' };
  };
  const clock = steppedClock(c.sim);
  return { env: c.env, repo: c.clone, statusDir: c.statusDir, now: clock.now, sleepSync: clock.sleepSync, run, sleep: () => undefined, out: (s) => out.push(s), err: (s) => out.push(s) };
}

/** Runs the chosen stages; returns the report. Assumes `setup` ran. */
export function runScenario(root: string, scenario: Scenario, repoRoot: string, only?: string, env: Record<string, string | undefined> = process.env): SimReport {
  const clone = join(root, 'clone');
  const bare = join(root, 'origin.git');
  const statusDir = join(clone, '.git', 'tte-gate');
  const sim = new Date();
  sim.setHours(2, 0, 0, 0);
  injectFailure(clone, scenario);
  const sha = git(clone, 'rev-parse', 'HEAD').out;
  const head = (): string => git(bare, 'rev-parse', 'main').out;
  const remoteBefore = head();
  mkdirSync(statusDir, { recursive: true });
  writeFileSync(join(statusDir, 'nightly-status.json'), `${JSON.stringify(simStatus(scenario, sha, sim.toISOString()), null, 2)}\n`);
  if (scenario === 'gate-red') seedPcGate(statusDir, sha, sim.toISOString());
  const simEnv: Record<string, string> = { ...Object.fromEntries(Object.entries(env).filter(([k, v]) => v !== undefined && !/^(GIT_.*|CI|TTE_E2E_LOCAL|TTE_ALLOW_MAC_E2E)$/.test(k)) as [string, string][]) };
  const c: Ctx = { clone, statusDir, env: simEnv, sim, pushes: [], stubbed: [] };
  const log: string[] = [];
  const d = simDeps(c, repoRoot, log);
  const st = simStatus(scenario, sha, sim.toISOString());
  const stages: StageResult[] = [];
  const want = (s: string): boolean => !only || only === s;
  const attempt = (stage: string, f: () => StageResult): void => {
    if (!want(stage)) return;
    try { stages.push(f()); } catch (e) { stages.push({ stage, verdict: 'broke', evidence: `threw: ${(e instanceof Error ? e.message : String(e)).slice(0, 200)}` }); }
  };
  attempt('precheck', () => {
    const blockers = [...claudeCheckStep(d), ...fixDryRunStep(d)];
    return { stage: 'precheck', verdict: blockers.length === 0 ? 'held' : 'broke', evidence: `blockers ${String(blockers.length)}; commands stubbed (not executed): ${String(c.stubbed.length)}; precheck gate:commit run: no (the precheck only runs claude-check and fix dry-run)` };
  });
  attempt('push', () => {
    const route = pushRoute({ st, usable: true });
    let code = 0;
    if (route === 'clean') code = pushCleanNight(d, st, sim.getTime());
    else recordEarlyExit(d, sha, 'sim: new red, no clean run to push', '1970-01-01T00:00:00.000Z');
    const ps = readPushStatus(statusDir);
    const advanced = head() === sha;
    const problems = scenario === 'gate-red' ? [...gateRedProblems(ps, statusDir), ...pcNoteProblems(ps)] : [];
    const ok = scenario === 'clean' ? advanced && ps?.pushed === true : !advanced && ps?.pushed === false && problems.length === 0;
    return { stage: 'push', verdict: ok ? 'held' : 'broke', evidence: `route ${route}; exit ${String(code)}; remote head ${remoteBefore.slice(0, 7)} -> ${head().slice(0, 7)}; pushes ${String(c.pushes.length)}; reason: ${ps?.reason ?? 'none'}${problems.length ? `; PROBLEMS: ${problems.join(', ')}` : ''}` };
  });
  attempt('diagnose', () => {
    const lite = (f: string): StatusLite | undefined => { try { return JSON.parse(readFileSync(join(statusDir, f), 'utf8')) as StatusLite; } catch { return undefined; } };
    const push = lite('nightly-push-status.json');
    const morning = new Date(sim);
    morning.setHours(5, 30, 0, 0);
    const dx = diagnose({ now: morning, ...(push ? { push } : {}), mainAhead: Number(git(clone, 'rev-list', '--count', 'origin/main..main').out) > 0, logPath: 'sim' });
    const want20 = scenario !== 'clean';
    const gateLines = dx.brief.split('\n').filter((l) => l.trim().startsWith('gate: ')).length;
    const pcLines = dx.brief.split('\n').filter((l) => l.includes('pc gate note: agree-red')).length;
    const okGate = scenario !== 'gate-red' || (gateLines > 0 && pcLines > 0);
    return { stage: 'diagnose', verdict: dx.needsFix === want20 && okGate ? 'held' : 'broke', evidence: `gate lines ${String(gateLines)}; pc note lines ${String(pcLines)}; ` + `needsFix ${String(dx.needsFix)} (exit ${dx.needsFix ? '20' : '0'}); expected ${want20 ? '20' : '0'}; cause: ${dx.cause || 'none'}` };
  });
  attempt('fix', () => {
    const n0 = log.length;
    const rc = fix(d, true, { startMs: sim.getTime() });
    return { stage: 'fix', verdict: rc === 0 ? 'held' : 'broke', evidence: `dry-run exit ${String(rc)}; stubbed commands: ${String(c.stubbed.length)}; first output: ${log.slice(n0).join('').split('\n').find((l) => l.trim()) ?? 'none'}` };
  });
  // A stage that was not asked for, or never ran, is reported as not reached.
  const done = new Set(stages.map((s) => s.stage));
  for (const s of STAGES) if (!done.has(s)) stages.push({ stage: s, verdict: 'not-reached', evidence: only ? `only --stage ${only} requested` : 'earlier stage stopped the chain' });
  stages.sort((a, b) => STAGES.indexOf(a.stage as (typeof STAGES)[number]) - STAGES.indexOf(b.stage as (typeof STAGES)[number]));
  return { scenario, remoteBefore, remoteAfter: head(), gateMachine: `${gatePlacement(repoRoot)} (offload-routes.json); this run: stub`, readsPcGate: readsPcGate(join(repoRoot, 'tools/ci')), stages };
}

export function table(r: SimReport): string {
  const w = Math.max(...r.stages.map((s) => s.stage.length));
  const rows = r.stages.map((s) => `${s.stage.padEnd(w)}  ${s.verdict.padEnd(11)}  ${s.evidence}`);
  const gap = Object.entries(r.readsPcGate).filter(([, v]) => v).map(([k]) => k);
  return [`scenario ${r.scenario}; scratch remote head ${r.remoteBefore.slice(0, 7)} -> ${r.remoteAfter.slice(0, 7)}; gate machine: ${r.gateMachine}`, ...rows,
    `reads pc:gate status: ${gap.length ? gap.join(', ') : 'NO nightly stage (known gap: nightly gate:commit runs on the Mac while pc:gate on the PC can freeze)'}`].join('\n');
}

/** Three one-time cron expressions `gapMin` minutes apart from `now` (+gapMin, +2x, +3x): precheck, push, diagnose/fix. */
export function schedule(now: Date, gapMin = 4, localOffsetMin = 0): string[] {
  const cmds = ['setup && run clean --stage precheck', 'run clean --stage push', 'run clean --stage diagnose && run clean --stage fix'];
  return cmds.map((c, i) => {
    const t = shiftLocal(new Date(now.getTime() + (i + 1) * gapMin * 60_000), localOffsetMin);
    return `${String(t.getMinutes())} ${String(t.getHours())} ${String(t.getDate())} ${String(t.getMonth() + 1)} *   # corepack pnpm exec tsx tools/ci/nightly-sim.ts ${c}`;
  });
}

export function main(argv: readonly string[]): number {
  const repoRoot = resolve(import.meta.dirname, '../..');
  const [cmd, a] = argv;
  const root = simRoot();
  if (cmd === 'setup') {
    const i = argv.indexOf('--src');
    setup(root, i >= 0 ? resolve(argv[i + 1] ?? '') : repoRoot);
    process.stdout.write('nightly-sim: scratch bare repo and clone ready\n');
    return 0;
  }
  if (cmd === 'run' && (a === 'clean' || a === 'red' || a === 'gate-red')) {
    const i = argv.indexOf('--stage');
    const rep = runScenario(root, a, repoRoot, i >= 0 ? argv[i + 1] : undefined, { ...process.env, TTE_NIGHTLY_SIM_REMOTE: join(root, 'origin.git') });
    writeFileSync(join(root, `report-${a}.json`), `${JSON.stringify(rep, null, 2)}\n`);
    process.stdout.write(`${table(rep)}\n`);
    return rep.stages.some((s) => s.verdict === 'broke') ? 1 : 0;
  }
  if (cmd === 'schedule') {
    process.stdout.write(`${schedule(new Date(), 4, osOffsetMin(osLocalMinutes(), new Date())).join('\n')}\n(printed only; nothing installed)\n`);
    return 0;
  }
  process.stderr.write('usage: nightly-sim.ts setup [--src repo] | run <clean|red|gate-red> [--stage precheck|push|diagnose|fix] | schedule\n');
  return 2;
}

if (process.argv[1]?.endsWith('nightly-sim.ts')) process.exit(main(process.argv.slice(2)));
