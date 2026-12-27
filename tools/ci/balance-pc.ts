/**
 * `pnpm balance:pc -- <tools/sim/balance.ts args> [--record]`: runs balance:compare on the PC unit lane through the job server
 * (kind 'gate' with a checkCommand, as check-pc.ts), so a long tournament does not load the Mac. Committed HEAD only (a dirty
 * tree exits 90); PC only (exit 94 when it cannot run, never a Mac fallback). The report comes back under
 * `.scratch/balance/<id>/report.json` and its delta summary is printed. `--record` compares on the PC, then writes the baseline
 * locally from the fetched `current` block (recordTargetPath, as balance.ts); the PC never records.
 * TTE_SIM_FLAGS and TTE_AI_KNOBS are validated here and forwarded, so a forced measurement never silently plays the defaults.
 * Unit lane only: a 'gate' job cannot run on the short lane (pc-job.ts), so the cap is the unit lane's 25 min hard limit.
 * A run that is likely over it is refused (exit 2). `--chunk-seeds N|auto` splits it into seed ranges (balance-pc-chunks.ts),
 * one job each, merged from counts into the same report; finished chunks are kept, so the same command resumes.
 * `--sec-per-match S` replaces the estimate's reference rate with your own measure.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import {
  LIMIT_SEC, REFERENCE_SEC_PER_MATCH, TARGET_SEC, chunkFile, chunkKey, chunkProblem, chunkSizeFor, loadChunks, mergeChunks, missingText,
  nextRange, pairCount, secPerMatchFrom, timeoutFile,
} from './balance-pc-chunks';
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
  comparisonOf, formatDeltas, formatWinRates, parseBalanceArgs, parseTolerance, readBaselineFor, recordTargetPath, reportOnlyOf,
  seedMismatchMessage, selectRun, withForcedFlags, type BalanceReport, type ChunkCounts, type RaceDelta, type ReportParams,
} from '../sim/balance';
import { AI_KNOBS_ENV, aiKnobOverrideLabel } from '../sim/ai-knob-override';
import { SIM_FLAGS_ENV, simFlagOverrideLabel } from '../sim/sim-flag-override';

type Env = Readonly<Record<string, string | undefined>>;

/** Pure: the job's own report (or chunk counts) file on the PC. The PC checkout keeps its files between jobs, so a shared name could return an older run's file. */
export function balanceReportFor(id: string): string {
  return `.scratch/balance/report-${id}.json`;
}
export const BALANCE_PC_USAGE = 'usage: balance:pc -- [--record] [balance.ts args: --ruleset --team-size --seeds-2v2 --seeds-3v3 --roster --ai-level --seed --seeds --tolerance --baseline --allow-seed-mismatch] [--chunk-seeds N|auto] [--sec-per-match S]';
const BOOL = ['--record', '--allow-seed-mismatch'] as const;
/** balance:pc's own valued flags; balance.ts never sees them. */
const OWN = ['--chunk-seeds', '--sec-per-match'] as const;
const VALUED = ['--ruleset', '--team-size', '--seeds-2v2', '--seeds-3v3', '--roster', '--ai-level', '--seed', '--seeds', '--tolerance', '--baseline', ...OWN] as const;

/** Pure: the measurement overrides as `NAME=value` words (normalized; throws on an unknown name); empty when there are none. */
export function overrideWords(env: Env): string[] {
  const flags = simFlagOverrideLabel(env[SIM_FLAGS_ENV] ?? '');
  const knobs = aiKnobOverrideLabel(env[AI_KNOBS_ENV] ?? '');
  return [...(flags === undefined ? [] : [`${SIM_FLAGS_ENV}=${shellQuote(flags)}`]), ...(knobs === undefined ? [] : [`${AI_KNOBS_ENV}=${shellQuote(knobs)}`])];
}

