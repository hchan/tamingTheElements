// Nightly fix loop, the per-night fix and verify loop (fixInner). Pure move out of nightly-fix.ts (the CLI entry, which re-exports the public names); nothing here imports nightly-fix.ts.
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { loadKnownRed } from './known-red';
import { readStatus } from './nightly-e2e';
import {
  addsSkipMarkers, blockingReds, buildPrompt, byTier, noProgress, spendAllowed, NIGHT_SPEND_CAP_USD, ROUND_BUDGET_USD, type RoundSig, canStartFullRun, claudeFailureFile, claudeFailureWhy, canStartRound, canStartVerify, errorSig, failureSpendAllowed, normalizeDiff, PER_FAILURE_SPEND_CAP_USD, capTimeout, childFailed, classifyReds, claudeArgs, claudeEnv, PREFLIGHT_ARGS, preflightBlocker, scrub, deadlineReached, deadlineFor, dedupeRefs, localDay, errorTail, extractFailures,
  forbiddenTouched, FULL_RUN_MS, fullRunIncomplete, GATE_TIMEOUT_MS, judgeFullRun, knownRedProposal, landBlockers, mergeSubject, needsFullRun, noPushEnv, parseNulList, parseTriage,
  redsVerdict, RERUN_TIMEOUT_MS, rerunStops, ROUND_TIMEOUT_MS, shouldRun, slug, specPath, statusUsable, titlePassed, triage, verifyVerdict,
  type ClassifiedRed, type Failure, type FailureResult, type FixState, type FixStatus, type RetryOutcome, type VerifyRound,
} from './nightly-fix-logic';
import { integrateMain, keepMerged, pushMerged } from './nightly-fix-land';
import { errTails, FIX_WT, hhmm, MERGE_WT, NO_BLOCK, readFixStatus, readSpent, rerunArgs, TRAILER, visualTouched, writeFixStatus, writeSpent } from './nightly-fix-state';
import type { Env, FixDeps, FixOpts, FixRun, Life, Ref } from './nightly-fix-types';
import { GATE_TAIL_LINES, pushCleanNight, readPushStatus } from './nightly-push';
import { parseRawId, parseResults, unrecordedFailures, type Results } from './nightly-status';
import { LAUNCH_FLOOR_GB, parseDfGb } from './pool-disk';
import { redact } from './redact';
import { tierOf } from './test-tiers';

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

