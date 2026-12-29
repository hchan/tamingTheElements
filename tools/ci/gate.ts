/**
 * Tiered gate. `gate:commit` (T1) runs the local gate steps and stamps the tree it ran on; `gate:push` (T2) reuses that
 * stamp, then runs @smoke plus the touched specs through the e2e router and records the result. Stamps live in
 * `<git common dir>/tte-gate/` (shared by every worktree) and are keyed by tree id, so a stamp is convenience evidence,
 * not proof. Pure helpers are exported for tests/repo/gate.test.ts; the I/O sits below them.
 */
import { registerBgjob } from './e2e-bgjob';
import { redDetail, withGateResult } from './gate-result';
import { recordGateEvidence } from './gate-evidence';
import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, statfsSync, writeFileSync } from 'node:fs';
import { freemem, loadavg } from 'node:os';
import { overlapGates } from './gate-overlap';
import { join } from 'node:path';
import { lintPlan } from './lint-targets';
import { remoteAlias } from './redact';
import { buildImporters, buildTestsIn, changedFiles, isE2eRelevant, listSpecs, loadDurations, loadRules, selectSpecs, type Selection } from './touched-specs';
import {
  buildGateSummary, childEnv, crashLine, crashReason, SKIPPED_EXIT, skipReason, e2eFingerprint, hookMayRunT1, isT1Neutral, parseArgs, parseRanOn, pushVerify, refusal, routerArgv, summaryLine, T1_STEPS, UsageError, WARN_SEC,
  type Args, type Env,
} from './gate-pure';
import { dirtyPaths, git, gitOk, readStamp, recentCommitStamps, stampDir, treeKey, writeStamp } from './gate-git';
import { recordMacRun } from './pc-run-ledger';
import { redBlock } from './gate-red';
import { EXIT_GATE_STALE_BASE, checkStaleBase } from './gate-stale-base';
import { CONCURRENT, PNPM_RUN, rerunLoneRed, runConcurrent, runStep } from './gate-steps';

export { T1_STEPS, NEUTRAL, UsageError, parseArgs, refusal, childEnv, routerArgv, parseRanOn, isT1Neutral, e2eFingerprint, pushVerify, hookMayRunT1, pruneList, summaryLine } from './gate-pure';
export type { Args, RanOn } from './gate-pure';
export { stampDir, treeKey, dirtyPaths, readStamp, writeStamp } from './gate-git';
export type { Stamp } from './gate-git';
export { loadEnv, runStepAsync, runConcurrent } from './gate-steps';
export type { StepResult } from './gate-steps';

/** Files changed vs the merge-base with main plus dirty/untracked ones; undefined when git cannot tell (full lint). */
function changedForLint(cwd: string): string[] | undefined {
  try {
    const base = git(cwd, ['merge-base', 'HEAD', 'main']).trim();
    const out = [...git(cwd, ['diff', '--no-renames', '--name-only', base]).split('\n'), ...git(cwd, ['ls-files', '--others', '--exclude-standard']).split('\n')];
    return out.filter(Boolean);
  } catch {
    return undefined;
  }
}

/** Full gate lint: no cache, so type-aware errors caused by OTHER files changing are never hidden by a content-cache hit. */
export function fullLintCommand(): readonly string[] {
  return [...PNPM_RUN.slice(0, 2), 'exec', 'node', '--max-old-space-size=8192', 'node_modules/eslint/bin/eslint.js', '.']; // 8 GB, as in the lint script: 4 GB ran out on 2026-12-28
}

/** Changed-files lint (cached, content strategy). */
export function changedLintCommand(files: readonly string[]): readonly string[] {
  return [...PNPM_RUN.slice(0, 2), 'exec', 'eslint', '--cache', '--cache-strategy', 'content', '--cache-location', '.scratch/eslintcache', ...files];
}

