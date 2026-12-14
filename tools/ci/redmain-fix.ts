/**
 * Opt-in daytime red-main fixer (always-5 S19). `pnpm redmain:fix [tick|status] [--dry-run]`. One bounded pass per call, no polling:
 * read the PC-gate verdict, decide (redmain-state), bisect for the culprit (redmain-bisect), then at most one claude round in `.scratch/redmain-fix-wt`,
 * guard the diff, re-probe the failing files, gate:fast on the merge, and land with integrateMain (the same merge lock as merge:queue). NEVER pushes
 * (origin is reached only by the 02:00 job). A no-op unless `.claude/red-main.on` exists. `--dry-run` prints argv and prompt only: no locks, spend, worktrees or status.
 * Exit: 0 ok/nothing, 6 locked, 10 needs-human, 11 stopped/not-run, 2 usage. Pure parts: redmain-fix-logic.ts.
 */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { gitCommonDirOrExit } from './git-common-dir';
import { loadKnownRed } from './known-red';
import { lockRootFor } from './merge-queue-pure';
import { integrateMain, type LandDeps } from './nightly-fix-land';
import {
  canStartRound, capTimeout, childFailed, claudeEnv, localDay, noPushEnv, parseNulList, preflightArgs, preflightBlocker, ROUND_TIMEOUT_MS, scrub, RERUN_TIMEOUT_MS, GATE_TIMEOUT_MS,
} from './nightly-fix-logic';
import { lockDead, parseLockPid } from './nightly-lock';
import { osOffsetMin } from './pc-gate-logic';
import { lockPath, readSpent, TRAILER, writeSpent } from './nightly-fix-state';
import { readStored } from './pc-gate';
import { addTriageNotice } from './red-notices';
import { filesIdea, ideaText, triage, type Repro } from './red-triage';
import {
  buildRedmainPrompt, dryRunLines, EMPTY_REDMAIN, errorSig, failKind, fixBranch, FIX_WT, inFixerWindow, MAX_LAND_ATTEMPTS, mergeSubjectFor,
  nextStep, noProgress, passOutcome, normalizeDiff, parseTriage, probeArgv, redmainClaudeArgv, redmainForbidden, roundVerdict, spendStop, splitFailures,
  weakensTests, type RedmainState, type RedmainStatus,
} from './redmain-fix-logic';
import { bisect, readRedmainStatus, suspectsSince, writeRedmainStatus, type Git } from './redmain-fix-parts';
import { osLocalMinutes } from './os-local-clock';
import { localDate } from './local-date';
import { repoRoot } from '../repo-root';
import { acquireRedmain, decide, isKnownFailure, MAX_ROUNDS, redmainEnabled, revertArgvs, revertSubject, type Culprit } from './redmain-state';

export { readRedmainStatus, writeRedmainStatus };

export interface RedmainDeps extends Omit<LandDeps, 'run'> {
  run: (cmd: string, args: readonly string[], cwd: string, env: LandDeps['env'], timeoutMs?: number) => { code: number; stdout: string; stderr: string; signal?: string | undefined; timedOut?: boolean };
  /** `<git common dir>/tte-gate-locks` root for the redmain lock (gate-locks). `repo` is the MAIN checkout. */
  lockRoot: string;
  /** Test seam: replaces integrateMain. */
  integrate?: typeof integrateMain;
  /** OS-clock minutes since local midnight (real deps only); absent in tests, which use `now`. */
  localMinutes?: () => number;
  /** Where triage idea files go (default `<repo>/ideas/brainstorm`). */
  ideasDir?: string;
}
export type TickResult = { code: number; state: RedmainState; reason: string };

/** OS-minus-Node local shift from the injected OS local minutes (0 when none is injected). */
const offsetOf = (localMinutes: number | undefined, now: Date): number => (localMinutes === undefined ? 0 : osOffsetMin(localMinutes, now));
const offNow = (d: RedmainDeps): number => offsetOf(d.localMinutes?.(), d.now());
const EXIT: Record<RedmainState, number> = { idle: 0, fixing: 0, landed: 0, verified: 0, fixed: 0, flaky: 0, 'needs-human': 10, 'not-run': 11, stopped: 11 };
/** Only ENOENT means the lock is free; any other read error (EACCES, EIO, ...) means unknown, treated as held. */
export const nightlyLockHeld = (
  dir: string, now: Date, localOffsetMin = 0,
  io: { stat: (p: string) => { mtimeMs: number }; read: (p: string) => string } = { stat: statSync, read: (p) => readFileSync(p, 'utf8') },
): boolean => {
  try {
    const path = lockPath(dir);
    const startedMs = io.stat(path).mtimeMs;
    return !lockDead({ startedMs, nowMs: now.getTime(), pid: parseLockPid(io.read(path)), localOffsetMin });
  } catch (e) {
    return (e as NodeJS.ErrnoException).code !== 'ENOENT';
  }
};