export function fixInner(d: FixDeps, dry: boolean, opts: FixOpts, results: FailureResult[], life: Life): number {
  const st = readStatus(d.statusDir);
  if (!shouldRun(st) || !st) {
    d.out(`nightly:fix: nothing to do (${st ? `${st.state}, ${String(st.unrecorded.length)} unrecorded` : 'no status'})\n`);
    return 0;
  }
  if (!statusUsable(st, d.now().getTime(), opts.notBefore)) {
    d.out('nightly:fix: the status is stale or was not collected by this run; nothing to do\n');
    return 0;
  }
  if (!dry && readFixStatus(d.statusDir)?.sha === st.sha) {
    d.out(`nightly:fix: ${st.sha.slice(0, 7)} was already handled (see nightly:status)\n`);
    return 0;
  }
  const json = readResultsJson(d);
  const failures = extractFailures(json, dedupeRefs(st.unrecorded));
  const fixWt = resolve(d.repo, FIX_WT);
  const mergeWt = resolve(d.repo, MERGE_WT);
  const startMs = opts.startMs ?? d.now().getTime();
  const stamp = localDay(new Date(startMs)); // local date of the night (branch names and spend key)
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
    return 0;
  }
  const sh = (cwd: string, cmd: string, args: string[], timeout?: number, env: Env = d.env): FixRun => d.run(cmd, args, cwd, env, timeout);
  const git = (cwd: string, ...a: string[]): FixRun => sh(cwd, 'git', a);
  /** Why prep failed: the step, its exit or timeout and the last 2 output lines (redacted). Empty when prep succeeded. */
  const stepWhy = (step: string, r: FixRun): string => {
    const how = r.timedOut ? 'timed out' : `exit ${String(r.code)}`;
    const tail = redact(`${r.stdout}\n${r.stderr}`.split('\n').map((l) => l.trim()).filter(Boolean).slice(-2).join(' | ')).slice(0, 300);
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
    let inst = sh(wt, 'corepack', ['pnpm', 'install', '--frozen-lockfile', '--prefer-offline'], capTimeout(GATE_TIMEOUT_MS, startMs, d.now()));
    if (inst.code !== 0 && !inst.timedOut) inst = sh(wt, 'corepack', ['pnpm', 'install', '--frozen-lockfile', '--prefer-offline'], capTimeout(GATE_TIMEOUT_MS, startMs, d.now())); // one retry
    return inst.code === 0 ? '' : stepWhy('pnpm install', inst);
  };
  let seq = 0;
  /** Re-run one spec on the PC (never the Mac) and read its JSON: green = exit 0 and the title ended `passed` (not skipped). */
  const rerun = (cwd: string, f: Ref): { stop: boolean; green: boolean; code: number; tail: string; error: string; timedOut: boolean } => {
    const jsonOut = join(d.statusDir, `nightly-fix-rerun-${String(++seq)}.json`);
    rmSync(jsonOut, { force: true });
    const r = sh(cwd, 'corepack', rerunArgs(f.file), capTimeout(RERUN_TIMEOUT_MS, startMs, d.now()), { ...noPushEnv(d.env), PLAYWRIGHT_JSON_OUTPUT_FILE: jsonOut });
    let passed = false;
    let error = '';
    try {
      const j = JSON.parse(readFileSync(jsonOut, 'utf8')) as unknown;
      passed = titlePassed(j, f);
      if (!passed) error = errorSig(extractFailures(j, [f])[0]?.message ?? '');
    } catch {
      passed = false;
    }
    const tail = redact(`${r.stdout}\n${r.stderr}`.split('\n').slice(-40).join('\n'));
    return { stop: rerunStops(r), green: r.code === 0 && !r.signal && !r.timedOut && passed, code: r.code, tail, error, timedOut: !!r.timedOut };
  };

  /** Full suite on the merged tree: detach-submit then attach through the router (PC only). */
  const fullRun = (cwd: string): { results?: Results; json?: unknown; why: string } => {
    const env = { ...noPushEnv(d.env), TTE_E2E_VIA_QUEUE: '1' };
    const route = (a: string[], timeout: number, extra: Record<string, string> = {}): FixRun =>
      sh(cwd, 'corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/e2e-route.ts', ...a], timeout, { ...env, ...extra });
    const sub = route(['run', '--full', '--pc-detach'], 10 * 60_000);
    const id = parseRawId(`${sub.stdout}\n${sub.stderr}`);
    if (sub.code !== 0 || !id) return { why: sub.code === 0 ? 'no job id from the router' : `submit exit ${String(sub.code)}` };
    const jsonOut = join(d.statusDir, `nightly-fix-full-${String(++seq)}.json`);
    rmSync(jsonOut, { force: true });
    const at = route(['run', '--pc-attach', id], capTimeout(FULL_RUN_MS, startMs, d.now()), { PLAYWRIGHT_JSON_OUTPUT_FILE: jsonOut });
    if ((at.code !== 0 && at.code !== 1) || at.signal || at.timedOut) {
      route(['run', '--pc-cancel', id], 5 * 60_000); // best effort: leave nothing running
      return { why: at.timedOut ? 'timed out at the hard stop' : `attach exit ${String(at.code)}` };
    }
    try {
      const json = JSON.parse(readFileSync(jsonOut, 'utf8')) as unknown;
      return { results: parseResults(json), json, why: '' };
    } catch {
      return { why: 'no results.json' };
    }
  };

  if (git(d.repo, 'fetch', 'origin', 'main').code !== 0) return done(false, ['git fetch failed']);
  git(d.repo, 'rev-parse', 'origin/main');
  // The tested commit T need not be on origin/main (main may be ahead of it locally); only a fast-forward T..M push is possible.
  const shaOnOrigin = git(d.repo, 'merge-base', '--is-ancestor', 'origin/main', st.sha).code === 0;
  if (!shaOnOrigin) return done(false, ['origin/main is not an ancestor of the tested commit (diverged); no fast-forward push, fix locally']);
  life.tip = st.sha;
  life.prepared = true;
  const prepWhy = prep(fixWt, branch);
  if (prepWhy) return done(false, [prepWhy.startsWith('blocked: disk') ? prepWhy : `could not prepare the fix worktree: ${prepWhy}`]);
  const active = unrecordedFailures(st.failed, loadKnownRed(fixWt));
  const stillRed = failures.filter((f) => active.some((a) => a.file === f.file && a.title === f.title));
  if (stillRed.length === 0) return done(false, ['every failure is already recorded in known-red.json on the tested commit']);

  // Classify before fixing: one retry of all distinct unrecorded reds on the PC (never the Mac), then tier.
  const retryJson = join(d.statusDir, 'nightly-fix-classify.json');
  rmSync(retryJson, { force: true });
  const specs = [...new Set(stillRed.map((f) => specPath(f.file)))];
  const rr = sh(fixWt, 'corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/e2e-route.ts', 'run', '--pc', '--', ...specs], capTimeout(RERUN_TIMEOUT_MS, startMs, d.now()), { ...noPushEnv(d.env), PLAYWRIGHT_JSON_OUTPUT_FILE: retryJson });
  let retry: RetryOutcome;
  if (rerunStops(rr)) retry = { kind: 'stopped', reason: `router exit ${String(rr.code)}${rr.signal ? ` (${rr.signal})` : ''}${rr.timedOut ? ' (timed out)' : ''}: the retry could not run` };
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
    return done(false, ['the classification retry could not run; reds treated as real, nothing pushed, no rounds']);
  }
  const todo = byTier(stillRed, (t) => tierOf(t.file, t.title)).filter((f) => classified.some((c) => c.cls === 'real' && c.file === f.file && c.title === f.title));

  /** A child that timed out at the deadline is the hard stop (checked before any red/failure reading), else a plain timeout. */
  const timeoutWhy = (what: string): string => (deadlineReached(startMs, d.now()) ? `hard stop at ${hhmm(deadlineFor(new Date(startMs)))}: ${what} timed out at the deadline; stopping` : `${what} timed out; stopping`);
  const reset = (to: string): void => {
    git(fixWt, 'reset', '--hard', to);
    git(fixWt, 'clean', '-ffdx', '-e', 'node_modules'); // ignored files too (settings.local.json), never node_modules
  };
  // Auth preflight: under launchd the provider settings may be missing; fail once, clearly, before any round is spent.
  if (todo.length > 0) {
    const pf = sh(fixWt, 'claude', [...PREFLIGHT_ARGS], capTimeout(120_000, startMs, d.now()), claudeEnv(d.env));
    const blocker = preflightBlocker(pf);
    if (blocker) return done(false, [blocker], undefined, { preflightTail: scrub(`${pf.stdout}\n${pf.stderr}`).split('\n').map((l) => l.trim()).filter(Boolean).slice(-12) });
  }
  const spent = readSpent(d.statusDir, stamp);
  let roundsStarted = spent.rounds; // claude rounds started this night, continued from an earlier run of the same date (spend cap)
  const sigs = new Map<string, RoundSig[]>(); // per failure, kept across verify rounds (no-progress stop: every earlier round counts)
  const failRounds = new Map<string, number>(); // claude rounds per failure this night (its share of the spend cap)
  const committed = new Set<string>(); // failures with a fix commit on F: they stay in the verify targets
  const ahead = (): number => Number(git(fixWt, 'rev-list', '--count', `${st.sha}..${branch}`).stdout.trim() || '0');
  /** One fix pass over `todo` (existing per-failure rounds); returns why it stopped early, or ''. A later result for a spec replaces its earlier one. */
  const fixPass = (todo: readonly Failure[]): string => {
    let stopped = '';
    for (const f of todo) {
      const key = `${f.file}\0${f.title}`;
      const put = (outcome: FailureResult['outcome'], rounds: number, reason: string): void => {
        // An earlier fix commit stays on F and in M: its 'fixed' result (and verify target) is kept, a later flaky/needs-human/unfixed pass must not orphan it.
        const at = results.findIndex((r) => r.file === f.file && r.title === f.title);
        if (outcome !== 'fixed' && committed.has(key)) {
          // Keep the fixed outcome, but the later outcome and why must reach the report.
          const old = results[at];
          if (old) results[at] = { ...old, reason: redact(`${old.reason.slice(0, 100)}; later pass: ${outcome}: ${reason}`).slice(0, 300) };
          return;
        }
        if (at >= 0) results.splice(at, 1);
        results.push({ file: f.file, title: f.title, outcome, rounds, reason: redact(reason).slice(0, 300) });
      };
      if (stopped) {
        put('unfixed', 0, stopped);
        continue;
      }
      const head0 = git(fixWt, 'rev-parse', 'HEAD').stdout.trim();
      let previous = '';
      let rounds = 0;
      for (;;) {
        if (!failureSpendAllowed(failRounds.get(key) ?? 0)) {
          put('unfixed', rounds, `this failure used its share of the night spend cap (${String(PER_FAILURE_SPEND_CAP_USD)} USD at ${String(ROUND_BUDGET_USD)} USD per round); the other failures go on`);
          reset(head0);
          break;
        }
        if (deadlineReached(startMs, d.now()) || !canStartRound(startMs, d.now())) {
          stopped = 'too close to the hard stop (07:00 for a night run, 22:00 by day) for another round; stopping';
          put('unfixed', rounds, stopped);
          reset(head0);
          break;
        }
        if (!spendAllowed(roundsStarted)) {
          stopped = spent.failClosed ?? `night spend cap reached (${String(NIGHT_SPEND_CAP_USD)} USD at ${String(ROUND_BUDGET_USD)} USD per round, ${String(roundsStarted)} rounds); stopping`;
          put('unfixed', rounds, stopped);
          reset(head0);
          break;
        }
        rounds++;
        roundsStarted++;
        failRounds.set(key, (failRounds.get(key) ?? 0) + 1);
        writeSpent(d.statusDir, stamp, roundsStarted);
        const marker = join(d.statusDir, `nightly-fix-marker-${String(rounds)}`);
        writeFileSync(marker, '');
        const cArgs = claudeArgs(buildPrompt(f, rounds, previous));
        const callClaude = (): FixRun => sh(fixWt, 'claude', cArgs, capTimeout(ROUND_TIMEOUT_MS, startMs, d.now()), claudeEnv(d.env));
        let c = callClaude();
        // One retry for a non-timeout failure (a transient exit 1 stopped a whole night with no push, 2026-11-28).
        const dumps: string[] = [];
        const whichClaude = (): string => sh(fixWt, 'which', ['claude'], undefined, claudeEnv(d.env)).stdout.trim();
        const dump = (r: FixRun, n: number): void => {
          if (childFailed(r)) dumps.push(claudeFailureFile(r, cArgs, whichClaude(), n));
        };
        dump(c, 1);
        if (childFailed(c) && !c.timedOut && !c.signal && !deadlineReached(startMs, d.now())) {
          c = callClaude();
          dump(c, 2);
        }
        if (childFailed(c)) {
          // The full stderr/stdout of each failed call goes next to the status json (redacted), so an empty reason is still traceable.
          writeFileSync(join(d.statusDir, `nightly-fix-claude-fail-${String(rounds)}.txt`), dumps.join('\n'));
          const why = claudeFailureWhy(c, cArgs, whichClaude());
          stopped = `claude failed (exit ${String(c.code)}${c.signal ? `, ${c.signal}` : ''}${c.timedOut ? ', timed out' : ''}${why ? `: ${why}` : ''}); stopping, nothing is recorded`;
          put('unfixed', rounds, stopped);
          reset(head0);
          break;
        }
        if (git(fixWt, 'rev-parse', 'HEAD').stdout.trim() !== head0) {
          put('needs-human', rounds, 'the agent moved HEAD');
          reset(head0);
          break;
        }
        // Ignored files escape the diff: list everything written since the marker (outside .git and node_modules).
        const found = sh(fixWt, 'find', ['.', '-type', 'f', '-newer', marker, '-not', '-path', './.git/*', '-not', '-path', './node_modules/*']);
        const written = found.code === 0 ? found.stdout.split('\n').map((x) => x.trim()).filter(Boolean) : ['<find failed>'];
        if (git(fixWt, 'add', '-A').code !== 0) {
          put('unfixed', rounds, 'git add failed');
          reset(head0);
          break;
        }
        const names = parseNulList(git(fixWt, 'diff', '--cached', '--name-only', '--no-renames', '-z', head0).stdout);
        const forbidden = forbiddenTouched([...names, ...written]);
        const weak = forbidden.length ? [] : addsSkipMarkers(git(fixWt, 'diff', '--cached', '-U0', head0).stdout);
        if (weak.length) {
          put('needs-human', rounds, `diff adds skip/fixme/only/test.fail/retries: ${weak.join(' | ')}`);
          reset(head0);
          break;
        }
        let green = false;
        let sig: RoundSig = { base: head0, diff: normalizeDiff(git(fixWt, 'diff', '--cached', '-U0', head0).stdout), error: '' };
        if (!forbidden.length) {
          if (deadlineReached(startMs, d.now())) {
            stopped = 'the hard stop passed before the re-run; stopping';
            put('unfixed', rounds, stopped);
            reset(head0);
            break;
          }
          const r = rerun(fixWt, f);
          previous = r.tail;
          if (r.stop) {
            stopped = r.timedOut ? timeoutWhy('the re-run') : `router exit ${String(r.code)}: the re-run could not complete; stopping`;
            put('unfixed', rounds, stopped);
            reset(head0);
            break;
          }
          green = r.green;
          sig = { ...sig, error: green ? '' : r.error };
        }
        const earlier = sigs.get(key) ?? [];
        const stuck = !green && noProgress(earlier, sig);
        sigs.set(key, [...earlier, sig]);
        const t = triage({ round: rounds, forbidden, agent: parseTriage(c.stdout).verdict, diffEmpty: names.length === 0, rerunExit: green ? 0 : 1, noProgress: stuck });
        if (t.outcome === 'retry') continue;
        if (t.outcome === 'fixed') {
          committed.add(key);
          const ok = git(fixWt, 'commit', '-m', `nightly-fix: ${slug(f.title)}`, '-m', `Fixes ${specPath(f.file)}: green on the PC re-run.\n\n${TRAILER}`).code === 0;
          if (!ok) {
            committed.delete(key);
            put('unfixed', rounds, 'git commit failed');
            reset(head0);
            break;
          }
        } else reset(head0); // flaky (a candidate in the report only), needs-human, unfixed: drop the diff
        put(t.outcome, rounds, t.reason);
        break;
      }
    }
    return stopped;
  };

  // Verify loop (WP3e): each round = fix pass -> merge --no-ff F onto T in a detached worktree (M) -> same-spec run on M -> gate:commit ->
  // a full run when the diff leaves the re-run specs. No round cap: until green, the deadline, no progress or the spend cap; then integrate M into local main and push exactly M.
  const known = loadKnownRed(fixWt);
  const blockers: string[] = [];
  const rounds: VerifyRound[] = [];
  let forced: FixState | undefined;
  let gateTail: string[] = [];
  let verified: { M: string; changed: string[] } | undefined;
  let queue: readonly Failure[] = todo;
  let lastStopped = '';
  for (let round = 1; queue.length > 0; round++) {
    if (deadlineReached(startMs, d.now()) || (round > 1 && !spendAllowed(roundsStarted))) {
      blockers.push(deadlineReached(startMs, d.now()) ? 'the hard stop passed before the next verify round; fixes kept on a local branch' : 'night spend cap reached before the next verify round; fixes kept on a local branch');
      break;
    }
    const before = ahead();
    const stopped = fixPass(queue);
    lastStopped = stopped;
    if (ahead() === before) {
      if (stopped) blockers.push(stopped);
      break; // nothing new to verify
    }
    if (!canStartVerify(startMs, d.now())) {
      blockers.push('not enough time before the hard stop to verify the fixed tree; fixes kept on a local branch');
      break;
    }
    // M: merge --no-ff of the fix branch onto the tested commit T, in a detached worktree.
    git(d.repo, 'worktree', 'remove', '--force', mergeWt);
    rmSync(mergeWt, { recursive: true, force: true });
    git(d.repo, 'worktree', 'prune');
    life.mergePrepared = true;
    if (git(d.repo, 'worktree', 'add', '--detach', mergeWt, st.sha).code !== 0 || sh(mergeWt, 'corepack', ['pnpm', 'install', '--frozen-lockfile', '--prefer-offline'], capTimeout(GATE_TIMEOUT_MS, startMs, d.now())).code !== 0) {
      blockers.push('could not prepare the merge worktree');
      break;
    }
    const fixed = results.filter((r) => r.outcome === 'fixed');
    const what = fixed.map((r) => slug(r.title)).join(', ').slice(0, 80);
    if (git(mergeWt, 'merge', '--no-ff', branch, '-m', mergeSubject(what)).code !== 0) {
      git(mergeWt, 'merge', '--abort');
      blockers.push(...landBlockers({ ...NO_BLOCK, mergeOk: false }));
      break;
    }
    const M = git(mergeWt, 'rev-parse', 'HEAD').stdout.trim();
    const changed = parseNulList(git(mergeWt, 'diff', '--name-only', '--no-renames', '-z', `${st.sha}..HEAD`).stdout);
    const forbidden = forbiddenTouched(changed);
    if (forbidden.length || git(mergeWt, 'grep', '-nE', '^(<<<<<<<|>>>>>>>) ').code !== 1) {
      blockers.push(forbidden.length ? `the merged diff touches forbidden paths: ${forbidden.join(', ')}` : 'conflict markers in the merged tree; not pushed');
      break;
    }
    // Same-spec run on M: every fixed spec, one router call; green = each fixed title passed and no new red.
    const targets = todo.filter((f) => committed.has(`${f.file}\0${f.title}`));
    const specList = [...new Set(targets.map((f) => specPath(f.file)))];
    const vJson = join(d.statusDir, `nightly-fix-verify-${String(round)}.json`);
    rmSync(vJson, { force: true });
    const vr = sh(mergeWt, 'corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/e2e-route.ts', 'run', '--pc', '--', ...specList], capTimeout(RERUN_TIMEOUT_MS, startMs, d.now()), { ...noPushEnv(d.env), PLAYWRIGHT_JSON_OUTPUT_FILE: vJson });
    let vj: unknown;
    try {
      vj = JSON.parse(readFileSync(vJson, 'utf8')) as unknown;
    } catch {
      vj = undefined;
    }
    const vv = verifyVerdict({ child: vr, json: vj, todo: targets, baseline: st.failed, known });
    const entry = (gate: VerifyRound['gate']): VerifyRound => ({ round, sha: M, green: vv.greenCount, total: targets.length, newReds: vv.newReds.length, gate });
    if (!vv.ran) {
      rounds.push(entry('skipped'));
      blockers.push(vr.timedOut ? timeoutWhy('the same-spec run on the merged commit') : `the same-spec run on the merged commit could not complete (router exit ${String(vr.code)}); nothing pushed`);
      break;
    }
    if (vv.newReds.length > 0) {
      rounds.push(entry('skipped'));
      for (const t of vv.newReds) results.push({ file: t.file, title: t.title, outcome: 'needs-human', rounds: 0, reason: `new red in the same-spec run on the merged commit (collateral of a fix): round ${String(round)}` });
      blockers.push(...landBlockers({ ...NO_BLOCK, collateralOk: false }));
      break;
    }
    if (!vv.green) {
      rounds.push(entry('skipped'));
      queue = targets.filter((f) => !titlePassed(vj, f));
      d.out(`nightly:fix: verify round ${String(round)}: ${String(vv.greenCount)}/${String(targets.length)} green on the merged commit\n`);
      continue;
    }
    // gate:commit on M (never gate:push), then a collateral full run if the diff leaves the re-run specs.
    const g = sh(mergeWt, 'corepack', ['pnpm', 'gate:commit'], capTimeout(GATE_TIMEOUT_MS, startMs, d.now()), noPushEnv(d.env));
    if (g.timedOut) {
      rounds.push(entry('skipped'));
      blockers.push(timeoutWhy('gate:commit'), 'nothing pushed, the fixes stay on a local branch');
      break;
    }
    if (g.code !== 0) {
      rounds.push(entry('red'));
      gateTail = redact(`${g.stdout}\n${g.stderr}`).split('\n').filter((l) => l.trim() !== '').slice(-GATE_TAIL_LINES);
      blockers.push(...landBlockers({ ...NO_BLOCK, gateCommitOk: false }));
      forced = 'needs-human';
      break;
    }
    rounds.push(entry('green'));
    if (needsFullRun(changed, specList)) {
      if (!canStartFullRun(startMs, d.now())) {
        blockers.push('not enough time before the hard stop for the collateral full run on the merged commit; fixes kept on a local branch');
        break;
      }
      const fr = fullRun(mergeWt);
      if (!fr.results) {
        blockers.push(`the collateral full run did not finish (${fr.why}); nothing pushed`);
        break;
      }
      const incomplete = fullRunIncomplete(fr.json, fr.results, json);
      if (incomplete) {
        blockers.push(`the collateral full run is incomplete (${incomplete}); not verified, nothing pushed, the fixes stay on a local branch`);
        forced = 'needs-human';
        break;
      }
      const v = judgeFullRun(fr.results, st.failed, known);
      if (v.newReds.length > 0) {
        for (const t of v.newReds) results.push({ file: t.file, title: t.title, outcome: 'needs-human', rounds: 0, reason: 'new red in the full run of the merged commit (collateral of a fix)' });
        blockers.push(...landBlockers({ ...NO_BLOCK, collateralOk: false }));
        break;
      }
      d.out(`nightly:fix: collateral full run has no new reds (${String(v.remaining.length)} still open)\n`);
    }
    // What was tested must be exactly M: the worktree is still at M and nothing was written into it (gate, install or re-run).
    const headNow = git(mergeWt, 'rev-parse', 'HEAD');
    const dirty = git(mergeWt, 'status', '--porcelain', '--untracked-files=all');
    if (headNow.code !== 0 || headNow.stdout.trim() !== M || dirty.code !== 0 || dirty.stdout.trim() !== '') {
      blockers.push('the merge worktree changed while verifying (HEAD moved or files were written); not integrating');
      break;
    }
    verified = { M, changed };
    break;
  }

  life.keep = ahead() > 0;
  const extra: Partial<FixStatus> = { ...(rounds.length ? { rounds } : {}), ...(gateTail.length ? { gateTail } : {}) };
  if (!verified) {
    if (!life.keep) return done(false, blockers.length ? blockers : ['no fix commits to push'], forced, extra);
    for (const r of results) if (r.outcome === 'fixed') results[results.indexOf(r)] = { ...r, outcome: 'unfixed', reason: `not verified on the merged commit; ${r.reason}`.slice(0, 300) };
    return done(false, blockers.length ? blockers : ['fixes were not verified on the merged commit; nothing pushed'], forced, extra);
  }
  const { M } = verified;
  // Partial night: some real red is still unfixed (or a pass stopped early). Visual change: pushing needs a human look.
  const partial = lastStopped !== '' || todo.some((f) => !results.some((r) => r.outcome === 'fixed' && r.file === f.file && r.title === f.title));
  const visual = visualTouched(verified.changed);
  // The merge and fix worktrees go before integration so the fix branch can be deleted once it is in M.
  git(d.repo, 'worktree', 'remove', '--force', mergeWt);
  git(fixWt, 'checkout', '-f', '--detach', st.sha); // keep the fix worktree (and its node_modules) for the next night; detached, so its branch can go
  // A visual change is never integrated: main would carry it and the next clean-night push could push it unseen. M stays on its own branch.
  const hold = visual.length > 0;
  const ig = hold ? undefined : integrateMain(d, M, st.sha, stamp, startMs);
  const integrated = ig !== undefined && ig.how !== 'refused';
  let pushed = false;
  let onOrigin = false;
  const notes: string[] = [...blockers];
  if (hold) notes.push(`visual change (${visual.slice(0, 3).join(', ')}): not merged into local main, not pushed; a human looks first`);
  else if (ig && integrated) {
    notes.push(...ig.postFailures.map((p) => `post-integration check: ${p}`));
    if (partial) notes.push('partial night (not every real red is fixed): merged into local main, not pushed');
    else if (ig.postFailures.length === 0) {
      const pr = pushMerged(d, M, startMs, { sameSpecsGreen: true, gateCommitOk: true, collateralOk: true, mergeOk: true });
      pushed = pr.pushed;
      onOrigin = pr.alreadyOnOrigin;
      if (!pr.pushed && !pr.alreadyOnOrigin) notes.push(...pr.blockers);
    }
  } else if (ig) notes.push(...ig.refusals.map((r) => `integration refused: ${r}`));
  const kept = keepMerged(d, M, st.sha, stamp, [branch]);
  if (kept.error) notes.push(kept.error);
  life.keep = kept.error !== undefined; // a failed keep leaves F in place: keep it on the kept branch too
  return done(pushed, notes, forced, { ...extra, mergeSha: M, integrated, ...(pushed || onOrigin ? { pushedSha: M } : {}), ...(!integrated && kept.branch ? { mergedBranch: kept.branch } : {}) });
}