/** `gate:commit` lints only changed files (a command override); an empty override keeps the full `pnpm run lint`. */
export function lintOverride(a: Args, cwd: string, log: (s: string) => void): Record<string, readonly string[]> {
  if (a.full || a.fromPush) {
    log('gate:commit: lint all (no cache)');
    return { lint: fullLintCommand() };
  }
  const top = gitOk(cwd, ['rev-parse', '--show-toplevel']) ?? cwd;
  const files = lintPlan(changedForLint(cwd), (p) => existsSync(join(top, p)));
  if (!files) {
    log('gate:commit: lint all (config change or no diff base)');
    return {};
  }
  log(`gate:commit: lint ${files.length} changed files (--full lints all)`);
  if (files.length === 0) return { lint: ['node', '-e', '0'] };
  return { lint: changedLintCommand(files) };
}

type StepRow = { name: string; sec: number; code: number };

/** Runs the concurrent pair, then the remaining T1 steps; fail-fast unless `--keep-going`. */
/** Per-stage full logs live in `<tte-gate>/gate-logs/<step>.log` (fetched with the job); appended as output arrives, so a killed run keeps them. */
export const GATE_LOGS_DIR = 'gate-logs';
export function stepLogger(cwd: string, live: boolean): (step: string, chunk: string) => void {
  let dir = '';
  try { dir = join(stampDir(cwd), GATE_LOGS_DIR); mkdirSync(dir, { recursive: true }); } catch { dir = ''; }
  const partial: Record<string, string> = {};
  const started = new Set<string>();
  return (step, chunk) => {
    // The first chunk of a step truncates: the lane clone is reused, so appending would carry every earlier job's output (and reds) into the fetched log.
    if (dir) try { (started.has(step) ? appendFileSync : writeFileSync)(join(dir, `${step}.log`), chunk); started.add(step); } catch { /* evidence only */ }
    if (!live) return;
    const lines = `${partial[step] ?? ''}${chunk}`.split('\n');
    partial[step] = lines.pop() ?? '';
    if (lines.length) process.stdout.write(`${lines.map((l) => `[${step}] ${l}`).join('\n')}\n`);
  };
}

type Progress = (results: readonly StepRow[], tails: Readonly<Record<string, string>>, running: readonly string[]) => void;

async function runT1Steps(a: Args, cwd: string, log: (s: string) => void, progress: Progress = () => undefined): Promise<{ results: StepRow[]; tails: Record<string, string>; outputs: Record<string, string>; failedTail: string }> {
  const results: StepRow[] = [];
  let failedTail = '';
  const tails: Record<string, string> = {};
  const outputs: Record<string, string> = {};
  log(`gate:commit: ${CONCURRENT.join(' + ')} (concurrent) ...`);
  const shown: { name: string; out: string; code: number }[] = [];
  const live = !a.hook && !a.json;
  progress(results, tails, [...CONCURRENT]);
  const pair = await runConcurrent(cwd, CONCURRENT, a.keepGoing, (step, r) => {
    shown.push({ name: step, out: r.out, code: r.code });
    if (r.clock) log(r.clock);
  }, PNPM_RUN, a.hook ? {} : lintOverride(a, cwd, log), stepLogger(cwd, live));
  for (const r of pair) {
    const s = shown.find((x) => x.name === r.name);
    if (s && rerunLoneRed(cwd, r.name, r.code, s.out, log)) { r.code = 0; s.code = 0; }
  }
  // fail-fast killed a sibling (143) because of the red that the rerun just cleared: run it for real now
  if (!pair.some((r) => r.code !== 0 && r.code !== 143)) {
    for (const r of pair.filter((x) => x.code === 143)) {
      log(`gate:commit: ${r.name} was killed by the cleared red; rerunning ...`);
      const rr = runStep(cwd, r.name, true);
      r.code = rr.code; r.sec = rr.sec; r.tail = rr.tail;
      const s = shown.find((x) => x.name === r.name);
      if (s) { s.code = rr.code; s.out = rr.out; }
    }
  }
  if (live) process.stdout.write(redBlock(shown.filter((r) => r.code !== 0)));
  const pairFail = pair.find((r) => r.code !== 0 && r.code !== 143) ?? pair.find((r) => r.code !== 0);
  // a step killed by fail-fast is not a result of its own
  for (const r of pair) if (!(r.code === 143 && pairFail && pairFail !== r)) {
    results.push({ name: r.name, sec: r.sec, code: r.code });
    tails[r.name] = r.tail;
    outputs[r.name] = shown.find((x) => x.name === r.name)?.out ?? r.tail;
  }
  if (pairFail) failedTail = pairFail.tail;
  if (!pairFail || a.keepGoing) {
    for (const s of T1_STEPS) {
      if ((CONCURRENT as readonly string[]).includes(s)) continue;
      const skip = skipReason(s, results);
      if (skip) {
        log(`gate:commit: ${s} ${skip}`);
        results.push({ name: s, sec: 0, code: SKIPPED_EXIT });
        tails[s] = skip;
        continue;
      }
      log(`gate:commit: ${s} ...`);
      progress(results, tails, [s]);
      const r = runStep(cwd, s, a.hook);
      if (r.clock) log(r.clock);
      results.push({ name: s, sec: r.sec, code: r.code });
      tails[s] = r.tail;
      outputs[s] = r.out;
      if (r.code !== 0) {
        if (!failedTail) failedTail = r.tail;
        if (!a.keepGoing) break;
      }
    }
  }
  return { results, tails, outputs, failedTail };
}