/**
 * One pass. A pass NEVER ends without a status (owner 2026-12-01: a red it could not act on looked like silence): when the inner pass saved
 * nothing, the stored status gets an explicit outcome (`green`, `waiting:..`, or `cannot-act:..` plus a `RED redmain:fix cannot act` line).
 */
export function runTick(d: RedmainDeps, o: { dryRun: boolean }): TickResult {
  const wrote = { v: false };
  const r = tickInner(d, o, wrote);
  if (o.dryRun || wrote.v) return r;
  const { outcome, cannotAct } = passOutcome(readStored(d.statusDir).state, r.reason);
  // Re-read: another pass (lock held) may have saved since; patch only the outcome fields.
  writeRedmainStatus(d.statusDir, { ...readRedmainStatus(d.statusDir), outcome, reason: r.reason, updatedAt: d.now().toISOString() });
  if (cannotAct) d.out(`RED redmain:fix cannot act: ${r.reason}\n`);
  return r;
}

function tickInner(d: RedmainDeps, o: { dryRun: boolean }, wrote: { v: boolean }): TickResult {
  const startMs = d.now().getTime();
  const now = d.now();
  const localMinutes = d.localMinutes ? d.localMinutes() : undefined;
  const off = offsetOf(localMinutes, now);
  const enabled = redmainEnabled(d.repo);
  const pc = readStored(d.statusDir);
  let rm = readRedmainStatus(d.statusDir);
  const known = loadKnownRed(d.repo);
  const git = (cwd: string, ...a: string[]): { code: number; stdout: string; stderr: string } => d.run('git', ['--no-optional-locks', ...a], cwd, d.env);
  const unknown = pc.failed.filter((f) => !isKnownFailure(known, f));
  const { fixable, fenced } = splitFailures(unknown);
  const nLock = nightlyLockHeld(d.statusDir, now, off);
  const wt = join(d.repo, FIX_WT);
  const tested = pc.sha ?? '';

  if (o.dryRun) {
    const first = rm.culprit ? null : 'bisect (find the offending merge since last green)';
    const prompt = buildRedmainPrompt({ round: rm.rounds + 1, failures: fixable.map((file) => ({ file, error: '(probe output goes here)' })), culprit: null, previous: '' });
    const probes = fixable.map((f) => probeArgv(f)).filter((p) => p !== null).map((p) => [...Object.entries(p.env).map(([k, v]) => `${k}=${v}`), ...p.argv, ...(p.pcOnly ? ['(PC only)'] : [])]);
    for (const l of dryRunLines({
      enabled, now, localMinutes, nightlyLockHeld: nLock, pc, fenced, decision: fenced.length ? 'needs-human (fenced failures)' : (first ?? 'fix'),
      spentRounds: readSpent(d.statusDir, localDay(now, off)).rounds, rmRounds: rm.rounds, probes, claudeArgv: redmainClaudeArgv(prompt), prompt, tested,
    })) d.out(`${l}\n`);
    return { code: 0, state: rm.state, reason: 'dry run' };
  }
  const save = (state: RedmainState, reason: string, patch: Partial<RedmainStatus> = {}): TickResult => {
    const stuck = state === 'needs-human' || state === 'stopped' || state === 'not-run';
    rm = { ...rm, ...patch, state, reason, outcome: stuck ? `cannot-act:${reason}` : 'acted', updatedAt: d.now().toISOString() };
    wrote.v = true;
    writeRedmainStatus(d.statusDir, rm);
    d.out(`redmain:fix: ${state}: ${reason}\n`);
    if (stuck) d.out(`RED redmain:fix cannot act: ${reason}\n`);
    return { code: EXIT[state], state, reason };
  };
  const quiet = (state: RedmainState, reason: string): TickResult => {
    d.out(`redmain:fix: ${reason}\n`);
    return { code: 0, state, reason };
  };
  if (!enabled) return quiet(rm.state, 'off (.claude/red-main.on absent)');
  if (!inFixerWindow(now, localMinutes)) return quiet(rm.state, 'outside the 07:00-22:00 window');
  const release = acquireRedmain(d.lockRoot, 'redmain:fix', { log: (m) => d.out(`${m}\n`) });
  if (!release) return { code: 6, state: rm.state, reason: 'another redmain:fix run holds the lock' };
  try {
    const contains = (sha: string | null): boolean => !!sha && !!tested && git(d.repo, 'merge-base', '--is-ancestor', sha, tested).code === 0;
    const step = nextStep({ enabled, now, localMinutes, pc, rm, landedInTested: contains(rm.landedSha) });
    if (step.reset) rm = { ...EMPTY_REDMAIN, redKey: pc.firstRedSha, tested };
    if (step.failedRound) rm = { ...rm, fixerFailedRounds: rm.fixerFailedRounds + 1, landedSha: null, tested };
    if (step.kind === 'mark-fixed') return save('fixed', step.reason);
    if (step.kind === 'sticky') return { code: 10, state: 'needs-human', reason: step.reason };
    if (step.kind !== 'decide') return quiet(rm.state, step.reason);
    if (nightlyLockHeld(d.statusDir, now, off)) return quiet(rm.state, 'nightly-fix lock held');
    if (rm.state === 'verified' && rm.branch) return landVerified(d, { rm, T: git(d.repo, 'rev-parse', tested).stdout.trim(), fixable, startMs, wt, git, save, step: step.reason });
    rm = { ...rm, redKey: pc.firstRedSha, tested };
    if (unknown.length === 0) return quiet('idle', 'every failure is a known red');
    if (fenced.length) return save('needs-human', `fenced failure(s) stay with a human or the real gate: ${fenced.join(', ')}`);
    const T = git(d.repo, 'rev-parse', tested).stdout.trim();
    const blocking = pc.failed.some((f) => failKind(f) === 'step') || unknown.length > 1;
    const dec = (culprit?: Culprit): ReturnType<typeof decide> => decide({
      status: pc, known, now, redmainLockHeld: false, nightlyLockHeld: false, ...(culprit ? { culprit } : {}), rounds: rm.rounds,
      fixerFailedRounds: rm.fixerFailedRounds, noProgress: false, blocking,
    });
    let decision = dec(rm.culprit ?? undefined);
    if (decision.action === 'bisect') {
      const c = bisect(d, pc.lastGreenSha ?? '', T, fixable, git);
      if (typeof c === 'string') {
        if (!c.startsWith('flaky')) return save('needs-human', c);
        // Red on the PC gate but green on the Mac at the same sha: env-only, not flaky. File a brief, never dismiss it.
        const t = noteTriage(d, pc, unknown, 'pass', [], git);
        return save('needs-human', `${t.class}: ${c}; ${t.ideaSlug} filed under ideas/brainstorm (proposal only, nothing merged or reverted)`);
      }
      rm = { ...rm, culprit: c };
      noteTriage(d, pc, unknown, 'fail', [c], git);
      decision = dec(c);
    }
    if (decision.action === 'revert') {
      const c = rm.culprit;
      d.out(`proposal (v1 never auto-reverts): ${revertSubject(c?.subject ?? '')}\n${(c ? revertArgvs(c.sha, revertSubject(c.subject)) : []).map((a) => `  git ${a.join(' ')}`).join('\n')}\n`);
      return save('needs-human', `revert proposed: ${decision.reason}`);
    }
    if (decision.action !== 'fix') return decision.action === 'needs-human' ? save('needs-human', decision.reason) : quiet(rm.state, decision.reason);
    const stop = spendStop(readSpent(d.statusDir, localDay(now, off)), rm.rounds);
    if (stop) return save(rm.rounds >= MAX_ROUNDS ? 'needs-human' : 'stopped', stop);
    if (!canStartRound(startMs, now, off)) return save('stopped', 'too close to 22:00 to start a round');
    // Same auth preflight as the nightly fix job: fail once with a clear blocker before a round is counted or a worktree made.
    const pf = d.run('claude', preflightArgs(d.env['HOME']), d.repo, claudeEnv(d.env), 120_000);
    const blocker = preflightBlocker(pf);
    if (blocker) return save('stopped', blocker);
    return fixRound(d, { rm, T, fixable, startMs, wt, git, save, step: step.reason });
  } finally {
    release();
  }
}

