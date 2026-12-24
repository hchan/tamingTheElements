/**
 * `pnpm balance:pc -- <tools/sim/balance.ts args> [--record]`: runs balance:compare on the PC unit lane through the job server
 * (kind 'gate' with a checkCommand, as check-pc.ts), so a long tournament does not load the Mac. Committed HEAD only (a dirty
 * tree exits 90); PC only (exit 94 when it cannot run, never a Mac fallback). The report comes back under
 * `.scratch/balance/<id>/report.json` and its delta summary is printed. `--record` compares on the PC, then writes the baseline
 * locally from the fetched `current` block (recordTargetPath, as balance.ts); the PC never records.
 * TTE_SIM_FLAGS and TTE_AI_KNOBS are validated here and forwarded, so a forced measurement never silently plays the defaults.
 * Unit lane only: a 'gate' job cannot run on the short lane (pc-job.ts), so the cap is the unit lane's 25 min hard limit.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { newId } from './e2e-route-remote';
import { EXIT_GATE_DIRTY_TREE, dirtyTreeLine, readTreeFacts } from './gate-dirty-tree';
import { PC_POLL_MS, PC_WAIT_MS, remoteConfigured, repoRoot, UNIT_LANE } from './gate-pc';
import { usageExit } from './flag-arg';
import { NOT_RUN_RCS } from './pc-gate-logic';
import { realQueue, type GateQueue } from './pc-gate';
import { renderJob, shellQuote, type JobSpec } from './pc-job';
import { lanesSerial } from './pc-lane-concurrency';
import { planSource } from './pc-snapshot';
import { redact } from './redact';
import { writeAtomic } from '../assets/write-atomic';
import {
  ARCADE_2V2_BASELINE_PATH, ARCADE_BASELINE_PATH, ARCADE_FULL_BASELINE_PATH, ARCADE_HARD_BASELINE_PATH, BASELINE_PATH,
  formatDeltas, recordTargetPath, type BalanceReport, type RaceDelta,
} from '../sim/balance';
import { AI_KNOBS_ENV, aiKnobOverrideLabel } from '../sim/ai-knob-override';
import { SIM_FLAGS_ENV, simFlagOverrideLabel } from '../sim/sim-flag-override';

type Env = Readonly<Record<string, string | undefined>>;

/** Pure: the job's own report file on the PC. The PC checkout keeps its files between jobs, so a shared name could return an older run's report. */
export function balanceReportFor(id: string): string {
  return `.scratch/balance/report-${id}.json`;
}
export const BALANCE_PC_USAGE = 'usage: balance:pc -- [--record] [balance.ts args: --ruleset --team-size --seeds-2v2 --roster --ai-level --seed --seeds --tolerance --baseline --allow-seed-mismatch]';
const BOOL = ['--record', '--allow-seed-mismatch'] as const;
const VALUED = ['--ruleset', '--team-size', '--seeds-2v2', '--roster', '--ai-level', '--seed', '--seeds', '--tolerance', '--baseline'] as const;

/** Pure: the measurement overrides as `NAME=value` words (normalized; throws on an unknown name); empty when there are none. */
export function overrideWords(env: Env): string[] {
  const flags = simFlagOverrideLabel(env[SIM_FLAGS_ENV] ?? '');
  const knobs = aiKnobOverrideLabel(env[AI_KNOBS_ENV] ?? '');
  return [...(flags === undefined ? [] : [`${SIM_FLAGS_ENV}=${shellQuote(flags)}`]), ...(knobs === undefined ? [] : [`${AI_KNOBS_ENV}=${shellQuote(knobs)}`])];
}

/** Pure: the PC job's one command line (always a compare with --out; the PC never records). */
export function buildBalanceCommand(passArgs: readonly string[], report: string, env: Env = {}): string {
  const args = passArgs.map(shellQuote).join(' ');
  const words = overrideWords(env).map((w) => `${w} `).join('');
  return `env VITEST_MAX_WORKERS=4 TTE_CPU_SLOT_SKIP=1 ${words}corepack pnpm exec tsx tools/sim/balance.ts${args ? ` ${args}` : ''} --out ${report}`;
}

/** Pure: the args balance.ts gets (everything but --record and the bare `--`). */
export function passThrough(argv: readonly string[]): string[] {
  return argv.filter((a) => a !== '--record' && a !== '--');
}

