/**
 * Red-main fixer, pure logic (always-5 S19; plan: ~/claudetmp/plans/always-5/s19-redmain-fix-build-plan.md). No fs, git, clock or claude here:
 * `now` is passed in. Reuses the nightly fixer's fences (nightly-fix-logic) and the S18 decision table (redmain-state); the orchestrator is redmain-fix.ts.
 * The path allowlist is the nightly one (src/ minus src/core, tests/e2e): tests/unit and tests/dom do not exist (vitest tests sit beside src/).
 */
import { join } from 'node:path';
import {
  addsSkipMarkers, claudeArgs, errorSig, forbiddenTouched, normalizeDiff, normalizePath, noProgress, parseTriage, scrub, spendAllowed, triage,
  type RoundSig,
} from './nightly-fix-logic';
import { visualTouched } from './nightly-fix-state';
import type { PcGateStatus } from './pc-gate-logic';
import { MAX_ROUNDS, type Culprit } from './redmain-state';

export const FIX_WT = join('.scratch', 'redmain-fix-wt');
const BRANCH_PREFIX = 'redmain-fix/';
export const WINDOW = { startHour: 7, stopHour: 22 } as const;
export const STATUS_NAME = 'redmain-status.json';
export const MAX_LAND_ATTEMPTS = 3;
const PROMPT_DIFF_BYTES = 12_000;
export const fixBranch = (tested: string): string => `${BRANCH_PREFIX}${tested.slice(0, 10)}`;
export const fixSubject = (tested: string): string => `red-main fix ${tested.slice(0, 7)} (redmain-fix)`;
export const mergeSubjectFor = (tested: string): string => `Merge red-main fix ${tested.slice(0, 7)} (redmain-fix)`;
/** Local 07:00 <= t < 22:00 (the nightly window 22:30-07:00 stays the nightly fixer's). */
export const inFixerWindow = (now: Date, localMinutes?: number): boolean => {
  const h = localMinutes === undefined ? now.getHours() : Math.floor(localMinutes / 60);
  return h >= WINDOW.startHour && h < WINDOW.stopHour;
};
export const isAutomationSubject = (s: string): boolean => /\((nightly-fix|redmain-fix)\)$|red-main\)$|^Merge nightly fixes /.test(s.trim());