/** Classify the red, add one notice line, and file an idea (env-only or regression only; never overwrites). Proposal only. */
function noteTriage(d: RedmainDeps, pc: { sha: string | null; lastGreenSha?: string | null }, failed: readonly string[], macRepro: Repro, culprits: readonly Culprit[], git: Git): ReturnType<typeof triage> {
  const sha = pc.sha ?? '';
  const suspects = suspectsSince(d.repo, pc.lastGreenSha ?? null, sha, git);
  for (const c of culprits) if (!suspects.some((s) => s.sha === c.sha)) suspects.unshift({ sha: c.sha, subject: c.subject, files: c.paths });
  const t = triage({ sha, failed, known: loadKnownRed(d.repo), macRepro, pcRepro: 'fail', suspects });
  try { addTriageNotice(d.statusDir, { at: d.now(), sha, failed, triage: t }); } catch { /* a notice must never break the tick */ }
  if (filesIdea(t.class)) {
    const dir = d.ideasDir ?? join(d.repo, 'ideas', 'brainstorm');
    try {
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, `${t.ideaSlug}.md`), ideaText(t, sha, localDate(d.now())), { flag: 'wx' });
    } catch { /* already filed for this sha */ }
  }
  return t;
}
const lines = (s: string): string[] => s.split('\n').map((l) => l.trim()).filter(Boolean);