/** Prints the `gate:commit` result (JSON or the step table). */
function printCommitReport(a: Args, r: { results: StepRow[]; failed: StepRow[]; totalSec: number; key: string; dirty: string[]; outputs: Record<string, string> }): void {
  const { results, failed, totalSec, dirty, outputs } = r;
  if (a.json) console.log(JSON.stringify({ pass: failed.length === 0, totalSec, steps: results, key: r.key }, null, 2));
  else {
    for (const r of results) {
      console.log(`  ${r.code === 0 ? 'ok  ' : 'FAIL'} ${r.name.padEnd(12)} ${r.sec} s`);
      const died = r.code === 0 ? null : crashLine(r.name, outputs[r.name] ?? '', r.code);
      if (died) console.log(`       ${died}`);
    }
    console.log(`gate:commit: ${failed.length ? 'FAIL' : 'pass'} in ${totalSec} s`);
    if (totalSec > WARN_SEC) console.log(`gate:commit: warning, over ${WARN_SEC} s total; look for a step to speed up`);
    if (dirty.length) console.log(`gate:commit: dirty tree (${dirty.length} paths): ${dirty.slice(0, 10).join(', ')}${dirty.length > 10 ? ', ...' : ''}`);
  }
}

async function runCommit(a: Args, cwd: string, setDetail: (d: string) => void = () => undefined): Promise<number> {
  const log = (s: string): void => {
    if (!a.json) console.log(s);
  };
  const mode = a.hook ? 'head' : 'worktree';
  const key0 = treeKey(cwd, mode);
  const name = `commit-${key0}.json`;
  if (!a.force && readStamp(cwd, name)) {
    log(`gate:commit: stamp hit for tree ${key0.slice(0, 7)} (skipped; --force reruns)`);
    return 0;
  }
  const dirty = dirtyPaths(cwd).filter((p) => !isT1Neutral(p));
  const wall0 = performance.now();
  if (a.hook) {
    if (dirty.length > 0) {
      console.error(`no gate:commit stamp for HEAD and the tree is dirty (${dirty.slice(0, 5).join(', ')}); commit or stash these first`);
      return 2;
    }
    if (!hookMayRunT1(recentCommitStamps(cwd))) {
      console.error('no gate:commit stamp for HEAD: run corepack pnpm gate:commit first');
      return 2;
    }
  }
  const head = gitOk(cwd, ['rev-parse', 'HEAD']) ?? '';
  const freeDisk = (): number => { try { const f = statfsSync(cwd); return Math.round((f.bavail * f.bsize) / 2 ** 30); } catch { return -1; } };
  const sys = (): { freeRamMb: number; freeDiskGb: number; load1: number; overlapGates: number } => ({ freeRamMb: Math.round(freemem() / 2 ** 20), freeDiskGb: freeDisk(), load1: Math.round((loadavg()[0] ?? 0) * 100) / 100, overlapGates: overlapGates(cwd) });
  // An in-progress summary is written before every stage: a run killed mid-stage leaves it (complete:false) so the report says where it died.
  const progress: Progress = (res, tl, running) => {
    try { writeStamp(cwd, 'gate-summary.json', buildGateSummary({ results: res, tails: tl, totalSec: Math.round((performance.now() - wall0) / 1000), head, finishedAt: new Date().toISOString(), complete: false, running, ...sys() })); } catch { /* evidence only */ }
  };
  const { results, tails, outputs, failedTail } = await runT1Steps(a, cwd, log, progress);
  results.sort((x, y) => (T1_STEPS as readonly string[]).indexOf(x.name) - (T1_STEPS as readonly string[]).indexOf(y.name));
  const failed = results.filter((r) => r.code !== 0);
  const totalSec = Math.round((performance.now() - wall0) / 1000);
  try {
    writeStamp(cwd, 'gate-summary.json', buildGateSummary({ results, tails, outputs, totalSec, head, finishedAt: new Date().toISOString(), ...sys() }));
  } catch {
    // the summary is evidence only; never change the gate result
  }
  printCommitReport(a, { results, failed, totalSec, key: key0, dirty, outputs });
  if (!a.hook && process.platform === 'darwin') recordMacRun(cwd, { kind: 'gate', verdict: failed.length ? 'red' : 'ok', code: failed.length ? 1 : 0, ...(failed[0] ? { stage: failed[0].name } : {}) });
  if (failed.length) {
    const first = (failed.find((r) => r.code !== SKIPPED_EXIT) ?? failed[0]) as StepRow;
    // a step that died is judged over its whole output: the reason, and any real finding, can be far above the tail
    const full = outputs[first.name] ?? '';
    setDetail(redDetail(first.name, crashReason(full, first.code) ? full : tails[first.name] ?? failedTail, first.code));
    if (failedTail && (a.hook || (failed[0] as { name: string }).name === 'size:check')) console.error(`${(failed[0] as { name: string }).name} failed, last lines:\n${failedTail}`);
    return a.hook ? 2 : 1;
  }
  if (a.noStamp) return 0;
  if (treeKey(cwd, mode) !== key0) {
    console.error('gate:commit: the tree changed during the run; no stamp written');
    return 0;
  }
  writeStamp(cwd, name, {
    schema: 1,
    key: key0,
    tree: key0,
    head: gitOk(cwd, ['rev-parse', 'HEAD']) ?? '',
    dirty,
    steps: results.map((r) => ({ name: r.name, sec: r.sec })),
    totalSec,
    finishedAt: new Date().toISOString(),
    node: process.version,
    pnpm: spawnSync('corepack', ['pnpm', '--version'], { cwd, encoding: 'utf8' }).stdout.trim(),
  });
  return 0;
}

