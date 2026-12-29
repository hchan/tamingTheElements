/**
 * `pnpm check:pc [--base <ref>]`: the builder check burst on the PC unit lane, so ten builders do not load the Mac.
 * Changed files (vs base, default main, plus untracked) -> `tsc -b`, eslint of the changed files, `vitest related --run`,
 * the repo tests that scan the source tree and the guards mq-add runs for the changed files (check-pc-scan-tests.ts),
 * all run on the PC as one job through the existing job server client (pc-gate.ts realQueue, `cpu-unit` lane); the
 * working tree is snapshotted (committed or not) by pc-snapshot.ts. Prints the first failing file:line from the job log.
 * A docs-only diff submits nothing and runs only the mq-add guards, here.
 * No Mac fallback: a PC that cannot run it exits 94/95 (not a verdict); a red is exit 1. Never reads or prints a host or key.
 */
import { changedFiles, parseBase } from './changed-files';
import { usageExit } from './flag-arg';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { newId } from './e2e-route-remote';
import { classifyInfraFailure, infraFailureLine } from './infra-failure';
import { realQueue, type GateQueue } from './pc-gate';
import { NOT_RUN_RCS } from './pc-gate-logic';
import { renderJob, shellQuote, type JobSpec } from './pc-job';
import { lanesSerial } from './pc-lane-concurrency';
import { planSource } from './pc-snapshot';
import { remoteConfigured, repoRoot, PC_WAIT_MS, UNIT_LANE } from './gate-pc';
import { isDocsOnly } from './gate-docs-only';
import { redact } from './redact';
import { withStatusFile } from './pc-checks-status';
import { baseContaminationRefusal } from './base-contamination';
import { CHECK_PC_BASE_CONTAMINATED } from './mq-rc';
import { realRunner, runPreflight, type PreflightResult, type PreflightRunner } from './check-pc-preflight';
import { queueGuards, scanTests } from './check-pc-scan-tests';
import { CHECK_PC_STALE_SRCTESTS, realStaleSrcTestsLines } from './check-pc-srctests';
import { logCrashes } from './gate-pure';

const LINTABLE = /\.(ts|tsx|mts|cjs|js|mjs)$/;
const TESTABLE = /\.(ts|tsx|mts|js|mjs)$/;
/** A new or changed spec: its per-file tier entry (tools/ci/test-tiers.json) is checked by test-tiers.test.ts. */
const SPEC = /^tests\/(?:e2e\/[^/]+\.spec\.ts|repo\/[^/]+\.test\.ts)$/;
const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');

const MQ_ADD = /^tools\/ci\/mq-add[^/]*$/;
const MQ_ADD_TEST = /^mq-add(-[\w-]+)?\.test\.ts$/;

/** The mq-add test files to add when a tools/ci/mq-add* file changed (mq-add.sh has no import edge for `vitest related`). */
export function mqAddTests(changed: readonly string[], list: () => string[] = () => readdirSync('tests/repo')): string[] {
  if (!changed.some((p) => MQ_ADD.test(p))) return [];
  return list().filter((f) => MQ_ADD_TEST.test(f)).sort().map((f) => `tests/repo/${f}`);
}

/** Pure: the one bash line the PC job runs. Every step runs (so one log shows all reds); the exit is 1 if any failed. */
export function buildCheckCommand(changed: readonly string[], exists: (p: string) => boolean = existsSync, listTests?: () => string[]): string {
  const live = changed.filter((p) => exists(p));
  const q = (xs: readonly string[]): string => xs.map(shellQuote).join(' ');
  const pnpm = 'corepack pnpm exec';
  const steps = ['corepack pnpm typecheck']; // the command merge:queue runs
  if (changed.some((p) => p.startsWith('src/') || p === '.dependency-cruiser.cjs')) steps.push('corepack pnpm depcruise'); // merge:queue runs it too
  const lint = live.filter((p) => LINTABLE.test(p));
  if (lint.length) steps.push(`${pnpm} eslint ${q(lint)}`);
  const tests = [...new Set([...live.filter((p) => TESTABLE.test(p)), ...mqAddTests(live, listTests)])];
  if (tests.length) steps.push(`${pnpm} vitest related --run --passWithNoTests ${q(tests)}`);
  const tiers = live.some((p) => SPEC.test(p)) ? ['tests/repo/test-tiers.test.ts'] : [];
  // One run for all three lists, so a test that is in two of them runs once.
  const repoTests = [...new Set([...tiers, ...scanTests(changed), ...queueGuards(changed, exists)])].sort();
  if (repoTests.length) steps.push(`${pnpm} vitest run --project repo ${q(repoTests)}`);
  const script = ['rc=0', ...steps.map((s) => `${s} || rc=1`), 'exit $rc'].join('; ');
  return `env VITEST_MAX_WORKERS=4 TTE_CPU_SLOT_SKIP=1 bash -c ${shellQuote(script)}`;
}