/** Pure: the PC job's one command line (a compare with --out, or with `output` = 'counts' one chunk's --counts-out; the PC never records). */
export function buildBalanceCommand(passArgs: readonly string[], report: string, env: Env = {}, output: 'report' | 'counts' = 'report'): string {
  const args = passArgs.map(shellQuote).join(' ');
  const words = overrideWords(env).map((w) => `${w} `).join('');
  return `env VITEST_MAX_WORKERS=4 TTE_CPU_SLOT_SKIP=1 ${words}corepack pnpm exec tsx tools/sim/balance.ts${args ? ` ${args}` : ''} ${output === 'counts' ? '--counts-out' : '--out'} ${report}`;
}

/** Pure: the args balance.ts gets (everything but --record, balance:pc's own flags and the bare `--`). */
export function passThrough(argv: readonly string[]): string[] {
  const own = (a: string | undefined): boolean => (OWN as readonly string[]).includes(a ?? '');
  return argv.filter((a, i) => a !== '--record' && a !== '--' && !own(a) && !own(argv[i - 1]) && !own(a.split('=')[0]));
}

function valueOf(args: readonly string[], name: string): string | undefined {
  const i = args.indexOf(name);
  if (i >= 0) return args[i + 1];
  return args.find((a) => a.startsWith(`${name}=`))?.slice(name.length + 1);
}

/** Pure: the baseline file balance.ts would use for these flags. */
export function baselinePathFor(args: readonly string[]): string {
  return selectRun(parseBalanceArgs(args)).baselinePath;
}

interface FetchedReport { tolerance: number; failed: boolean; noBaseline?: boolean; current: BalanceReport; deltas: RaceDelta[] }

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
  /** Reads the baseline for the local compare of a chunked run; default: the path as given, cwd-relative. */
  readBaseline?: (path: string) => string;
  /** Where a recorded baseline is written (relative path from baselinePathFor); default: written as given, cwd-relative. */
  writeBaseline?: (path: string, body: string) => void;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

type JobResult = { ran: false } | { ran: true; rc: number; dest: string; rawId: string };

/** Submits one command as a unit-lane job, waits and fetches its files; `ran: false` means no verdict (exit 94). */
async function runJob(d: BalancePcDeps, id: string, command: string, note: string): Promise<JobResult> {
  const out = (s: string): void => d.out(`${s}\n`);
  const notRun: JobResult = { ran: false };
  const jobDir = join(d.dir, 'balance-pc', id, 'job');
  mkdirSync(jobDir, { recursive: true });
  let rawId: string;
  try {
    d.prepare(id, jobDir, command);
    rawId = await d.queue.submit(id, jobDir);
  } catch (e) {
    out(`balance:pc: submit failed: ${redact(e instanceof Error ? e.message : String(e))}`);
    return notRun;
  } finally {
    rmSync(jobDir, { recursive: true, force: true });
  }
  out(`balance:pc: submitted ${rawId} (cpu-unit lane, HEAD ${d.sha.slice(0, 7)}${note})`);
  const now = d.now ?? Date.now;
  const sleep = d.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const t0 = now();
  let rc: number | undefined;
  while (rc === undefined) {
    try { rc = await d.queue.poll(rawId); } catch (e) { out(`balance:pc: lost the PC: ${redact(e instanceof Error ? e.message : String(e))}`); return notRun; }
    if (rc !== undefined) break;
    if (now() - t0 > PC_WAIT_MS) { await d.queue.cancel(rawId, 'balance:pc over 60 min').catch(() => undefined); out('balance:pc: PC job over 60 min, cancelled'); return notRun; }
    await sleep(PC_POLL_MS);
  }
  if (NOT_RUN_RCS.includes(rc) || rc === 95) { out(`balance:pc ran on: nowhere (PC job ${rawId} not run, raw exit ${String(rc)}) -> exit 94`); return notRun; }
  const dest = join(d.dir, 'balance', id);
  try { await d.queue.fetch(rawId, dest); } catch (e) { out(`balance:pc: could not fetch the report: ${redact(e instanceof Error ? e.message : String(e))}`); }
  out(`balance:pc ran on: PC (job ${rawId}, cpu-unit lane) -> exit ${String(rc)}, wall ${String(Math.round((now() - t0) / 1000))} s`);
  return { ran: true, rc, dest, rawId };
}