const lsTreeHead = (cwd: string): string => git(cwd, ['ls-tree', '-r', 'HEAD']);

/** The router's verdict line (`VERDICT: ...`) from its output, if any. */
export function verdictLine(output: string): string | undefined {
  return output.split('\n').map((l) => l.trim()).filter((l) => l.startsWith('VERDICT:')).pop();
}

/** A router run passes on exit 0, or when the e2e reporter's verdict is PUSH OK (only P2, known or flaky reds). */
export function runPassed(code: number, output: string): boolean {
  return code === 0 || (verdictLine(output) ?? '').startsWith('VERDICT: PUSH OK');
}

function runRouter(argv: string[], env: Record<string, string | undefined>, cwd: string): Promise<{ code: number; stderr: string; stdout: string }> {
  return new Promise((done) => {
    const child = spawn(argv[0] as string, argv.slice(1), { cwd, env: env as NodeJS.ProcessEnv, stdio: ['inherit', 'pipe', 'pipe'] });
    let tail = '';
    let outTail = '';
    child.stdout.on('data', (d: Buffer) => {
      process.stdout.write(d);
      outTail = (outTail + d.toString()).slice(-65536);
    });
    child.stderr.on('data', (d: Buffer) => {
      process.stderr.write(d);
      tail = (tail + d.toString()).slice(-65536);
    });
    const hi = (): void => void child.kill('SIGINT');
    const ht = (): void => void child.kill('SIGTERM');
    process.on('SIGINT', hi);
    process.on('SIGTERM', ht);
    child.on('close', (code, sig) => {
      process.off('SIGINT', hi);
      process.off('SIGTERM', ht);
      done({ code: code ?? (sig === 'SIGINT' ? 130 : 143), stderr: tail, stdout: outTail });
    });
  });
}