function valueOf(args: readonly string[], name: string): string | undefined {
  const i = args.indexOf(name);
  if (i >= 0) return args[i + 1];
  return args.find((a) => a.startsWith(`${name}=`))?.slice(name.length + 1);
}

/** Pure: the baseline file balance.ts would use for these flags (mirrors its selection). */
export function baselinePathFor(args: readonly string[]): string {
  const given = valueOf(args, '--baseline');
  if (given !== undefined) return given;
  const arcade = valueOf(args, '--ruleset') === 'arcade';
  if (valueOf(args, '--ai-level') === 'hard') return ARCADE_HARD_BASELINE_PATH;
  if (valueOf(args, '--roster') === 'full') return ARCADE_FULL_BASELINE_PATH;
  if (arcade && valueOf(args, '--team-size') === '2') return ARCADE_2V2_BASELINE_PATH;
  return arcade ? ARCADE_BASELINE_PATH : BASELINE_PATH;
}

interface FetchedReport { tolerance: number; failed: boolean; current: BalanceReport; deltas: RaceDelta[] }

export interface BalancePcDeps {
  queue: GateQueue;
  prepare: (id: string, jobDir: string, command: string) => void;
  /** Uncommitted watched paths; non-empty exits 90 before any submit. */
  dirty: () => readonly string[];
  /** Where TTE_SIM_FLAGS and TTE_AI_KNOBS are read from; default: no overrides. */
  env?: Env;
  sha: string;
  dir: string;
  newId: () => string;
  out: (s: string) => void;
  /** Where a recorded baseline is written (relative path from baselinePathFor); default: written as given, cwd-relative. */
  writeBaseline?: (path: string, body: string) => void;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

/** 0 ok, 1 balance beyond tolerance (or job red), 2 usage, 90 dirty tree, 94 PC not usable or job not run. Records only when `record`. */
export async function runBalancePc(argv: readonly string[], d: BalancePcDeps): Promise<number> {
  const out = (s: string): void => d.out(`${s}\n`);
  const bad = usageExit(argv, BALANCE_PC_USAGE, BOOL, VALUED);
  if (bad) return bad;
  const record = argv.includes('--record');
  const args = passThrough(argv);
  if (record && (valueOf(args, '--seed') !== undefined || valueOf(args, '--seeds') !== undefined)) {
    out('balance:pc: --seed and --seeds are report-only; --record refuses them (as balance:record)');
    return 2;
  }
  let overrides: string[];
  try { overrides = overrideWords(d.env ?? {}); } catch (e) { out(`balance:pc: ${e instanceof Error ? e.message : String(e)}`); return 2; }
  if (record && overrides.length > 0) { out(`balance:pc: --record refuses ${overrides.join(' ')}: a baseline is recorded with the defaults only`); return 2; }
  const dirty = d.dirty();
  if (dirty.length > 0) { out(dirtyTreeLine(d.sha)); return EXIT_GATE_DIRTY_TREE; }
  if (!(await d.queue.ready())) { out('balance:pc: PC or job server not usable (not a verdict; no Mac fallback)'); out('balance:pc ran on: nowhere (PC not usable) -> exit 94'); return 94; }
  const id = d.newId();
  const jobDir = join(d.dir, 'balance-pc', id, 'job');
  mkdirSync(jobDir, { recursive: true });
  let rawId: string;
  try {
    d.prepare(id, jobDir, buildBalanceCommand(args, balanceReportFor(id), d.env));
    rawId = await d.queue.submit(id, jobDir);
  } catch (e) {
    out(`balance:pc: submit failed: ${redact(e instanceof Error ? e.message : String(e))}`);
    return 94;
  } finally {
    rmSync(jobDir, { recursive: true, force: true });
  }
  out(`balance:pc: submitted ${rawId} (cpu-unit lane, HEAD ${d.sha.slice(0, 7)}${overrides.length > 0 ? `, forced ${overrides.join(' ')}` : ''})`);
  const now = d.now ?? Date.now;
  const sleep = d.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const t0 = now();
  let rc: number | undefined;
  while (rc === undefined) {
    try { rc = await d.queue.poll(rawId); } catch (e) { out(`balance:pc: lost the PC: ${redact(e instanceof Error ? e.message : String(e))}`); return 94; }
    if (rc !== undefined) break;
    if (now() - t0 > PC_WAIT_MS) { await d.queue.cancel(rawId, 'balance:pc over 60 min').catch(() => undefined); out('balance:pc: PC job over 60 min, cancelled'); return 94; }
    await sleep(PC_POLL_MS);
  }
  if (NOT_RUN_RCS.includes(rc) || rc === 95) { out(`balance:pc ran on: nowhere (PC job ${rawId} not run, raw exit ${String(rc)}) -> exit 94`); return 94; }
  const dest = join(d.dir, 'balance', id);
  try { await d.queue.fetch(rawId, dest); } catch (e) { out(`balance:pc: could not fetch the report: ${redact(e instanceof Error ? e.message : String(e))}`); }
  out(`balance:pc ran on: PC (job ${rawId}, cpu-unit lane) -> exit ${String(rc)}, wall ${String(Math.round((now() - t0) / 1000))} s`);
  // balance.ts compares only when it exits 0 or 1; any other code (2: refused arguments) has no result to show.
  if (rc !== 0 && rc !== 1) { out(`balance:pc: no comparison ran (job exit ${String(rc)}); see ${join(dest, 'output.log')}`); return rc === 2 ? 2 : 1; }
  const remote = balanceReportFor(id);
  const found = [join(dest, 'fetch', remote), join(dest, remote)].find((p) => existsSync(p));
  if (found === undefined) { out(`balance:pc: no report fetched (job exit ${String(rc)}); see ${join(dest, 'output.log')}`); return 1; }
  const report = JSON.parse(readFileSync(found, 'utf8')) as FetchedReport;
  const reportPath = join(dest, 'report.json');
  mkdirSync(dirname(reportPath), { recursive: true });
  if (found !== reportPath) writeFileSync(reportPath, readFileSync(found));
  out(formatDeltas(report.deltas, report.tolerance));
  out(`balance:pc: report ${reportPath}`);
  if (record) {
    const target = recordTargetPath(undefined, baselinePathFor(args));
    (d.writeBaseline ?? ((p, b) => { mkdirSync(dirname(p), { recursive: true }); writeAtomic(p, b); }))(target, `${JSON.stringify(report.current, null, 2)}\n`);
    out(`recorded ${target} (${String(report.current.matches)} matches) from the PC run`);
    return 0;
  }
  return rc === 0 && !report.failed ? 0 : 1;
}

export async function main(argv: readonly string[] = process.argv.slice(2)): Promise<number> {
  const repo = repoRoot();
  if (!remoteConfigured(repo)) { process.stdout.write('balance:pc: no PC remote configured (git config tte.remote); use balance:compare\n'); return 94; }
  const sha = readTreeSha(repo);
  return runBalancePc(argv, {
    queue: realQueue(process.env, repo, UNIT_LANE), env: process.env, sha, dir: join(repo, '.scratch'), newId: () => newId('unit'),
    out: (s) => process.stdout.write(redact(s)),
    dirty: () => readTreeFacts(repo).dirty,
    prepare: (id, jobDir, command) => {
      const source = planSource(repo, id, { outDir: jobDir });
      const spec: JobSpec = {
        id, lane: 'unit', kind: 'gate', ...(source.tree ? { tree: source.tree } : {}), checkCommand: command, command: [], env: {}, fetch: [balanceReportFor(id)], preflight: false,
        source: { sha: source.sha, ...(source.ref ? { ref: source.ref } : {}), ...(source.sha256 ? { sha256: source.sha256 } : {}) },
      };
      const { jobSh, startSh } = renderJob(spec, { concurrent: !lanesSerial(process.env, repo) });
      writeFileSync(join(jobDir, 'job.sh'), jobSh, { mode: 0o755 });
      writeFileSync(join(jobDir, 'start.sh'), startSh, { mode: 0o755 });
      writeFileSync(join(jobDir, 'meta.json'), `${JSON.stringify({ id, lane: 'unit', sha: source.sha, bytes: source.bytes, kind: 'gate' })}\n`);
    },
  });
}

function readTreeSha(repo: string): string {
  return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8', timeout: 30_000 }).trim();
}

if (process.argv[1]?.endsWith('balance-pc.ts')) void main().then((c) => process.exit(c));