type RoundCtx = {
  rm: RedmainStatus; T: string; fixable: string[]; startMs: number; wt: string; git: Git; step: string;
  save: (s: RedmainState, reason: string, patch?: Partial<RedmainStatus>) => TickResult;
};

function fixRound(d: RedmainDeps, c: RoundCtx): TickResult {
  const { T, fixable, wt, git, save } = c;
  const env = noPushEnv(d.env);
  const round = c.rm.rounds + 1;
  const branch = fixBranch(T);
  // Count the round (and the day's spend) BEFORE claude runs: worst-case accounting.
  const spent = readSpent(d.statusDir, localDay(d.now(), offNow(d)));
  writeSpent(d.statusDir, localDay(d.now(), offNow(d)), spent.rounds + 1);
  let rm = { ...c.rm, rounds: round, branch };
  const fin = (state: RedmainState, reason: string, patch: Partial<RedmainStatus> = {}): TickResult => {
    if (state !== 'landed') git(wt, 'reset', '--hard', '--quiet', T);
    return save(state, reason, { ...patch, rounds: round, branch, sigs: rm.sigs });
  };
  if (existsSync(wt)) d.run('git', ['worktree', 'remove', '--force', wt], d.repo, d.env);
  if (git(d.repo, 'worktree', 'add', '-B', branch, wt, T).code !== 0) return save('stopped', 'worktree add failed', { rounds: round });
  if (d.run('corepack', ['pnpm', 'install', '--frozen-lockfile', '--prefer-offline'], wt, env, RERUN_TIMEOUT_MS).code !== 0) return fin('stopped', 'pnpm install failed in the fix worktree');
  const probe = (f: string): { code: number; tail: string } => {
    const p = probeArgv(f);
    if (!p) return { code: 1, tail: '' };
    const x = d.run(p.argv[0] ?? '', p.argv.slice(1), wt, { ...env, ...p.env }, capTimeout(RERUN_TIMEOUT_MS, c.startMs, d.now(), offNow(d)));
    return { code: x.code, tail: `${x.stdout}\n${x.stderr}`.split('\n').filter((l) => l.trim()).slice(-40).join('\n') };
  };
  const before = fixable.map((f) => ({ file: f, ...probe(f) }));
  const culprit = rm.culprit;
  const cdiff = culprit ? git(d.repo, 'diff', `${culprit.sha}^1`, culprit.sha, '--', 'src', 'tests').stdout : '';
  const prompt = buildRedmainPrompt({
    round, failures: before.map((b) => ({ file: b.file, error: b.tail })), previous: before.map((b) => b.tail).join('\n'),
    culprit: culprit ? { sha: culprit.sha, subject: culprit.subject, paths: culprit.paths, diff: cdiff } : null,
  });
  const argv = redmainClaudeArgv(prompt, d.env['HOME']);
  const cr = d.run(argv[0] ?? 'claude', argv.slice(1), wt, claudeEnv(d.env), capTimeout(ROUND_TIMEOUT_MS, c.startMs, d.now(), offNow(d)));
  if (childFailed(cr)) return fin('stopped', `claude exited ${String(cr.code)}${cr.signal ? ` (${cr.signal})` : ''}${cr.timedOut ? ' (timeout)' : ''}`);
  const headMoved = git(wt, 'rev-parse', 'HEAD').stdout.trim() !== T;
  git(wt, 'add', '-A');
  const names = parseNulList(git(wt, 'diff', '--cached', '--name-only', '--no-renames', '-z', T).stdout);
  const deleted = parseNulList(git(wt, 'diff', '--cached', '--name-only', '--no-renames', '--diff-filter=D', '-z', T).stdout);
  const diff = git(wt, 'diff', '--cached', '-U0', T).stdout;
  const forbidden = redmainForbidden(names);
  const weak = weakensTests(diff, deleted);
  let probeExit = 0;
  let firstErr = '';
  if (!headMoved && !forbidden.length && !weak.length) {
    for (const f of fixable) {
      const r = probe(f);
      if (r.code !== 0 && probeExit === 0) {
        probeExit = r.code;
        firstErr = scrub(r.tail);
      } else if (r.code !== 0 && r.code !== 1) probeExit = r.code;
    }
  }
  const sig = { base: T, diff: normalizeDiff(diff), error: errorSig(firstErr) };
  const stuck = noProgress(rm.sigs, sig);
  rm = { ...rm, sigs: [...rm.sigs, sig] };
  const v = roundVerdict({ headMoved, forbidden, weak, agent: parseTriage(cr.stdout).verdict, diffEmpty: names.length === 0, probeExit, stuck });
  if (v.verdict === 'retry') return fin('fixing', `round ${String(round)} still red: ${v.reason}`);
  if (v.verdict === 'needs-human') return fin('needs-human', v.reason);
  if (v.verdict === 'flaky') return fin('flaky', `${v.reason}; propose a known-red entry for ${fixable.join(', ')}`);
  if (v.verdict === 'not-run') return fin('not-run', v.reason);
  return land(d, c, { names, branch, fin });
}