function baseSha(a: Args, cwd: string): string {
  const branch = gitOk(cwd, ['branch', '--show-current']);
  const ref = a.base ?? (branch === 'main' && gitOk(cwd, ['rev-parse', '--verify', 'origin/main']) ? 'origin/main' : 'main');
  return gitOk(cwd, ['merge-base', 'HEAD', ref]) ?? ref;
}

function printSelection(sel: Selection, maxTests: number): void {
  console.log(`selection${sel.broad ? ' (broad)' : ''}: @smoke + ${sel.specs.length} specs, ${sel.estTests} tests, est ${sel.estSec} s`);
  for (const s of sel.specs) console.log(`  ${s}  [${sel.reasons[s] as string}]`);
  for (const s of sel.deferred) console.log(`  deferred ${s}  [${sel.reasons[s] as string}]`);
  if (sel.removed.length) console.log(`removed specs: ${sel.removed.join(', ')}`);
  if (sel.estTests > maxTests) console.log(`warning: ${sel.estTests} tests > ${maxTests}: full lane, PC only`);
}

async function runPush(a: Args, cwd: string, env: Env): Promise<number> {
  const rules = loadRules();
  if (a.verify) {
    const base = gitOk(cwd, ['merge-base', 'HEAD', 'origin/main']);
    const changed = base
      ? git(cwd, ['diff', '--no-renames', '--name-only', base, 'HEAD']).split('\n').filter(Boolean)
      : lsTreeHead(cwd).split('\n').map((l) => l.slice(l.indexOf('\t') + 1)).filter(Boolean);
    const fp = e2eFingerprint(lsTreeHead(cwd), rules);
    const stamp = readStamp(cwd, `push-${fp}.json`);
    const v = pushVerify({ changed, rules, stampPass: stamp?.['result'] === 'pass', fp, base: base ?? 'unknown' });
    if (v.ok) console.log('gate:push --verify: ok');
    else console.error(v.message);
    return v.ok ? 0 : 2;
  }
  const refuse = refusal(env, remoteAlias(env, cwd));
  if (refuse && !a.dryRun) {
    console.error(`gate:push: ${refuse}`);
    return 2;
  }
  const maxTests = a.maxTests ?? rules.maxTests;
  const budgetSec = a.budget ?? rules.budgetSec;
  const sel = selectSpecs(changedFiles(baseSha(a, cwd)), rules, loadDurations(), listSpecs(), {
    budgetSec,
    maxTests,
    importers: buildImporters(),
    testsIn: buildTestsIn(),
  });
  const argv = routerArgv(sel);
  if (a.dryRun) {
    const key = treeKey(cwd, 'worktree');
    console.log(`T1 stamp for tree ${key.slice(0, 7)}: ${readStamp(cwd, `commit-${key}.json`) ? 'hit' : 'miss'}`);
    if (sel.noE2e) console.log('no e2e-relevant change: nothing would run');
    else {
      printSelection(sel, maxTests);
      console.log(JSON.stringify(argv));
    }
    if (refuse) console.log(`would refuse: ${refuse}`);
    return 0;
  }
  const t1 = await runCommit({ ...a, kind: 'commit', fromPush: true, hook: false, json: false, force: false }, cwd);
  if (t1 !== 0) return t1;
  if (sel.noE2e) {
    console.log('gate:push: pass (no e2e-relevant change)');
    return 0;
  }
  printSelection(sel, maxTests);
  const fp0 = e2eFingerprint(lsTreeHead(cwd), rules);
  const clean0 = !dirtyPaths(cwd).some((p) => isE2eRelevant(p, rules));
  const res = await runRouter(argv, childEnv(env), cwd);
  const ran = parseRanOn(res.stderr);
  const pass = runPassed(res.code, `${res.stdout}\n${res.stderr}`);
  const vline = verdictLine(`${res.stdout}\n${res.stderr}`);
  const clean1 = !dirtyPaths(cwd).some((p) => isE2eRelevant(p, rules));
  const fp1 = e2eFingerprint(lsTreeHead(cwd), rules);
  let why = '';
  if (!ran) why = 'no "e2e ran on:" line';
  else if (!clean0 || !clean1) why = 'e2e-relevant files are uncommitted';
  else if (fp0 !== fp1) why = 'HEAD changed during the run';
  else if (a.noStamp) why = '--no-stamp';
  if (pass && !why && ran) {
    writeStamp(cwd, `push-${fp0}.json`, {
      schema: 1,
      fp: fp0,
      head: gitOk(cwd, ['rev-parse', 'HEAD']) ?? '',
      base: baseSha(a, cwd),
      result: 'pass',
      ranOn: ran.where,
      jobId: ran.jobId ?? null,
      selected: sel.specs,
      deferred: sel.deferred,
      budgetSec,
      estSec: sel.estSec,
      finishedAt: new Date().toISOString(),
    });
  } else if (pass) console.log(`gate:push: not stamped (${why}); evidence, not a stamp`);
  console.log(summaryLine({ pass, specs: sel.specs.length, tests: sel.estTests, estSec: sel.estSec, ...(ran ? { ranOn: ran.line } : {}) }));
  if (pass && res.code !== 0 && vline) console.log(`gate:push: router exit ${String(res.code)} accepted: ${vline}`);
  return pass ? 0 : res.code;
}

