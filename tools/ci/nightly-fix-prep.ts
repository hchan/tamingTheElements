// Nightly fix loop, part 1 (prep): status checks, the dry-run printout, the fix worktree, the PC classification retry and the clean-push verdict. Pure move out of nightly-fix-loop.ts; nothing here imports nightly-fix.ts.
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { loadKnownRed } from './known-red';
import { gateRedLine, takeGateReds } from './nightly-fix-gate-reds';
import { readStatus } from './nightly-e2e';
import {
  blockingReds, buildPrompt, claudeEnv, preflightArgs, preflightBlocker, byTier, NIGHT_SPEND_CAP_USD, ROUND_BUDGET_USD, capTimeout, classifyReds, claudeArgs, dedupeRefs, localDay, errorTail, extractFailures, LOCK_STALE_MS,
  GATE_TIMEOUT_MS, knownRedProposal, mergeSubject, noPushEnv, redsVerdict, RERUN_TIMEOUT_MS, RESUBMIT_TIMEOUT_MS, rerunStops, retryStopReason, shouldResubmitRetry, shouldRun, specPath, statusIsThisNights, statusUsable,
  type ClassifiedRed, type Failure, type FailureResult, type FixState, type FixStatus, type RetryOutcome,
} from './nightly-fix-logic';
import { errTails, FIX_WT, MERGE_WT, pcRetryEnv, readFixStatus, rerunArgs, writeFixStatus } from './nightly-fix-state';
import type { Env, FixDeps, FixOpts, FixRun, Life } from './nightly-fix-types';
import { pushCleanNight, readPushStatus } from './nightly-push';
import { unrecordedFailures } from './nightly-status';
import { LAUNCH_FLOOR_GB, parseDfGb } from './pool-disk';
import { redact } from './redact';
import { tierOf } from './test-tiers';

/** What prepNight hands to attemptAndVerify: the night's state plus the closures both halves share. */
export interface PrepCtx {
  d: FixDeps;
  st: NonNullable<ReturnType<typeof readStatus>>;
  json: unknown;
  results: FailureResult[];
  life: Life;
  stamp: string;
  branch: string;
  startMs: number;
  fixWt: string;
  mergeWt: string;
  sh: (cwd: string, cmd: string, args: string[], timeout?: number, env?: Env) => FixRun;
  git: (cwd: string, ...a: string[]) => FixRun;
  done: (pushed: boolean, blockers: string[], force?: FixState, extra?: Partial<FixStatus>) => number;
  todo: Failure[];
}

/** Report context of this process's one fix run: the branch name unpushed fixes are kept under (the error tails live in nightly-fix-state.ts). */
let keptName = '';

/** The collected nightly-results.json, or undefined when missing or unparsable. */
function readResultsJson(d: FixDeps): unknown {
  try {
    return JSON.parse(readFileSync(join(d.statusDir, 'nightly-results.json'), 'utf8')) as unknown;
  } catch {
    return undefined;
  }
}

/** True when the earlier status for this sha only records that prep never got going (worktree, install or disk): no round ran, so a later run retries instead of calling the sha handled. */
export function prepOnlyFailure(s: Pick<FixStatus, 'results' | 'blockers' | 'pushed'>): boolean {
  return !s.pushed && s.results.length === 0 && s.blockers.length > 0 && s.blockers.every((b) => b.startsWith('could not prepare the fix worktree') || b.startsWith('blocked: disk'));
}

type NightSt = NonNullable<ReturnType<typeof readStatus>>;

/** Why the nightly gave the fix loop nothing to work on, in one line (the blocker text and the NO VERDICT notify line). */
export function nightlyReason(st: Pick<NightSt, 'state' | 'reason' | 'unrecorded'> | undefined, extra = ''): string {
  if (!st) return 'nightly: no status recorded';
  const why = st.reason || `${String(st.unrecorded.length)} unrecorded failure(s)`;
  return `nightly ${st.state}: ${why}${extra ? ` (${extra})` : ''}`;
}

/** An early return of prepNight: write a fresh `nothing-to-fix` status carrying the nightly reason, so the push blocker is the real cause. A green night and a dry run write nothing. */
function nothingToFix(d: FixDeps, dry: boolean, st: NightSt | undefined, results: FailureResult[], extra = '', notBefore?: string): number {
  const prior = readFixStatus(d.statusDir);
  if (notBefore !== undefined && prior && prior.finishedAt >= notBefore) return 0; // tonight's run already recorded its own reason
  if (!dry && st?.state !== 'pass') writeFixStatus(d, st?.sha ?? '', results, false, [nightlyReason(st, extra)], 'nothing-to-fix');
  return 0;
}