/** Pure: first failing `file:line` in tsc, eslint (stylish) or vitest output; a failing test file without a line is returned bare. With no finding at all, why a step died. */
export function firstFailure(log: string): string | null {
  const lines = log.split('\n').map((l) => l.replace(ANSI, ''));
  let eslintFile: string | null = null;
  let bare: string | null = null;
  for (const l of lines) {
    const ts = /^(\S[^()]*)\((\d+),(\d+)\): error TS\d+/.exec(l);
    if (ts) return `${ts[1] as string}:${ts[2] as string}`;
    if (/^\/?[\w./@-]+\.(?:[cm]?[jt]sx?)$/.test(l.trim()) && !l.startsWith(' ')) { eslintFile = l.trim(); continue; }
    const es = /^\s+(\d+):\d+\s+error\s/.exec(l);
    if (es && eslintFile) return `${eslintFile}:${es[1] as string}`;
    const at = /(?:❯|at)\s+(?:.*\()?((?:src|tests|tools)\/[\w./-]+\.[cm]?[jt]sx?):(\d+):\d+/.exec(l);
    if (at) return `${at[1] as string}:${at[2] as string}`;
    const fail = /^\s*(?:FAIL|×)\s+(?:\|[^|]+\|\s+)?((?:src|tests|tools)\/\S+\.[cm]?[jt]sx?)/.exec(l);
    if (fail && !bare) bare = fail[1] as string;
  }
  return bare ?? logCrashes(log)[0] ?? null;
}

export interface CheckDeps {
  queue: GateQueue;
  /** Writes job.sh, start.sh and meta.json for the snapshot into jobDir. */
  prepare: (id: string, jobDir: string, command: string) => void;
  changed: () => string[];
  dir: string;
  newId: () => string;
  out: (s: string) => void;
  now?: () => number;
  /** Fast local guards run before the PC submit; a red refuses the submit. Default: the real vitest preflight. */
  preflight?: (changed: readonly string[]) => PreflightResult;
  /** Rolled-back-base precheck; returns a refusal text or undefined. Default: the real git check of HEAD. */
  contamination?: () => string | undefined;
  /** Runs the mq-add guards of a docs-only diff, which has no PC job. Default: vitest on this machine. */
  guardRun?: PreflightRunner;
  /** Stale e2e srcTests lines for the changed specs (empty = in sync); a non-empty result exits 84 before any submit. Default: the real working-tree check. */
  srcTestsCheck?: (changed: readonly string[]) => string[];
}

/** 0 green, 1 red (first failure printed; also a red guard of a docs-only diff), 84 stale e2e srcTests (not submitted), 86 base contaminated (not submitted), 94 PC not usable or job not run. */
export async function runCheckPc(d: CheckDeps): Promise<number> {
  let where = 'nowhere (PC job not run)';
  const code = await runInner(d, (w) => { where = w; });
  // Always the last line, also for exit 94/95 and docs-only, so a log without it is a dead run, not a quiet one.
  if (!where.startsWith('PC ')) d.out(`check:pc ran on: ${where} -> exit ${String(code)}\n`);
  return code;
}

/** How often the waiting line repeats while the job is queued or running. */
export const WAIT_LINE_MS = 60_000;

function realContamination(): string | undefined {
  try {
    const repo = repoRoot();
    const branch = execFileSync('git', ['branch', '--show-current'], { cwd: repo, encoding: 'utf8', timeout: 30_000 }).trim();
    return branch ? baseContaminationRefusal(repo, branch) : undefined;
  } catch { return undefined; }
}

async function runInner(d: CheckDeps, setWhere: (w: string) => void): Promise<number> {
  const out = (s: string): void => d.out(`${s}\n`);
  const changed = d.changed();
  if (isDocsOnly(changed)) {
    const guards = queueGuards(changed);
    out(`check:pc: docs-only diff; nothing to run on the PC; running ${String(guards.length)} mq-add guard test files here`);
    setWhere('nowhere (docs-only diff)');
    const r = runPreflight(changed, d.guardRun ?? realRunner, guards);
    if (r.ok) return 0;
    out(`check:pc guards FAILED: ${r.first ?? 'unknown'}`);
    return 1;
  }
  const bad = (d.contamination ?? realContamination)();
  if (bad) { out(bad); setWhere('nowhere (base contaminated, not submitted)'); return CHECK_PC_BASE_CONTAMINATED; }
  const staleSrc = (d.srcTestsCheck ?? realStaleSrcTestsLines)(changed);
  if (staleSrc.length) { for (const l of staleSrc) out(l); setWhere('nowhere (stale e2e srcTests, not submitted)'); return CHECK_PC_STALE_SRCTESTS; }
  const pre = (d.preflight ?? ((c) => runPreflight(c)))(changed);
  if (!pre.ok) { out(`check:pc preflight FAILED: ${pre.first ?? 'unknown'}`); setWhere('nowhere (preflight failed, not submitted)'); return 1; }
  const command = buildCheckCommand(changed);
  if (!(await d.queue.ready())) { out('check:pc: PC or job server not usable (not a verdict; no Mac fallback)'); return 94; }
  const id = d.newId();
  const jobDir = join(d.dir, 'check-pc', id, 'job');
  mkdirSync(jobDir, { recursive: true });
  let rawId: string;
  try {
    d.prepare(id, jobDir, command);
    rawId = await d.queue.submit(id, jobDir);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    out(`check:pc: submit failed: ${redact(msg)}`);
    const sigSubmit = classifyInfraFailure(msg);
    if (sigSubmit) out(infraFailureLine(sigSubmit));
    return 94;
  } finally {
    rmSync(jobDir, { recursive: true, force: true });
  }
  out(`check:pc: submitted ${rawId} (tsc, eslint of changed files, vitest related; working tree snapshot)`);
  const now = d.now ?? Date.now;
  const t0 = now();
  let lastWait = -Infinity;
  for (;;) {
    let rc: number | undefined;
    try { rc = await d.queue.poll(rawId); } catch (e) { out(`check:pc: lost the PC: ${redact(e instanceof Error ? e.message : String(e))}`); return 94; }
    if (rc !== undefined) {
      if (NOT_RUN_RCS.includes(rc) || rc === 95) { setWhere(`nowhere (PC job ${rawId} not run, raw exit ${String(rc)})`); return 94; }
      setWhere('PC ');
      const dest = join(d.dir, 'check-pc', id, 'out');
      let log = '';
      try {
        await d.queue.fetch(rawId, dest);
        const lg = join(dest, 'output.log');
        if (existsSync(lg)) log = readFileSync(lg, 'utf8');
      } catch (e) { out(`check:pc: could not fetch the log: ${redact(e instanceof Error ? e.message : String(e))}`); }
      out(`check:pc ran on: PC (job ${rawId}, cpu-unit lane) -> exit ${String(rc)}`);
      if (rc === 0) return 0;
      const sig = classifyInfraFailure(log);
      if (sig) out(infraFailureLine(sig));
      const first = firstFailure(log);
      out(first ? `check:pc FIRST FAILURE: ${first}` : 'check:pc FAIL: no file:line found; see the log tail below');
      if (!first) out(redact(log.split('\n').slice(-40).join('\n')));
      return 1;
    }
    if (now() - lastWait >= WAIT_LINE_MS) {
      lastWait = now();
      let st = 'queued or running';
      try {
        const n = d.queue.ahead ? await d.queue.ahead(rawId) : undefined;
        const state = d.queue.state ? await d.queue.state(rawId) : undefined;
        if (state === 'running') st = 'running';
        else if (n !== undefined) st = n === 0 ? 'queued, next in line' : `queued behind ${String(n)}`;
        else if (state) st = state;
      } catch { /* position is optional */ }
      out(`check:pc: waiting for ${rawId}: ${st}, ${String(Math.round((now() - t0) / 1000))} s`);
    }
    if (now() - t0 > PC_WAIT_MS) { await d.queue.cancel(rawId, "check:pc over 60 min").catch(() => undefined); out('check:pc: PC job over 60 min, cancelled'); return 94; }
  }
}

export { changedFiles, parseBase };

export const PC_USAGE = 'usage: check:pc [--base <ref>]';

export async function main(argv: readonly string[] = process.argv.slice(2)): Promise<number> {
  const bad = usageExit(argv, PC_USAGE, [], ['--base']);
  if (bad) return bad;
  const repo = repoRoot();
  if (!remoteConfigured(repo)) { process.stdout.write('check:pc: no PC remote configured (git config tte.remote); use check:builder\n'); return 94; }
  const base = parseBase(argv);
  const deps: CheckDeps = {
    queue: realQueue(process.env, repo, UNIT_LANE),
    changed: () => changedFiles(base),
    dir: join(repo, '.scratch'),
    newId: () => newId('unit'),
    out: withStatusFile((s) => process.stdout.write(redact(s)), process.cwd()),
    prepare: (id, jobDir, command) => {
      const source = planSource(repo, id, { outDir: jobDir });
      const spec: JobSpec = {
        id, lane: 'unit', kind: 'gate', ...(source.tree ? { tree: source.tree } : {}), checkCommand: command, command: [], env: {}, fetch: [], preflight: false,
        source: { sha: source.sha, ...(source.ref ? { ref: source.ref } : {}), ...(source.sha256 ? { sha256: source.sha256 } : {}) },
      };
      const { jobSh, startSh } = renderJob(spec, { concurrent: !lanesSerial(process.env, repo) });
      writeFileSync(join(jobDir, 'job.sh'), jobSh, { mode: 0o755 });
      writeFileSync(join(jobDir, 'start.sh'), startSh, { mode: 0o755 });
      writeFileSync(join(jobDir, 'meta.json'), `${JSON.stringify({ id, lane: 'unit', sha: source.sha, bytes: source.bytes, kind: 'gate' })}\n`);
    },
  };
  return runCheckPc(deps);
}

if (process.argv[1]?.endsWith('check-pc.ts')) void main().then((c) => process.exit(c));