export async function main(argv: string[], env: Env = process.env, cwd = process.cwd()): Promise<number> {
  let a: Args;
  try {
    a = parseArgs(argv);
  } catch (e) {
    if (e instanceof UsageError) {
      console.error(e.message);
      return 2;
    }
    throw e;
  }
  if (a.kind === 'commit' || (!a.verify && !a.dryRun)) {
    const stale = checkStaleBase(cwd, env, a.kind === 'commit' ? 'gate:commit' : 'gate:push');
    if (stale.message) console.log(stale.message);
    if (stale.refuse) return EXIT_GATE_STALE_BASE;
  }
  let detail: string | undefined;
  const code = a.kind === 'commit' ? await withGateResult(cwd, 'commit', () => runCommit(a, cwd, (d) => { detail = d; }), () => detail) : await runPush(a, cwd, env);
  if (!a.dryRun && !a.verify) recordGateEvidence(cwd, a.kind === 'commit' ? 'gate-commit' : 'e2e-specs', code);
  return code;
}

if (process.argv[1]?.endsWith('gate.ts')) {
  // A builder waiting on its gate counts as running for the stop hook (stop-agent-pool.sh).
  process.on('exit', registerBgjob(process.cwd(), process.pid, process.env, 'gate'));
}
if (process.argv[1]?.endsWith('gate.ts')) void main(process.argv.slice(2)).then((c) => process.exit(c));