// ---- failures ----
export type FailKind = 'core' | 'dom' | 'repo' | 'e2e' | 'step' | 'fenced';
export function failKind(f: string): FailKind {
  const n = normalizePath(f);
  if (/^src\/core(\/|$)/.test(n) || /^tests\/(sim|fixtures|legacy|oracle|browser|visual)(\/|$)/.test(n)) return 'fenced';
  if (/^tests\/e2e\//.test(n) || /\.spec\.ts$/.test(n)) return 'e2e';
  if (/^tests\/(repo|lint)\//.test(n)) return 'repo';
  if (/\.dom\.test\.ts$/.test(n)) return 'dom';
  if (/\.test\.ts$/.test(n)) return 'core';
  return 'step';
}
export function splitFailures(failed: readonly string[]): { fixable: string[]; fenced: string[] } {
  const fenced = failed.filter((f) => failKind(f) === 'fenced');
  return { fixable: failed.filter((f) => !fenced.includes(f)), fenced };
}
/** How to re-run one failing file on the tested tree. Never the Mac for e2e (router --pc, pcOnly); null for a step (gate:commit, typecheck...). */
export function probeArgv(f: string): { argv: string[]; env: Record<string, string>; pcOnly: boolean } | null {
  const k = failKind(f);
  const slot = ['corepack', 'pnpm', 'exec', 'tsx', 'tools/ci/cpu-slot.ts', '--'];
  if (k === 'core' || k === 'dom' || k === 'repo') {
    return { argv: [...slot, 'pnpm', 'exec', 'vitest', 'run', '--project', k, normalizePath(f)], env: { VITEST_MAX_WORKERS: '2' }, pcOnly: false };
  }
  if (k === 'e2e') {
    const p = normalizePath(f);
    return { argv: ['corepack', 'pnpm', 'exec', 'tsx', 'tools/ci/e2e-route.ts', 'run', '--pc', '--', p.includes('/') ? p : `tests/e2e/${p}`], env: {}, pcOnly: true };
  }
  return null;
}

// ---- diff guard ----
/** Nightly fences plus images, CSS and snapshots. */
export const redmainForbidden = (paths: readonly string[]): string[] => [...new Set([...forbiddenTouched(paths), ...visualTouched(paths)])];
const EXPECT = /\bexpect(\.soft|\.poll)?\s*\(/;
const EXTRA_WEAKEN = /\.(skipIf|runIf)\s*\(|\{[^}]*\b(skip|only)\s*:\s*true\b/;
export const isTestFile = (p: string): boolean => /\.(test|spec)\.ts$/.test(p) || /^tests\/e2e\//.test(p);
/** Reasons a staged diff (`-U0`) plus deleted file names would fake a green: skip/only/fixme/fails markers, expect( lost in one file, deleted test files. */
export function weakensTests(diffU0: string, deletedFiles: readonly string[]): string[] {
  const out = addsSkipMarkers(diffU0);
  const net = new Map<string, number>();
  let file = '';
  for (const l of diffU0.split('\n')) {
    if (l.startsWith('+++ ')) file = l.slice(4).replace(/^b\//, '').trim();
    else if (l.startsWith('--- ')) continue;
    else if (l.startsWith('+')) {
      if (EXTRA_WEAKEN.test(l)) out.push(l.slice(1).trim().slice(0, 120));
      if (EXPECT.test(l)) net.set(file, (net.get(file) ?? 0) + 1);
    } else if (l.startsWith('-') && EXPECT.test(l)) net.set(file, (net.get(file) ?? 0) - 1);
  }
  for (const [f, n] of net) if (n < 0) out.push(`${f}: net loss of ${String(-n)} expect( line(s)`);
  for (const f of deletedFiles) if (isTestFile(f)) out.push(`deleted test file ${f}`);
  return [...new Set(out)];
}

// ---- prompt and claude ----
export type PromptInput = {
  round: number;
  failures: { file: string; error: string }[];
  culprit: { sha: string; subject: string; paths: readonly string[]; diff: string } | null;
  previous: string;
};
export function buildRedmainPrompt(i: PromptInput): string {
  const diff = scrub(i.culprit?.diff ?? '');
  const shown = diff.length > PROMPT_DIFF_BYTES ? `${diff.slice(0, PROMPT_DIFF_BYTES)}\n[truncated]` : diff;
  return [
    `You are fixing a red main of tamingTheElements (Phaser 4 + TypeScript; deterministic sim in src/core). Round ${String(i.round)} of ${String(MAX_ROUNDS)}; take a different approach than earlier rounds.`,
    ...i.failures.map((f) => `Failing: ${f.file}\nError:\n${scrub(f.error).slice(0, 1500)}`),
    i.culprit
      ? `Likely culprit merge ${i.culprit.sha.slice(0, 7)}: ${i.culprit.subject}\nFiles (up to 40): ${i.culprit.paths.slice(0, 40).join(', ')}\nDiff of its src/ and tests/ parts:\n${shown}\nIts idea file under ideas/ may say whether the behaviour change was intended.`
      : '',
    'Fix the code the merge broke with the smallest change in src/ outside src/core or tests/e2e. Change a test only if the merge intentionally changed behaviour (its idea file says so); keep or strengthen its assertions.',
    'Hard stops: never edit src/core and its tests, tests/fixtures, SIM_VERSION, tools/** (including known-red.json), tests/repo/**, images, CSS, snapshots, docs/REPO-MAP.md, the asset manifest, package.json, lockfiles, eslint/tsconfig/playwright/vitest config, .claude, .github or anything credential-like. If the fix needs one of those, change nothing and answer needs-human.',
    'Do not add .skip/.only/.fixme/.todo/.fails/skipIf/test.fail/xit/retries or delete or loosen expect( lines; the harness rejects such diffs. File tools only; the harness runs the tests, gate:fast and the merge.',
    i.round > 1 && i.previous ? `Your previous attempt did not turn it green. Re-run output:\n${scrub(i.previous)}` : '',
    'End your answer with exactly one line: TRIAGE: {"verdict":"fixed|flaky|needs-human","reason":"<one sentence>"}',
  ].filter(Boolean).join('\n\n');
}
export const redmainClaudeArgv = (prompt: string, home?: string): string[] => ['claude', ...claudeArgs(prompt, home)];
export { parseTriage };

// ---- status ----
export type RedmainState = 'idle' | 'fixing' | 'landed' | 'verified' | 'fixed' | 'needs-human' | 'flaky' | 'not-run' | 'stopped';
export type RedmainStatus = {
  schema: 1; redKey: string | null; tested: string | null; state: RedmainState; culprit: Culprit | null; rounds: number;
  fixerFailedRounds: number; sigs: RoundSig[]; branch: string | null; landedSha: string | null; specs: string[]; landAttempts: number;
  reason: string; updatedAt: string;
  /** Explicit result of the last pass: `acted`, `green`, `cannot-act:<reason>` or `waiting:<reason>` ('' before the first pass). */
  outcome: string;
};
export const EMPTY_REDMAIN: RedmainStatus = {
  schema: 1, redKey: null, tested: null, state: 'idle', culprit: null, rounds: 0, fixerFailedRounds: 0, sigs: [], branch: null,
  landedSha: null, specs: [], landAttempts: 0, reason: '', updatedAt: '', outcome: '',
};
export function parseRedmainStatus(v: unknown): RedmainStatus {
  const o = v as Partial<RedmainStatus> | null;
  if (!o || typeof o !== 'object' || o.schema !== 1) return { ...EMPTY_REDMAIN };
  const num = (n: unknown): number => (typeof n === 'number' && Number.isInteger(n) && n >= 0 ? n : 0);
  const str = (s: unknown): string | null => (typeof s === 'string' ? s : null);
  return {
    ...EMPTY_REDMAIN, redKey: str(o.redKey), tested: str(o.tested), state: typeof o.state === 'string' ? o.state : 'idle',
    culprit: o.culprit && typeof o.culprit === 'object' ? o.culprit : null, rounds: num(o.rounds), fixerFailedRounds: num(o.fixerFailedRounds),
    sigs: Array.isArray(o.sigs) ? o.sigs : [], branch: str(o.branch), landedSha: str(o.landedSha),
    specs: Array.isArray(o.specs) ? o.specs.filter((s): s is string => typeof s === 'string') : [], landAttempts: num(o.landAttempts),
    reason: str(o.reason) ?? '', updatedAt: str(o.updatedAt) ?? '', outcome: str(o.outcome) ?? '',
  };
}

// ---- tick decisions ----
export type Step = { kind: 'off' | 'outside-window' | 'idle' | 'wait-gate' | 'mark-fixed' | 'sticky' | 'decide'; reason: string; reset?: boolean; failedRound?: boolean };
export function nextStep(i: {
  enabled: boolean; now: Date; localMinutes?: number; pc: Pick<PcGateStatus, 'state' | 'sha' | 'firstRedSha' | 'failed'>; rm: RedmainStatus; landedInTested: boolean;
}): Step {
  if (!i.enabled) return { kind: 'off', reason: '.claude/red-main.on absent' };
  if (!inFixerWindow(i.now, i.localMinutes)) return { kind: 'outside-window', reason: 'outside 07:00-22:00' };
  const { pc, rm } = i;
  const landed = rm.state === 'landed' && rm.landedSha !== null;
  if (pc.state === 'pass') {
    if (landed && i.landedInTested) return { kind: 'mark-fixed', reason: 'gate green on a main containing the landed fix' };
    return landed ? { kind: 'wait-gate', reason: 'fix landed, waiting for a gate on a sha containing it' } : { kind: 'idle', reason: 'main is green' };
  }
  if (pc.state !== 'red') return { kind: 'wait-gate', reason: `gate state ${pc.state ?? 'unknown'}` };
  if (rm.redKey !== pc.firstRedSha) return { kind: 'decide', reason: 'new red streak', reset: true };
  if (rm.state === 'needs-human') return { kind: 'sticky', reason: `needs-human: ${rm.reason.replace(/^(needs-human: )+/, '')}` };
  if (landed) {
    return i.landedInTested ? { kind: 'decide', reason: 'still red after the landed fix', failedRound: true } : { kind: 'wait-gate', reason: 'fix landed, waiting for a gate on a sha containing it' };
  }
  return { kind: 'decide', reason: 'red' };
}
export function spendStop(spent: { rounds: number; failClosed?: string }, rmRounds: number): string | null {
  if (spent.failClosed) return spent.failClosed;
  if (!spendAllowed(spent.rounds)) return `day spend cap reached (${String(spent.rounds)} rounds)`;
  if (rmRounds >= MAX_ROUNDS) return `${String(rmRounds)} rounds spent on this red, cap ${String(MAX_ROUNDS)}`;
  return null;
}
export type RoundVerdict = 'land' | 'retry' | 'needs-human' | 'flaky' | 'not-run';
export function roundVerdict(i: {
  headMoved: boolean; forbidden: string[]; weak: string[]; agent: 'fixed' | 'flaky' | 'needs-human' | 'none'; diffEmpty: boolean; probeExit: number; stuck: boolean;
}): { verdict: RoundVerdict; reason: string } {
  if (i.headMoved) return { verdict: 'needs-human', reason: 'the agent moved HEAD' };
  if (i.forbidden.length) return { verdict: 'needs-human', reason: `diff touched forbidden paths: ${i.forbidden.join(', ')}` };
  if (i.weak.length) return { verdict: 'needs-human', reason: `diff weakens tests: ${i.weak.join('; ')}` };
  if (i.probeExit !== 0 && i.probeExit !== 1) return { verdict: 'not-run', reason: `probe exit ${String(i.probeExit)} (not run; never rerun on the Mac)` };
  const t = triage({ round: 1, forbidden: [], agent: i.agent, diffEmpty: i.diffEmpty, rerunExit: i.probeExit, noProgress: i.stuck });
  const verdict: RoundVerdict = t.outcome === 'fixed' ? 'land' : t.outcome === 'retry' ? 'retry' : t.outcome === 'flaky' ? 'flaky' : 'needs-human';
  return { verdict, reason: t.reason };
}
export { errorSig, noProgress, normalizeDiff };

// ---- dry run ----
export type DryRunInput = {
  enabled: boolean; now: Date; localMinutes?: number; nightlyLockHeld: boolean; pc: Pick<PcGateStatus, 'state' | 'sha' | 'firstRedSha' | 'lastGreenSha' | 'failed'>;
  fenced: string[]; decision: string; spentRounds: number; rmRounds: number; probes: string[][]; claudeArgv: string[]; prompt: string; tested: string;
};
export function dryRunLines(i: DryRunInput): string[] {
  const lm = i.localMinutes ?? i.now.getHours() * 60 + i.now.getMinutes();
  const hh = `${String(Math.floor(lm / 60)).padStart(2, '0')}:${String(lm % 60).padStart(2, '0')}`;
  const b = fixBranch(i.tested);
  return [
    'redmain:fix: DRY RUN (no claude, no git writes, no spend, no status)',
    `  switch: .claude/red-main.on ${i.enabled ? 'present' : 'absent -> a real tick would do nothing'}`,
    `  window: 07:00-22:00, now ${hh} (${inFixerWindow(i.now, i.localMinutes) ? 'in window' : 'outside window'}); nightly lock: ${i.nightlyLockHeld ? 'held' : 'free'}`,
    `  pc-gate: ${i.pc.state ?? 'unknown'} sha ${(i.pc.sha ?? '-').slice(0, 7)} firstRed ${(i.pc.firstRedSha ?? '-').slice(0, 7)} lastGreen ${(i.pc.lastGreenSha ?? '-').slice(0, 7)}; failed: ${i.pc.failed.join(', ') || 'none'}`,
    `  fenced: ${i.fenced.join(', ') || 'none'}`,
    `  decide: ${i.decision}`,
    `  spend: ${String(i.spentRounds)} rounds today (shared nightly-fix-spend.json); this red ${String(i.rmRounds)}/${String(MAX_ROUNDS)} rounds`,
    `  worktree: git worktree add -B ${b} ${FIX_WT} ${i.tested.slice(0, 7)} + corepack pnpm install --frozen-lockfile --prefer-offline`,
    ...i.probes.map((p) => `  probe: ${p.join(' ')}`),
    `  claude (cwd ${FIX_WT}, env allowlisted, push disabled): ${i.claudeArgv.slice(1).map((a, k) => (i.claudeArgv[k] === '-p' ? '<prompt>' : a)).join(' ')}`,
    '  guard: only src/ (not src/core) and tests/e2e/; no images/css/snapshots; no added skip/only/fixme/todo/fails/skipIf/test.fail/xit/retries; no net expect( loss per file; no deleted test files',
    '  verify: same files re-probed on the fixed tree, then corepack pnpm gate:fast on M',
    `  land: M = merge --no-ff ${b} onto current main ("${mergeSubjectFor(i.tested)}"); integrateMain(M, tested ${i.tested.slice(0, 7)}); never pushes`,
    '  proof: next pc:gate verdict on a main containing M with those files green -> fixed; else round 2 (cap 3) -> needs-human',
    '--- prompt (round 1) ---',
    i.prompt,
  ];
}

/** Outcome of a pass that wrote no status of its own: green, waiting on a gate, or a red it could not act on. */
export function passOutcome(pcState: string | null | undefined, reason: string): { outcome: string; cannotAct: boolean } {
  if (pcState === 'pass') return { outcome: 'green', cannotAct: false };
  if (pcState === 'red') return { outcome: `cannot-act:${reason}`, cannotAct: true };
  return { outcome: `waiting:${reason}`, cannotAct: false };
}