/** The job's own file among the fetched ones. */
function fetchedFile(dest: string, id: string): string | undefined {
  const remote = balanceReportFor(id);
  return [join(dest, 'fetch', remote), join(dest, remote)].find((p) => existsSync(p));
}

/** Prints the delta table and records when asked; the exit code of a finished compare. */
function finishReport(d: BalancePcDeps, report: FetchedReport, reportPath: string, args: readonly string[], record: boolean, rc: number): number {
  const out = (s: string): void => d.out(`${s}\n`);
  out(report.noBaseline === true ? formatWinRates(report.current.winRates) : formatDeltas(report.deltas, report.tolerance));
  out(`balance:pc: report ${reportPath}`);
  if (record) {
    const target = recordTargetPath(undefined, baselinePathFor(args));
    (d.writeBaseline ?? ((p, b) => { mkdirSync(dirname(p), { recursive: true }); writeAtomic(p, b); }))(target, `${JSON.stringify(report.current, null, 2)}\n`);
    out(`recorded ${target} (${String(report.current.matches)} matches) from the PC run`);
    return 0;
  }
  return rc === 0 && !report.failed ? 0 : 1;
}

/** One invocation's run: the whole run's params (with forced flags) and the rate its estimate uses. */
interface Run {
  params: ReportParams;
  races: readonly string[];
  baselinePath: string;
  args: readonly string[];
  pairs: number;
  /** `--sec-per-match`, else the reference rate. */
  rate: number;
  rateSource: string;
}

const minutes = (sec: number): string => `${String(Math.round(sec / 60))} min`;