/** The dry run's plan printout: nothing is launched or pushed. */
function printDryRun(d: FixDeps, sha: string, failures: Failure[], branch: string, fixWt: string, mergeWt: string): void {
    d.out(`nightly:fix dry run for ${sha.slice(0, 7)}: ${String(failures.length)} failure(s); nothing is launched or pushed\n`);
    d.out(`  first: ONE retry of all ${String(failures.length)} distinct red(s) via the router (--pc), then tier: flaky-on-retry and P2 reds never block (no real P0/P1 red = clean push); every real red is worked one at a time, P0/P1 first, with no round cap (stops: green, the 07:00 hard stop, no progress, the night spend cap ${String(NIGHT_SPEND_CAP_USD)} USD at ${String(ROUND_BUDGET_USD)} USD per round)\n`);
    d.out(`  worktree: git worktree add -B ${branch} ${fixWt} ${sha.slice(0, 7)} (the tested commit; then pnpm install --frozen-lockfile --prefer-offline)\n`);
    for (const f of failures) {
      d.out(`--- ${f.file}: ${f.title}\n  claude ${claudeArgs('<prompt>').slice(2).join(' ')}\n  re-run: corepack ${rerunArgs(f.file).join(' ')} (PC only)\n${buildPrompt(f, 1, '')}\n`);
    }
    d.out(`  verify: per round merge --no-ff ${branch} onto the tested commit in a detached ${mergeWt} ("${mergeSubject('<what>')}"), conflict-marker grep, the fixed specs re-run on the merged commit (--pc, PC only), corepack pnpm gate:commit, and a FULL e2e of the merged tree when the diff leaves those specs (no round cap; loops until green or the 07:00 hard stop); then merge into local main and, only if everything is green and the night is complete, git push origin <merged sha>:main (no force)\n`);
}