/** A verified fix whose landing was refused: no claude, no spend; rebuild M on the current main and try integrateMain again. */
function landVerified(d: RedmainDeps, c: RoundCtx): TickResult {
  const F = c.git(d.repo, 'rev-parse', `refs/heads/${c.rm.branch ?? ''}`).stdout.trim();
  if (!F || c.rm.landAttempts >= MAX_LAND_ATTEMPTS) return c.save('needs-human', 'landing refused too many times');
  const names = parseNulList(c.git(d.repo, 'diff', '--name-only', '--no-renames', '-z', c.T, F).stdout);
  const fin = (s: RedmainState, r: string, p: Partial<RedmainStatus> = {}): TickResult => c.save(s, r, p);
  return land(d, c, { names, branch: c.rm.branch ?? '', F, fin });
}

function land(d: RedmainDeps, c: RoundCtx, x: { names: string[]; branch: string; F?: string; fin: (s: RedmainState, r: string, p?: Partial<RedmainStatus>) => TickResult }): TickResult {
  const { T, wt, git } = c;
  const env = noPushEnv(d.env);
  const testOnly = x.names.every((n) => /\.(test|spec)\.ts$/.test(n) || n.startsWith('tests/e2e/'));
  const msg = `redmain-fix: ${x.names.slice(0, 6).join(', ')}\n\n${testOnly ? 'test-only fix\n\n' : ''}${TRAILER}`;
  if (!x.F && git(wt, 'commit', '-q', '-m', msg).code !== 0) return x.fin('needs-human', 'commit of the fix failed');
  const F = x.F ?? git(wt, 'rev-parse', 'HEAD').stdout.trim();
  let attempts = c.rm.landAttempts;
  for (; attempts < MAX_LAND_ATTEMPTS; attempts++) {
    const O = git(d.repo, 'rev-parse', 'refs/heads/main').stdout.trim();
    if (git(wt, 'checkout', '-q', '--detach', O).code !== 0) return x.fin('needs-human', 'checkout of main failed in the fix worktree');
    if (git(wt, 'merge', '--no-ff', '--no-edit', '-m', `${mergeSubjectFor(T)}\n\n${TRAILER}`, F).code !== 0) {
      git(wt, 'merge', '--abort');
      return x.fin('needs-human', 'the fix conflicts with current main');
    }
    const M = git(wt, 'rev-parse', 'HEAD').stdout.trim();
    const gate = d.run('corepack', ['pnpm', 'gate:fast'], wt, env, GATE_TIMEOUT_MS);
    if (gate.code === 3) return x.fin('needs-human', 'NOT VERIFIED: gate:fast skipped itself (exit 3, no-laptop-gates); the merge was not checked');
    if (gate.code !== 0) return x.fin('fixing', `gate:fast red on the merge: ${lines(`${gate.stdout}\n${gate.stderr}`).slice(-3).join(' | ')}`, { fixerFailedRounds: c.rm.fixerFailedRounds + 1 });
    if (git(d.repo, 'rev-parse', 'refs/heads/main').stdout.trim() !== O) continue; // main moved while gating: rebuild M
    const r = (d.integrate ?? integrateMain)(d, M, T, localDay(d.now(), offNow(d)), c.startMs);
    if (r.how === 'refused') return c.save(attempts + 1 >= MAX_LAND_ATTEMPTS ? 'needs-human' : 'verified', `integrateMain refused: ${r.refusals[0] ?? 'unknown'}`, { rounds: c.rm.rounds + (x.F ? 0 : 1), branch: x.branch, landAttempts: attempts + 1 });
    if (r.postFailures.length) return x.fin('needs-human', `landed but post-checks failed: ${r.postFailures.join('; ')}`, { landedSha: r.main });
    git(wt, 'checkout', '-q', '--detach', M);
    return c.save('landed', `fix landed in local main (${r.how}); waiting for a PC-gate verdict on it`, { rounds: c.rm.rounds + 1, branch: x.branch, landedSha: r.main, specs: c.fixable, landAttempts: attempts + 1 });
  }
  return x.fin('fixing', 'main kept moving; try again next tick', { landAttempts: attempts });
}