/** One job per seed range until every seed is counted, then the merged report; a failed chunk stops the run. */
async function runChunked(d: BalancePcDeps, run: Run, chunkArg: string, record: boolean): Promise<number> {
  const out = (s: string): void => d.out(`${s}\n`);
  const { params, races, args, pairs, rate, rateSource } = run;
  const total = params.seeds;
  let tolerance: number;
  let base: BalanceReport | undefined;
  try {
    const values = parseBalanceArgs(args);
    tolerance = parseTolerance(values.tolerance);
    base = readBaselineFor(values, params, run.baselinePath, d.readBaseline ?? ((p) => readFileSync(p, 'utf8')));
  } catch (e) { out(`balance:pc: ${e instanceof Error ? e.message : String(e)}`); return 2; }
  // Refuse before the first job, not after an hour of chunks (balance.ts refuses the same before a single run).
  const refusal = record || args.includes('--allow-seed-mismatch') ? undefined : seedMismatchMessage(base?.params, params);
  if (refusal !== undefined) { out(refusal); return 2; }
  const dir = join(d.dir, 'balance', 'chunks', chunkKey(d.sha, params));
  mkdirSync(dir, { recursive: true });
  let state = loadChunks(dir, params, pairs);
  for (const b of state.bad) out(`balance:pc: ignoring ${b}`);
  if (state.chunks.length > 0) out(`balance:pc: resuming from ${dir}: missing seeds ${missingText(state.chunks, total) || 'none'}`);
  const incomplete = (what: string, code: number): number => {
    const kept = state.chunks.reduce((n, c) => n + c.count, 0);
    out(`balance:pc: INCOMPLETE, no report: ${what}. ${String(kept)} of ${String(total)} seeds kept in ${dir}; missing ${missingText(state.chunks, total)}; rerun the same command at the same HEAD to resume`);
    return code;
  };
  let ready = false;
  for (;;) {
    const sec = secPerMatchFrom(state.chunks, state.timedOut, pairs, rate);
    const range = nextRange(state.chunks, total, chunkArg === 'auto' ? chunkSizeFor(pairs, sec) : Number(chunkArg));
    if (range === undefined) break;
    const name = `chunk seeds ${String(range.from)}..${String(range.from + range.count - 1)}`;
    const est = pairs * range.count * sec;
    if (est >= LIMIT_SEC) {
      const source = state.chunks.length + state.timedOut.length > 0 ? 'from earlier chunks' : rateSource;
      return incomplete(`${name} is about ${minutes(est)} (${source}), over the ${minutes(LIMIT_SEC)} limit; use a smaller --chunk-seeds or auto`, 2);
    }
    if (!ready) {
      if (!(await d.queue.ready())) { out('balance:pc: PC or job server not usable (not a verdict; no Mac fallback)'); return incomplete('PC not usable', 94); }
      ready = true;
    }
    const id = d.newId();
    const command = buildBalanceCommand([...args, '--seed-range', `${String(range.from)}:${String(range.count)}`], balanceReportFor(id), d.env, 'counts');
    out(`balance:pc: ${name} of ${String(total)} (${String(pairs * range.count)} matches, about ${minutes(est)})`);
    const job = await runJob(d, id, command, `, ${name}`);
    if (!job.ran) return incomplete(`${name} did not run`, 94);
    const found = fetchedFile(job.dest, id);
    const where = `(job ${job.rawId}, log ${join(job.dest, 'output.log')})`;
    if (job.rc === 124) {
      writeFileSync(join(dir, timeoutFile(range)), `${JSON.stringify({ rawId: job.rawId })}\n`);
      return incomplete(`${name} timed out ${where}; noted in ${timeoutFile(range)}, so --chunk-seeds auto tries a smaller one`, 1);
    }
    if (job.rc !== 0) return incomplete(`${name} failed with job exit ${String(job.rc)} ${where}`, job.rc === 2 ? 2 : 1);
    if (found === undefined) return incomplete(`${name} returned no counts ${where}`, 1);
    const body = readFileSync(found, 'utf8');
    let problem: string | undefined;
    try { problem = chunkProblem(JSON.parse(body) as ChunkCounts, params, range, pairs); } catch (e) { problem = e instanceof Error ? e.message : String(e); }
    if (problem !== undefined) return incomplete(`${name} returned unusable counts: ${problem} ${where}`, 1);
    writeAtomic(join(dir, chunkFile(range)), body);
    state = loadChunks(dir, params, pairs);
  }
  const current = mergeChunks(state.chunks, params, races);
  const comparison = base === undefined ? reportOnlyOf(current, tolerance) : comparisonOf(base, current, tolerance);
  const reportPath = join(dir, 'report.json');
  writeAtomic(reportPath, `${JSON.stringify(comparison, null, 2)}\n`);
  out(`balance:pc: merged ${String(state.chunks.length)} chunks, seeds 0..${String(total - 1)}, ${String(current.matches)} matches`);
  if (!comparison.paramsMatch) out('balance:pc: warning: baseline params differ from current params; the comparison is not like for like');
  return finishReport(d, comparison, reportPath, args, record, comparison.failed ? 1 : 0);
}