/** Everything before the first fix round. Returns the exit code when the night ends here (nothing to do, dry run, blocked, clean push), else the context for attemptAndVerify. */
export function prepNight(d: FixDeps, dry: boolean, opts: FixOpts, results: FailureResult[], life: Life): PrepCtx | number {
  const st = readStatus(d.statusDir);
  if (!dry) for (const i of takeGateReds(d.statusDir, d.now().toISOString())) d.out(`nightly:fix: work item: ${gateRedLine(i)}\n`);
  if (!shouldRun(st) || !st) {
    d.out(`nightly:fix: nothing to do (${st ? `${st.state}, ${String(st.unrecorded.length)} unrecorded` : 'no status'})\n`);
    return nothingToFix(d, dry, st, results, '', opts.notBefore);
  }
  // Same rule as the clean-push route: with a job start, the status must belong to this night (23:00 slot onward), not merely finish after the job began.
  const fresh = opts.notBefore === undefined ? statusUsable(st, d.now().getTime()) : statusIsThisNights(st, d.now().getTime(), new Date(opts.notBefore), d.localOffsetMin?.() ?? 0);
  if (!fresh) {
    d.out('nightly:fix: the status is stale or was not collected by this run; nothing to do\n');
    return nothingToFix(d, dry, st, results, 'status is stale or was not collected by this run', opts.notBefore);
  }
  const prior = readFixStatus(d.statusDir);
  const resumable = opts.resumeNight === true && prior !== undefined && !prior.pushed && !prior.pushedSha && d.now().getTime() - new Date(prior.finishedAt).getTime() < LOCK_STALE_MS;
  if (!dry && prior?.sha === st.sha && !prepOnlyFailure(prior) && !resumable) {
    d.out(`nightly:fix: ${st.sha.slice(0, 7)} was already handled (see nightly:status)\n`);
    return 0;
  }
  const json = readResultsJson(d);
  const failures = extractFailures(json, dedupeRefs(st.unrecorded));
  const fixWt = resolve(d.repo, FIX_WT);
  const mergeWt = resolve(d.repo, MERGE_WT);
  const off = d.localOffsetMin?.() ?? 0;
  const startMs = opts.startMs ?? d.now().getTime();
  const stamp = localDay(new Date(startMs), off); // local date of the night (branch names and spend key)
  const branch = `nightly-fix/${stamp}`;
  life.branch = branch;
  keptName = `nightly-fix-kept/${stamp}`;
  errTails.clear();
  for (const f of failures) errTails.set(`${f.file}\0${f.title}`, errorTail(f.message));
  const done = (pushed: boolean, blockers: string[], force?: FixState, extra?: Partial<FixStatus>): number => {
    // Whenever the fixes stay on a local branch (life.keep), the status names it.
    writeFixStatus(d, st.sha, results, pushed, blockers, force, { ...(life.keep && keptName ? { keptBranch: keptName } : {}), ...extra });
    return 0;
  };
  if (dry) {
    printDryRun(d, st.sha, failures, branch, fixWt, mergeWt);
    // Cheap auth probe (same call as the real preflight, cwd = repo); prints no output of claude, so no credentials can leak.
    const pf = d.run('claude', preflightArgs(d.env['HOME']), d.repo, claudeEnv(d.env), capTimeout(120_000, startMs, d.now(), off));
    d.out(preflightBlocker(pf) === '' ? 'auth: ok\n' : 'auth: FAILED (re-authenticate claude)\n');
    return 0;
  }
  const sh = (cwd: string, cmd: string, args: string[], timeout?: number, env: Env = d.env): FixRun => d.run(cmd, args, cwd, env, timeout);
  const git = (cwd: string, ...a: string[]): FixRun => sh(cwd, 'git', a);
  /** Why prep failed: the step, its exit or timeout and the full output (redacted, joined with ' | ', last 2000 chars: the root cause is often above pnpm's trailing ELIFECYCLE line). */
  const stepWhy = (step: string, r: FixRun): string => {
    const how = r.timedOut ? 'timed out' : `exit ${String(r.code)}`;
    const tail = redact(`${r.stdout}\n${r.stderr}`.split('\n').map((l) => l.trim()).filter(Boolean).join(' | ')).slice(-2000);
    return `${step} ${how}${tail ? `: ${tail}` : ''}`;
  };
  /** Disk gate before creating a worktree (about 1.1 GB each): run the in-repo disk guard when under the floor; still under = `blocked: disk`. */
  const diskBlocked = (): string => {
    const before = parseDfGb(sh(d.repo, 'df', ['-Pk', d.repo]).stdout);
    if (before === undefined || before >= LAUNCH_FLOOR_GB) return '';
    sh(d.repo, 'bash', ['tools/ci/disk-guard.sh', 'go']);
    const after = parseDfGb(sh(d.repo, 'df', ['-Pk', d.repo]).stdout);
    if (after === undefined || after >= LAUNCH_FLOOR_GB) return '';
    return `blocked: disk (${after.toFixed(1)} GB free after disk-guard, floor ${String(LAUNCH_FLOOR_GB)} GB)`;
  };
  const prep = (wt: string, br: string): string => {
    const disk = diskBlocked();
    if (disk) return disk;
    // Reuse the one fix worktree (and its node_modules) from an earlier night: reset it onto the tested commit instead of remove + add (about 1.1 GB each).
    const reused = existsSync(join(wt, '.git')) && git(wt, 'reset', '--hard').code === 0 && git(wt, 'clean', '-fd').code === 0 && git(wt, 'checkout', '-f', '-B', br, st.sha).code === 0;
    let add: FixRun = { code: 0, stdout: '', stderr: '' };
    if (!reused) {
    // Self-heal, own scratch only: a locked worktree needs --force twice; a dir that git no longer knows is deleted; stale records are pruned.
    git(d.repo, 'worktree', 'remove', '--force', '--force', wt);
    rmSync(wt, { recursive: true, force: true });
    git(d.repo, 'worktree', 'prune');
    add = git(d.repo, 'worktree', 'add', '-B', br, wt, st.sha);
    }
    if (!reused && add.code !== 0) {
      // `-B` refuses a branch that another worktree (e.g. a left-over at a different path) still has checked out: free our own branch only.
      const list = git(d.repo, 'worktree', 'list', '--porcelain').stdout.split(/\n\n+/);
      for (const rec of list) {
        const path = /^worktree (.+)$/m.exec(rec)?.[1];
        if (path && resolve(path) !== resolve(d.repo) && new RegExp(`^branch refs/heads/${br}$`, 'm').test(rec)) {
          git(d.repo, 'worktree', 'remove', '--force', '--force', path);
        }
      }
      git(d.repo, 'worktree', 'prune');
      rmSync(wt, { recursive: true, force: true });
      const retry = git(d.repo, 'worktree', 'add', '-B', br, wt, st.sha);
      add = retry.code === 0 ? retry : { ...add, stderr: `${add.stderr}\n${retry.stderr}`, stdout: `${add.stdout}\n${retry.stdout}` };
    }
    if (add.code !== 0) return stepWhy('git worktree add', add);
    let inst = sh(wt, 'corepack', ['pnpm', 'install', '--frozen-lockfile', '--prefer-offline'], capTimeout(GATE_TIMEOUT_MS, startMs, d.now(), off));
    if (inst.code !== 0 && !inst.timedOut) {
      rmSync(join(wt, 'node_modules'), { recursive: true, force: true }); // a half-written tree (ENOSPC, killed install) of a reused worktree would fail every later night: retry from a clean one
      inst = sh(wt, 'corepack', ['pnpm', 'install', '--frozen-lockfile', '--prefer-offline'], capTimeout(GATE_TIMEOUT_MS, startMs, d.now(), off)); // one retry
    }
    return inst.code === 0 ? '' : stepWhy('pnpm install', inst);
  };

  if (git(d.repo, 'fetch', 'origin', 'main').code !== 0) return done(false, ['git fetch failed']);
  git(d.repo, 'rev-parse', 'origin/main');
  // The tested commit T need not be on origin/main (main may be ahead of it locally); only a fast-forward T..M push is possible.
  const shaOnOrigin = git(d.repo, 'merge-base', '--is-ancestor', 'origin/main', st.sha).code === 0;
  if (!shaOnOrigin) return done(false, ['origin/main is not an ancestor of the tested commit (diverged); no fast-forward push, fix locally']);
  life.tip = st.sha;
  life.prepared = true;
  const prepWhy = prep(fixWt, branch);
  if (prepWhy) d.out(`nightly:fix: fix worktree prep failed: ${prepWhy}\n`); // the log keeps the same full text as the status blocker
  if (prepWhy) return done(false, [prepWhy.startsWith('blocked: disk') ? prepWhy : `could not prepare the fix worktree: ${prepWhy}`]);
  const active = unrecordedFailures(st.failed, loadKnownRed(fixWt));
  const stillRed = failures.filter((f) => active.some((a) => a.file === f.file && a.title === f.title));
  if (stillRed.length === 0) return done(false, ['every failure is already recorded in known-red.json on the tested commit']);

  // Classify before fixing: one retry of all distinct unrecorded reds on the PC (never the Mac), then tier.
  const retryJson = join(d.statusDir, 'nightly-fix-classify.json');
  rmSync(retryJson, { force: true });
  const specs = [...new Set(stillRed.map((f) => specPath(f.file)))];
  const runRetry = (ms: number) => sh(fixWt, 'corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/e2e-route.ts', 'run', '--pc', '--', ...specs], capTimeout(ms, startMs, d.now(), off), pcRetryEnv({ ...noPushEnv(d.env), PLAYWRIGHT_JSON_OUTPUT_FILE: retryJson }));
  let rr = runRetry(RERUN_TIMEOUT_MS);
  // Queued and never started: one bounded re-submit that still ends before the hard stop.
  if (rerunStops(rr) && shouldResubmitRetry(rr, false, capTimeout(RESUBMIT_TIMEOUT_MS, startMs, d.now(), off), RESUBMIT_TIMEOUT_MS)) rr = runRetry(RESUBMIT_TIMEOUT_MS);
  let retry: RetryOutcome;
  if (rerunStops(rr)) retry = { kind: 'stopped', reason: retryStopReason(rr) };
  else {
    try {
      retry = { kind: 'ran', json: JSON.parse(readFileSync(retryJson, 'utf8')) as unknown };
    } catch {
      retry = { kind: 'stopped', reason: 'the retry left no results.json' };
    }
  }
  const classified = classifyReds(stillRed, retry, (t) => tierOf(t.file, t.title));
  const firstSeen = stamp;
  const record = (c: ClassifiedRed): void => {
    const note = c.cls === 'real' ? c.reason : `${c.reason}; proposed: ${knownRedProposal(c, firstSeen)}`;
    results.push({ file: c.file, title: c.title, outcome: c.cls === 'flaky-on-retry' ? 'flaky' : c.cls === 'p2-record' ? 'p2-record' : c.cls === 'real' ? 'unfixed' : 'needs-human', rounds: 0, reason: redact(note).slice(0, 300) });
  };
  for (const c of classified) if (c.cls !== 'real') record(c);
  const verdict = redsVerdict(classified);
  if (verdict === 'clean-push') {
    // Nothing blocks: the clean-night push (WP1) on the tested commit, with the classified reds no longer counted as unrecorded.
    const pushed = pushCleanNight(d, { ...st, unrecorded: [] }, startMs) === 0 && readPushStatus(d.statusDir)?.pushed === true;
    return done(pushed, pushed ? [] : [...(readPushStatus(d.statusDir)?.blockers ?? ['clean-night push blocked'])]);
  }
  if (classified.some((c) => c.cls === 'unclassified')) {
    for (const c of blockingReds(classified)) if (c.cls === 'real') record(c);
    return done(false, [`the classification retry could not run (${retry.kind === 'stopped' ? retry.reason : 'unknown'}); reds treated as real, nothing pushed, no rounds`]);
  }
  const todo = byTier(stillRed, (t) => tierOf(t.file, t.title)).filter((f) => classified.some((c) => c.cls === 'real' && c.file === f.file && c.title === f.title));
  return { d, st, json, results, life, stamp, branch, startMs, fixWt, mergeWt, sh, git, done, todo };
}