export function realDeps(): RedmainDeps {
  const repo = repoRoot;
  const common = gitCommonDirOrExit(repo);
  const helper = join(repo, 'tools/ci/group-run.ts');
  const run: RedmainDeps['run'] = (cmd, args, cwd, env, timeoutMs) => {
    const cap = timeoutMs ?? 2 * 3600_000;
    const r = spawnSync(process.execPath, ['--import', 'tsx', helper, cwd, String(cap), cmd, ...args], {
      cwd: repo, env: env as NodeJS.ProcessEnv, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: cap + 30_000, killSignal: 'SIGKILL',
    });
    try {
      const o = JSON.parse(r.stdout.trim().split('\n').pop() ?? '') as { code: number; signal: string | null; timedOut: boolean; error: string; stdout: string; stderr: string };
      return { code: o.code, signal: o.signal ?? undefined, timedOut: o.timedOut, stdout: o.stdout, stderr: o.error ? `${o.stderr}\n${o.error}` : o.stderr };
    } catch {
      return { code: r.status ?? 1, stdout: r.stdout, stderr: r.stderr };
    }
  };
  return { env: process.env, repo, statusDir: join(common, 'tte-gate'), lockRoot: lockRootFor(common), now: () => new Date(), localMinutes: () => osLocalMinutes(), run, out: (s) => process.stdout.write(s) };
}

export type RedmainArgs = { sub: 'tick' | 'status'; dryRun: boolean } | { error: string };

/** Strict CLI parse: no args = tick; a bare `--` and `--dry-run` are accepted; anything else is a usage error. */
export function parseRedmainArgs(argv: readonly string[]): RedmainArgs {
  let sub: 'tick' | 'status' | undefined;
  let dryRun = false;
  for (const a of argv) {
    if (a === '--') continue;
    if (a === '--dry-run') dryRun = true;
    else if ((a === 'tick' || a === 'status') && sub === undefined) sub = a;
    else return { error: 'usage: pnpm redmain:fix [tick|status] [--dry-run]' };
  }
  return { sub: sub ?? 'tick', dryRun };
}

if (process.argv[1]?.endsWith('redmain-fix.ts')) {
  const parsed = parseRedmainArgs(process.argv.slice(2));
  if ('error' in parsed) {
    process.stderr.write(`${parsed.error}\n`);
    process.exit(2);
  }
  const d = realDeps();
  if (parsed.sub === 'status') {
    const s = readRedmainStatus(d.statusDir);
    process.stdout.write(`${JSON.stringify(s, null, 2)}\n`);
    process.exit(0);
  } else process.exit(runTick(d, { dryRun: parsed.dryRun }).code);
}