/** 0 ok, 1 balance beyond tolerance (or job red), 2 usage or a run over the lane's limit, 90 dirty tree, 94 PC not usable or job not run. Records only when `record`. */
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
  const chunkArg = valueOf(argv, '--chunk-seeds');
  if (chunkArg !== undefined && !/^(auto|[1-9]\d{0,5})$/.test(chunkArg)) { out(`balance:pc: --chunk-seeds must be a positive integer or auto, got "${chunkArg}"`); return 2; }
  const given = valueOf(argv, '--sec-per-match');
  if (given !== undefined && !(/^\d+(\.\d+)?$/.test(given) && Number(given) > 0)) { out(`balance:pc: --sec-per-match must be a positive number, got "${given}"`); return 2; }
  let run: Run;
  try {
    const sel = selectRun(parseBalanceArgs(args));
    const env = d.env ?? {};
    const params = withForcedFlags(sel.params, simFlagOverrideLabel(env[SIM_FLAGS_ENV] ?? ''), aiKnobOverrideLabel(env[AI_KNOBS_ENV] ?? ''));
    const teamSize = 'teamSize' in sel.params ? sel.params.teamSize : 1;
    const mode = teamSize === 3 ? 'team3' : teamSize === 2 ? 'team' : 'solo';
    run = {
      params, races: sel.races, baselinePath: sel.baselinePath, args, pairs: pairCount(sel.races.length),
      rate: given === undefined ? REFERENCE_SEC_PER_MATCH[mode] : Number(given),
      rateSource: given === undefined ? `reference ${String(teamSize)}v${String(teamSize)} timing` : '--sec-per-match',
    };
  } catch (e) { out(`balance:pc: ${e instanceof Error ? e.message : String(e)}`); return 2; }
  if (chunkArg === undefined) {
    const matches = run.pairs * run.params.seeds;
    const est = matches * run.rate;
    const size = `${String(matches)} matches (${String(run.pairs)} pairings x ${String(run.params.seeds)} seeds), about ${minutes(est)} at ${run.rate.toFixed(3)} s per match (${run.rateSource}, an estimate)`;
    if (est >= LIMIT_SEC) {
      out(`balance:pc: refused, not submitted: ${size}, over the PC unit lane's ${minutes(LIMIT_SEC)} limit, past which a job returns nothing. Run balance:pc with --chunk-seeds auto (jobs of about ${minutes(TARGET_SEC)}, merged, resumable), or with --sec-per-match S if you measured it faster`);
      return 2;
    }
    if (est > TARGET_SEC) out(`balance:pc: WARN ${size}, close to the ${minutes(LIMIT_SEC)} limit; --chunk-seeds auto is safer`);
  }
  const dirty = d.dirty();
  if (dirty.length > 0) { out(dirtyTreeLine(d.sha)); return EXIT_GATE_DIRTY_TREE; }
  if (chunkArg !== undefined) return runChunked(d, run, chunkArg, record);
  if (!(await d.queue.ready())) { out('balance:pc: PC or job server not usable (not a verdict; no Mac fallback)'); out('balance:pc ran on: nowhere (PC not usable) -> exit 94'); return 94; }
  const id = d.newId();
  const forced = overrides.length > 0 ? `, forced ${overrides.join(' ')}` : '';
  const job = await runJob(d, id, buildBalanceCommand(args, balanceReportFor(id), d.env), forced);
  if (!job.ran) return 94;
  const { rc, dest } = job;
  // balance.ts compares only when it exits 0 or 1; any other code (2: refused arguments) has no result to show.
  if (rc !== 0 && rc !== 1) { out(`balance:pc: no comparison ran (job exit ${String(rc)}); see ${join(dest, 'output.log')}`); return rc === 2 ? 2 : 1; }
  const found = fetchedFile(dest, id);
  if (found === undefined) { out(`balance:pc: no report fetched (job exit ${String(rc)}); see ${join(dest, 'output.log')}`); return 1; }
  const report = JSON.parse(readFileSync(found, 'utf8')) as FetchedReport;
  const reportPath = join(dest, 'report.json');
  mkdirSync(dirname(reportPath), { recursive: true });
  if (found !== reportPath) writeFileSync(reportPath, readFileSync(found));
  return finishReport(d, report, reportPath, args, record, rc);
}

export async function main(argv: readonly string[] = process.argv.slice(2)): Promise<number> {
  const repo = repoRoot();
  if (!remoteConfigured(repo)) { process.stdout.write('balance:pc: no PC remote configured (git config tte.remote); use balance:compare\n'); return 94; }
  const sha = readTreeSha(repo);
  return runBalancePc(argv, {
    queue: realQueue(process.env, repo, UNIT_LANE), env: process.env, sha, dir: join(repo, '.scratch'), newId: () => newId('unit'),
    out: (s) => process.stdout.write(redact(s)),
    dirty: () => readTreeFacts(repo).dirty,
    readBaseline: (p) => readFileSync(resolve(repo, p), 'utf8'),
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
