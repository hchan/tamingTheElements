/**
 * `pnpm check:builder [--base <ref>]`: the builder-only targeted check (always-5 S7). Changed files (vs base, default main, plus
 * untracked) -> `vitest related --run` + `tsc -b` + eslint on the changed files, run one after another under cpu-slot.ts so only
 * TTE_CPU_SLOTS run at once. Before a risk row goes anywhere it runs mq-add's own tests/repo guards
 * (exit 88 on a red). A risky path (risk-paths.ts) prints "risky: run full gate:fast" and runs gate:fast instead. The
 * vitest worker cap (VITEST_MAX_WORKERS, load-aware via loadEnv) applies. What the merger runs after the merge depends on its switches
 * (tools/ci/merge-queue-pure.ts `postMergeSteps`; docs/PROCESS-FLOW.md): not always gate:fast.
 */
import { spawnSync, execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { changedFiles, parseBase } from './changed-files';
import { isUiGameScanTest } from './check-pc-scan-tests';
import { flagValue, usageExit } from './flag-arg';
import { withStatusFile } from './pc-checks-status';
import { MQ_SUBJECT_RE, queueFrontFile, queuePath } from './mq-queue-front';
import { cacheDisabled, hitLine, lookup, makeCtx, record } from './gate-cache';
import { loadEnv } from './gate-steps';
import { realRefreshDeps, refreshBase } from './check-builder-refresh';
import { classify } from './risk-paths';
import { dataFileTests } from './data-file-tests';
import { domAffectedTests, loadUiSources } from './dom-affected-tests';
import { precheckSteps, precheckThenSubmit } from './check-builder-precheck';
import { decidePlacement } from './check-builder-route';
import { failingTests } from './mq-add-guards-precheck-pure';
import { realGuardDeps, touchedGuards, type TouchedGuards } from './mq-add-guards-precheck';
import { needsCleanTree } from './clean-tree-test';
import { queueLength, runWithRc124Requeue } from './rc124-requeue';
import { EXIT_PC_BUSY } from './pc-gate-logic';
import { cacheFile, readCache } from './pc-probe';
import { EXIT_PC_NOT_RUN, realPcDeps, remoteConfigured, repoRoot, runOnPc } from './gate-pc';
import { ensureNodeModules } from './link-node-modules';
import { ownerId } from '../gpu-queue/client';
import { runWithResultFile } from './check-builder-result';
import { currentLoad1, loadRefusal, EXIT_LOAD_REFUSED } from './check-builder-load';
import { loadavg } from 'node:os';
import { SUBMITTED_RE, appendRow, markQueued } from './builder-gate-ledger';

const LINTABLE = /\.(ts|tsx|mts|cjs|js|mjs)$/;
const TESTABLE = /\.(ts|tsx|mts|js|mjs)$/;

const IDEA_GUARDS = ['tests/repo/ideas-links.test.ts', 'tests/repo/e2e-idea-paths.test.ts', 'tests/repo/docs-idea-paths.test.ts', 'tests/repo/ideas-no-done-twin.test.ts'];

/** Whole-tree guard tests that `vitest related` never selects; each is chosen by the kind of file that changed. */
const DOC_PIN_RE = /^(docs-claims-.*|.*-doc)\.test\.ts$/;
const listRepoTests = (): string[] => { try { return readdirSync('tests/repo'); } catch { return []; } };
const readRepoTest = (f: string): string => { try { return readFileSync(`tests/repo/${f}`, 'utf8'); } catch { return ''; } };
/** Matched by the scanner rule but not added: gate only names fixture paths and takes 3 s; touched-specs belongs to the e2e-spec rule below. */
export const NOT_ADDED_SCANNERS: readonly string[] = ['gate.test.ts', 'touched-specs.test.ts'];

export function repoGuardTests(live: readonly string[], exists: (p: string) => boolean = existsSync, repoTestFiles: () => readonly string[] = listRepoTests): string[] {
  const out: string[] = [];
  // A src/ or tools/ change broke whole-tree doc pins (a line count, an import claim) that only the 351 s PC gate caught (2026-12-19).
  if (live.some((p) => p.startsWith('src/') || p.startsWith('tools/'))) out.push(...repoTestFiles().filter((f) => DOC_PIN_RE.test(f)).sort().map((f) => `tests/repo/${f}`));
  // Scanners read src/ from disk, so no import edge selects them (ui-class-css-rule went red only on the PC, 2026-12-28). Same selector as check:pc.
  if (live.some((p) => /^src\/(ui|game)\//.test(p))) out.push(...repoTestFiles().filter((f) => f.endsWith('.test.ts') && !NOT_ADDED_SCANNERS.includes(f) && isUiGameScanTest(f, readRepoTest(f))).sort().map((f) => `tests/repo/${f}`));
  if (live.some((p) => p.endsWith('.md') || p === '.gitignore')) out.push('tests/repo/links.test.ts');
  if (live.some((p) => p.startsWith('ideas/'))) out.push('tests/repo/ideas-no-todo-body.test.ts');
  // Idea moves broke a spec comment citing a moved idea and left a done idea with a brainstorm twin (2026-12-19, 12-minute PC rounds lost).
  if (live.some((p) => p.startsWith('ideas/'))) out.push(...IDEA_GUARDS.filter((g) => exists(g)));
  if (live.some((p) => /^tests\/repo\/[^/]+\.test\.ts$/.test(p))) out.push('tests/repo/spawn-timeout-guard.test.ts');
  // A new e2e spec without its tools/ci/test-tiers.json entry reddened the PC unit gate (2026-12-12); `related` cannot see the JSON.
  if (live.some((p) => /^tests\/e2e\/[^/]+\.spec\.ts$/.test(p))) out.push('tests/repo/test-tiers.test.ts', 'tests/repo/touched-specs.test.ts', 'tests/repo/e2e-inline-raf-guard.test.ts');
  return [...new Set(out)];
}

interface BuilderPlan {
  risky: boolean;
  reason: string;
  /** pnpm argument lists, run in order. */
  steps: string[][];
}

/** Pure planner: changed list -> pnpm argv lists. `exists` filters deleted paths. */
export function planBuilder(changed: readonly string[], exists: (p: string) => boolean = existsSync, domSources: () => ReadonlyMap<string, string> = loadUiSources, repoTestFiles: () => readonly string[] = listRepoTests): BuilderPlan {
  const verdict = classify(changed);
  if (verdict.risk === 'risky') return { risky: true, reason: verdict.reason, steps: [['gate:fast']] };
  const live = changed.filter((p) => exists(p));
  const steps: string[][] = [];
  const tests = live.filter((p) => TESTABLE.test(p));
  if (tests.length) steps.push(['exec', 'vitest', 'related', '--run', '--passWithNoTests', ...tests]);
  // A dom test that imports a changed ui/game module but was not edited went red on the PC gate (dom-affected-builder-check-1216).
  const domTests = live.some((p) => /^src\/(ui|game)\//.test(p)) ? domAffectedTests(live, domSources()).filter((t) => !live.includes(t)) : [];
  if (domTests.length) steps.push(['exec', 'vitest', 'run', '--project', 'dom', ...domTests]);
  // JSON read at runtime is invisible to `related`: run the repo tests that name it (data-file-tests.ts).
  const dataTests = dataFileTests(live);
  if (dataTests.length) steps.push(['exec', 'vitest', 'run', '--project', 'repo', ...dataTests]);
  // Whole-tree guards (links, done-idea TODO bodies, spawn timeouts) scan every file, so `related` misses them.
  const guards = repoGuardTests(live, existsSync, repoTestFiles).filter((g) => !dataTests.includes(g));
  if (guards.length) steps.push(['exec', 'vitest', 'run', '--project', 'repo', ...guards]);
  // `pnpm typecheck`, the command merge:queue runs (pinned by tests/repo/builder-typecheck-matches-merge.test.ts).
  steps.push(['typecheck']);
  const lint = live.filter((p) => LINTABLE.test(p));
  if (lint.length) steps.push(['exec', 'eslint', '--cache', '--cache-strategy', 'content', '--cache-location', '.scratch/eslintcache', ...lint]);
  // Two probe-test branches merged with layering errors (src/game test importing src/ui and back) because only typecheck ran (builder-check-depcruise-1216).
  if (live.some((p) => /^src\/.*\.ts$/.test(p))) steps.push(['depcruise']);
  return { risky: false, reason: verdict.reason, steps };
}

/**
 * Risky and --pc-only runs go straight to the PC, which costs a 12-minute round per red; the whole-tree guards take about 1 s locally.
 * Pure decision: run the guards (injected runner returns the exit status) and say whether to submit. A red never submits.
 */
export function preflightGuards(changed: readonly string[], run: (guards: string[]) => number, exists: (p: string) => boolean = existsSync, repoTestFiles: () => readonly string[] = listRepoTests): { submit: boolean; guards: string[]; status: number } {
  const guards = repoGuardTests(changed.filter((p) => exists(p)), exists, repoTestFiles);
  if (!guards.length) return { submit: true, guards, status: 0 };
  const status = run(guards);
  return { submit: status === 0, guards, status };
}

function realGuardRun(guards: string[]): number {
  const r = spawnSync('corepack', ['pnpm', 'exec', 'vitest', 'run', '--project', 'repo', ...guards], { stdio: 'inherit', env: loadEnv(), timeout: 300_000 });
  return r.status ?? 1;
}

export { parseBase };

/** A tests/repo guard that mq-add runs is red; nothing was submitted. */
export const EXIT_GUARDS_RED = 88;

/** mq-add's guard precheck of HEAD, before anything goes to the PC: EXIT_GUARDS_RED on a red, undefined to carry on. Only a green run is called a pass. */
export function mqGuardsFirst(run: () => TouchedGuards = () => touchedGuards('HEAD', realGuardDeps(loadEnv())), log: (s: string) => void = (s) => { console.log(s); }): number | undefined {
  const r = run();
  if (r.state === 'green') { log(`check:builder: mq-add guards green (${String(r.guards.length)} test files)`); return undefined; }
  if (r.state !== 'red') { log(`check:builder: mq-add guards NOT run, not a pass (${r.why}); carrying on`); return undefined; }
  log(r.output);
  const names = failingTests(r.output);
  if (!names.length && r.output.includes('No test files found')) { log('check:builder: mq-add guards NOT run, not a pass (vitest found no test files); carrying on'); return undefined; }
  log(`check:builder FAIL: tests/repo guards that mq-add runs are red; nothing submitted (exit ${String(EXIT_GUARDS_RED)}):\n${names.map((n) => `  ${n}`).join('\n') || '  (no FAIL line parsed; read the vitest output above)'}`);
  return EXIT_GUARDS_RED;
}

export { EXIT_PC_BUSY };
/** Bounded pause before the one busy retry: wait-until.sh with a probe that never succeeds, so it ends at its timeout (124). No bare sleep loop. */
export const BUSY_RETRY_WAIT_SEC = 60;
export function realBusyPause(): void {
  spawnSync('sh', [resolve(repoRoot(), 'tools/ci/wait-until.sh'), '--timeout', String(BUSY_RETRY_WAIT_SEC), '--interval', String(BUSY_RETRY_WAIT_SEC), '--', 'false'], { stdio: 'inherit', env: { ...process.env, TTE_WAIT_UNTIL_OK: '1' } });
}

/** --pc-only: the router exits 95 when the PC is busy; retry once after a bounded pause and report 95 only if the retry is busy too. Never the Mac. */
export async function runPcRetryOnBusy(run: () => Promise<number | undefined>, pause: () => void = realBusyPause): Promise<number | undefined> {
  const rc = await run();
  if (rc !== EXIT_PC_BUSY) return rc;
  console.log(`check:builder: PC busy (95); retrying once after a bounded ${String(BUSY_RETRY_WAIT_SEC)} s wait`);
  pause();
  return run();
}

/** True when a not-run PC output says the PC-side `git worktree` creation failed (transient; any other reason is not retried). */
export function isWorktreeFailure(text: string): boolean {
  return /git worktree failed/i.test(text);
}

/** The PC-side git error line (`fatal:` or `error:`) from a not-run output, when present. */
export function gitErrorLine(text: string): string | undefined {
  return text.split('\n').map((l) => l.trim()).find((l) => /^(fatal|error):/i.test(l));
}

export interface PcAttempt { rc: number | undefined; text: string }

/** --pc-only: a not-run (94) caused by "git worktree failed" is retried once after a bounded pause; exit 94 again if it fails twice. Other reasons are not retried. */
export async function runPcRetryOnWorktreeFail(run: () => Promise<PcAttempt>, pause: () => void = realBusyPause, log: (s: string) => void = (s) => { console.log(s); }): Promise<number | undefined> {
  const first = await run();
  if (first.rc !== EXIT_PC_NOT_RUN || !isWorktreeFailure(first.text)) return first.rc;
  const err = gitErrorLine(first.text);
  log(`check:builder: PC git worktree failed${err ? ` (${err})` : ''}; retrying once after a bounded ${String(BUSY_RETRY_WAIT_SEC)} s wait`);
  pause();
  const second = await run();
  if (second.rc === EXIT_PC_NOT_RUN) {
    const err2 = gitErrorLine(second.text);
    if (err2) log(`check:builder: retry failed too: ${err2}`);
  }
  return second.rc;
}


/** PC jobs waiting, from the shared cached probe (no new ssh); undefined when there is no fresh cache entry. */
export function cachedQueueLength(root: string): number | undefined {
  try { return queueLength(readCache(cacheFile(root), Date.now(), 120)?.queued); } catch { return undefined; }
}

/** One-line refusal when HEAD lacks commits of main (a stale base shows reds main already fixed) or the count could not be measured (undefined); undefined when fresh or allowed. */
export function staleBaseLine(behind: number | undefined, allow = false): string | undefined {
  if (allow) return undefined;
  if (behind === undefined) return 'check:builder: could not measure commits behind main (git failed); merge main and retry, or set TTE_GATE_ALLOW_STALE=1.';
  if (!(behind > 0)) return undefined;
  return `check:builder: branch is ${String(behind)} commit(s) behind main; run git merge main first (TTE_GATE_ALLOW_STALE=1 to skip).`;
}

/** Commits HEAD lacks from main; undefined when git throws or prints a non-number. */
export function parseBehind(out: string): number | undefined {
  const n = Number(out.trim());
  return out.trim() !== '' && Number.isFinite(n) ? n : undefined;
}

function behindMain(): number | undefined {
  try {
    return parseBehind(execFileSync('git', ['rev-list', '--count', 'HEAD..main'], { encoding: 'utf8', timeout: 30_000, stdio: ['ignore', 'pipe', 'ignore'] }));
  } catch { return undefined; }
}

/** --pc-only: record the submitted job in the tte-gate ledger so coord:tick can collect the verdict after this wrapper dies (builder-gate-ledger.ts). Best effort. */
export function ledgerDeps(d: ReturnType<typeof realPcDeps>, subject: string | undefined): ReturnType<typeof realPcDeps> {
  return {
    ...d,
    out: (s) => {
      d.out(s);
      const id = SUBMITTED_RE.exec(s)?.[1];
      if (!id) return;
      try {
        const repo = repoRoot();
        const git = (a: string[]): string => execFileSync('git', a, { cwd: repo, encoding: 'utf8', timeout: 30_000 }).trim();
        const dir = resolve(git(['rev-parse', '--path-format=absolute', '--git-common-dir']), 'tte-gate');
        appendRow(dir, { jobId: id, branch: git(['rev-parse', '--abbrev-ref', 'HEAD']), sha: d.sha, owner: ownerId(process.env, repo), submittedAt: Date.now(), waiterPid: process.pid, ...(subject !== undefined ? { subject } : {}) });
      } catch { /* the ledger is an extra; the wrapper still waits */ }
    },
  };
}

/** Mirrors the PC job's printed lines into the per-branch status file (pc-checks-status.ts, read by `pnpm pc:checks`). */
function tracked(d: ReturnType<typeof realPcDeps>): ReturnType<typeof realPcDeps> {
  return { ...d, out: withStatusFile(d.out, process.cwd()) };
}

export const BUILDER_USAGE = 'usage: check:builder [--base <ref>] [--pc-only] [--mac] [--force] [--no-cache] [--pc-only --mq-subject "Merge <what> (<WP id>)"]';

export async function main(argv: readonly string[] = process.argv.slice(2)): Promise<number> {
  const bad = usageExit(argv, BUILDER_USAGE, ['--pc-only', '--mac', '--force', '--no-cache'], ['--base', '--mq-subject']);
  if (bad) return bad;
  const mqSubject = flagValue(argv, '--mq-subject');
  if (mqSubject !== undefined && (!argv.includes('--pc-only') || !MQ_SUBJECT_RE.test(mqSubject))) {
    console.error(`--mq-subject needs --pc-only and a subject like "Merge <what> (<WP id>)"\n${BUILDER_USAGE}`);
    return 2;
  }
  const nm = ensureNodeModules(process.cwd());
  if (!nm.ok) { console.error(nm.message); return 2; }
  if (nm.linked) console.log(`check:builder: linked node_modules -> ${nm.linked}`);
  const busy = loadRefusal(currentLoad1(process.env, () => loadavg()[0] ?? 0));
  if (busy) { console.log(busy); return EXIT_LOAD_REFUSED; }
  const allowStale = process.env['TTE_GATE_ALLOW_STALE'] === '1';
  const refreshed = refreshBase(behindMain(), allowStale, realRefreshDeps());
  if (refreshed) { console.log(refreshed.message); if (refreshed.rc !== undefined) return refreshed.rc; }
  const stale = staleBaseLine(behindMain(), allowStale);
  if (stale) { console.log(stale); return 9; }
  const base = parseBase(argv);
  const changed = changedFiles(base);
  const plan = planBuilder(changed);
  if (plan.risky) console.log(`risky: run full gate:fast (${plan.reason})`);
  // The risky path delegates to gate:fast, which has its own cache; the builder stamp is only for the targeted run.
  const ctx = plan.risky || cacheDisabled(argv, process.env) ? undefined : makeCtx(process.cwd(), base);
  const hit = ctx && lookup(ctx, 'builder');
  if (hit) {
    console.log(hitLine('check:builder', hit));
    return 0;
  }
  // Route (offload-routes.json check:builder): PC first when a remote is set and the tree is committed; runOnPc falls back
  // (returns undefined) when the PC is unreachable or busy, and a red PC result is final.
  const pcOnly = argv.includes('--pc-only');
  const dirty = execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).trim() !== '';
  // Seconds, and first: a red here would make mq-add refuse the commit after a long PC round.
  const guardsRed = plan.risky ? mqGuardsFirst() : undefined;
  if (guardsRed !== undefined) return guardsRed;
  // Risk rows under tools/ci or tests/repo: also run the related repo tests in a clean Linux-like worktree of HEAD (clean-tree-test.ts).
  if (plan.risky && needsCleanTree(changed)) {
    if (dirty) console.log('check:builder: tree not committed; skipping test:clean-tree (commit first)');
    else {
      const ct = spawnSync('corepack', ['pnpm', 'test:clean-tree', '--base', base], { stdio: 'inherit', env: loadEnv() });
      if (ct.status !== 0) { console.log('check:builder FAIL: pnpm test:clean-tree'); return ct.status ?? 1; }
    }
  }
  if (pcOnly && !plan.risky) { console.log('check:builder: not a risk row; use check:pc'); return 2; }
  if (plan.risky) {
    // Local eslint of changed files plus the affected repo tests (gate:fast's selector) before any PC round (risk-gate-local-precheck-1220).
    const local = precheckThenSubmit(precheckSteps(changed, base, (live) => repoGuardTests(live)), (st) => spawnSync('corepack', ['pnpm', ...st.args], { stdio: 'inherit', env: loadEnv(), timeout: 300_000 }).status ?? 1, () => 0);
    if (!local.submit) { console.log(`check:builder FAIL: local precheck step ${local.failed ?? '?'} (failing file:line or test names above); nothing submitted`); return local.status || 1; }
    const pre = preflightGuards(changed, realGuardRun);
    if (!pre.submit) { console.log(`check:builder FAIL: repo guards before the PC submit (${pre.guards.join(' ')}); nothing submitted`); return pre.status || 1; }
  }
  const where = decidePlacement({ risky: plan.risky, remoteConfigured: remoteConfigured(repoRoot()), pcReachable: true, treeCommitted: !dirty, forceMac: argv.includes('--mac') || process.env['TTE_BUILDER_PLACEMENT'] === 'mac', pcOnly });
  console.log(`check:builder placement: ${where.placement} (${where.reason})`);
  if (where.placement === 'none') return 94;
  if (where.placement === 'pc') {
    const attempt = async (): Promise<PcAttempt> => {
      const deps = tracked(pcOnly ? ledgerDeps(realPcDeps(repoRoot()), mqSubject) : realPcDeps(repoRoot()));
      let text = '';
      const out = deps.out;
      deps.out = (s) => { text += s; out(s); };
      return { rc: await runOnPc(deps), text };
    };
    const once = (): Promise<number | undefined> => runWithRc124Requeue(async () => (await runPcRetryOnWorktreeFail(attempt)), () => cachedQueueLength(repoRoot()));
    const rc = pcOnly ? await runPcRetryOnBusy(once) : (await attempt()).rc;
    if (rc !== undefined) {
      if (rc === 0 && ctx) record(ctx, 'builder');
      if (rc === 0 && mqSubject !== undefined) {
        const branch = execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8', timeout: 30_000 }).trim();
        console.log(`check:builder: queued ${branch} at position ${String(queueFrontFile(queuePath(), branch, mqSubject))}`);
        // The collector must not mq-add this branch a second time.
        try { markQueued(join(execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: repoRoot(), encoding: 'utf8', timeout: 30_000 }).trim(), 'tte-gate'), branch, execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', timeout: 30_000 }).trim()); } catch { /* ledger is an extra */ }
      }
      return rc;
    }
    if (pcOnly) { console.log('check:builder: PC unusable and --pc-only forbids the Mac fallback'); return 94; }
  }
  const env = loadEnv();
  for (const args of plan.steps) {
    const r = spawnSync('corepack', ['pnpm', ...(plan.risky ? [...args, '--base', base, ...argv.filter((a) => a === '--force')] : args)], { stdio: 'inherit', env });
    if (r.status !== 0) { console.log(`check:builder FAIL: pnpm ${args.slice(0, 3).join(' ')}`); return r.status ?? 1; }
  }
  if (ctx) record(ctx, 'builder');
  console.log('check:builder pass (merge:queue runs its own post-merge check)');
  return 0;
}

if (process.argv[1]?.endsWith('check-builder.ts')) void runWithResultFile(() => main()).then((c) => process.exit(c));
