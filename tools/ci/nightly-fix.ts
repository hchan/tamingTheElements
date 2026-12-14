/**
 * Nightly fix loop (runs after `nightly:collect` when the status is red with unrecorded failures):
 *   pnpm nightly:fix [--dry-run]            fix loop only (needs a fresh collected red status)
 *   nightly-fix.ts collect-and-fix          collect (retry every 20 min until 04:30 while the 23:00 full run is unfinished), then the fix loop (the 02:00 LaunchAgent)
 *   nightly-fix.ts report                   read-only morning report to tte-gate/nightly-morning-report.md (the 09:00 LaunchAgent)
 * Per failure: a sandboxed headless `claude -p` round (file tools only, no user/project settings, see nightly-fix-logic.ts) in a
 * fresh worktree from origin/main (.scratch/nightly-fix-wt), then a re-run of that spec only via the router (`--pc`: PC only, never
 * the Mac; exits 89/94/95/96, signals and timeouts stop the loop). No round-count cap (since 2026-11-26): a failure stops on no progress (it repeats an earlier normalised diff or error), its share of the spend cap, the night spend cap or the hard stop; one run at a time (lock file).
 * Verify loop (WP3e/3f): collect -> fix -> merge --no-ff of the fix branch F onto the tested sha T in a detached worktree (M) -> re-run the fixed
 * specs on M (PC only) -> gate:commit -> a FULL e2e of M when the diff leaves those specs; until green or the hard stop (a red round goes back to a fix pass).
 * Hard stop 07:00 for a night run (22:00 by day, 6 h max): nothing starts that cannot finish. Flaky and known-red specs are reported, never chased.
 * Then integrateMain(M) into local main and pushMerged (plain `git push origin M:main`, never forced) when `landBlockers` is empty; a partial
 * night or a visual change is merged locally but not pushed; a red gate or a collateral red is needs-human; unverified fixes stay on
 * nightly-fix-kept/<date>, a verified M on nightly-fix-merged/<date>. Outcomes: fixed (commit), flaky, needs-human. Report: tte-gate/nightly-fix-*.
 * A night with no new reds (green, or known-red only) skips the fix loop: collect-and-fix pushes local main itself when the
 * nightly-push.ts preconditions hold (origin/main an ancestor, main is the tested commit, clean tree, gate:commit). Report: tte-gate/nightly-push-status.json.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gitCommonDirOrExit } from './git-common-dir';
import { COLLECT_CORRUPT_STATUS, collect, readStatus, statusPath } from './nightly-e2e';
import { claudeCheckStep, fixDryRunStep, recordPrecheckBlockers } from './nightly-collect-precheck';
import { BLOCKING_ENV, mergedBranchName, morningReport, retryAllowed, RETRY_WAIT_MS, statusIsThisNights, type FailureResult } from './nightly-fix-logic';
import { ensureFixStatus, installExitGuard } from './nightly-fix-exit';
import { fixInner } from './nightly-fix-loop';
import { acquireLock, fixStatusProblem, FIX_WT, lockPath, MERGE_WT, readFixStatus, releaseLock, writeFixStatus } from './nightly-fix-state';
import { osLocalMinutes } from './os-local-clock';
import { osOffsetMin } from './pc-gate-logic';
import type { FixDeps, FixOpts, FixRun, Life } from './nightly-fix-types';
import { pendingBlocker, pushCleanNight, pushLastGreen, pushRoute, readPushStatus, recordEarlyExit } from './nightly-push';
import { appendStages, collectResult, precheckResult, pushResult, stageLine } from './nightly-stage';
import { pendingStatus, stillRunningStatus } from './nightly-status';
import { redact } from './redact';

// Split into nightly-fix-*.ts (pure move); the public names stay importable from here.
export type { FixDeps, FixOpts, FixRun } from './nightly-fix-types';
export { readFixStatus, readSpent } from './nightly-fix-state';

export function fix(d: FixDeps, dry: boolean, opts: FixOpts = {}): number {
  for (const k of BLOCKING_ENV) {
    if (d.env[k]) {
      d.err(`nightly:fix: refusing to run with ${k} set (PC only)\n`);
      if (!dry) ensureFixStatus(d, d.now().toISOString(), `refused to run: ${k} is set (PC only)`);
      return 2;
    }
  }
  if (dry) return fixInner(d, true, opts, [], { prepared: false, mergePrepared: false, keep: false, threw: false, branch: '', tip: '' });
  if (!opts.lockHeld && !acquireLock(d)) {
    d.out('nightly:fix: another run holds the lock; nothing to do\n');
    return 0;
  }
  const since = d.now().toISOString();
  const results: FailureResult[] = [];
  const life: Life = { prepared: false, mergePrepared: false, keep: false, threw: false, branch: '', tip: '' };
  try {
    const rc = fixInner(d, false, opts, results, life);
    // Every return of the loop leaves a status; this catches an early return that forgot to write one.
    const ensured = ensureFixStatus(d, since, `fix loop returned ${String(rc)} without recording a status`);
    return ensured === 'failed' && rc === 0 ? 1 : rc; // a lost fallback status is a failure, never a green exit
  } catch (e) {
    life.threw = true;
    const st = readStatus(d.statusDir);
    writeFixStatus(d, st?.sha ?? '', results, false, [`error: ${redact(e instanceof Error ? e.message : String(e)).slice(0, 300)}`], 'needs-human');
    return 1;
  } finally {
    if (life.mergePrepared) {
      d.run('git', ['worktree', 'remove', '--force', resolve(d.repo, MERGE_WT)], d.repo, d.env);
    }
    if (life.prepared) {
      d.run('git', ['checkout', '-f', '--detach'], resolve(d.repo, FIX_WT), d.env); // keep the worktree for reuse; detached so the branch below can go
      const br = life.branch;
      const g = (...a: string[]): FixRun => d.run('git', a, d.repo, d.env);
      const tip = g('rev-parse', '--verify', '-q', `refs/heads/${br}`);
      const brSha = tip.stdout.trim();
      // After an exception keep the branch whenever it is ahead of the tested commit; a failed or empty count counts as ahead.
      const count = (): number => {
        const r = g('rev-list', '--count', `${life.tip || 'origin/main'}..${br}`);
        return r.code === 0 && r.stdout.trim() !== '' ? Number(r.stdout.trim()) : Number.NaN;
      };
      if (life.threw && !(count() === 0)) life.keep = true;
      // Delete F only once its commits are provably elsewhere: never on a kept branch that is missing or at another sha.
      let safe = false;
      if (tip.code !== 0 || brSha === '') safe = false;
      else if (life.keep) {
        // Unpushed fixes (collateral red, no time, gate failed) stay reachable on a local branch for the human; never overwrite an earlier kept branch.
        const name = mergedBranchName(br.slice('nightly-fix/'.length), (n) => g('branch', '--list', n).stdout.trim() !== '', 'nightly-fix-kept');
        if (name) {
          g('branch', name, br);
          const at = g('rev-parse', '--verify', '-q', `refs/heads/${name}`);
          safe = at.code === 0 && at.stdout.trim() === brSha;
        }
      } else {
        safe = count() === 0 || g('branch', '--list', 'nightly-fix-merged/*', '--contains', br).stdout.trim() !== '';
      }
      if (safe) g('branch', '-D', br);
    }
    releaseLock(d);
  }
}

/** Collect, waiting and retrying while the 23:00 full run is unfinished (PC busy/unreachable or still pending), until the 04:30 cutoff. */
function collectWithRetry(d: FixDeps, start: Date): void {
  for (;;) {
    const prev = readStatus(d.statusDir);
    // A corrupt status is a failure, not "nothing to collect": throw so the job records an early exit and a needs-human fix status.
    if (collect(d) === COLLECT_CORRUPT_STATUS) throw new Error('nightly-status.json is corrupt; collect refused');
    const now = readStatus(d.statusDir);
    // Only a collect that really attached (the status was pending) can be retried; a not-run status from a failed submit has no job to wait for.
    if (prev?.state !== 'pending' || !prev.rawId) return;
    if (!retryAllowed(now, start, d.now(), d.localOffsetMin?.() ?? 0)) {
      // Cutoff reached with the job possibly still on the PC: record "still running" (the job is left alone), not "PC unreachable"/not-run.
      const keep = stillRunningStatus(prev, now, d.now().toISOString());
      if (keep) writeFileSync(statusPath(d.statusDir), `${JSON.stringify(keep, null, 2)}\n`);
      return;
    }
    writeFileSync(statusPath(d.statusDir), `${JSON.stringify(pendingStatus(prev.sha, prev.rawId, prev.startedAt), null, 2)}\n`);
    d.out(`nightly:fix: the full run is not finished (${now?.reason ?? 'pending'}); retrying in ${String(RETRY_WAIT_MS / 60_000)} min (until 04:30)\n`);
    d.sleep(RETRY_WAIT_MS);
  }
}

/** Read-only morning report (the 09:00 job): the nightly status plus the fix result, written to nightly-morning-report.md. */
export function report(d: FixDeps): number {
  const lines = morningReport({ status: readStatus(d.statusDir), fix: readFixStatus(d.statusDir), push: readPushStatus(d.statusDir), nowMs: d.now().getTime() });
  const bad = fixStatusProblem(d.statusDir);
  if (bad) lines.splice(1, 0, `FIX STATUS UNREADABLE: ${bad}; the fix result is unknown, not "no run"`);
  if (existsSync(lockPath(d.statusDir))) lines.push('nightly fix loop: lock file present, the loop may still be running (or crashed; the lock goes stale after 12 h)');
  mkdirSync(d.statusDir, { recursive: true });
  writeFileSync(join(d.statusDir, 'nightly-morning-report.md'), `# Nightly morning report (${d.now().toISOString()})\n\n${lines.join('\n')}\n`);
  for (const l of lines) d.out(`${l}\n`);
  return 0;
}

/** Shadow record of the night's stages as typed Results (best effort, never throws, changes no exit code). */
function recordStages(d: FixDeps, pre: readonly string[]): void {
  try {
    const at = d.now().toISOString();
    appendStages(d.statusDir, [
      stageLine('precheck', precheckResult(pre.length === 0 ? 'pass' : 'fail'), at),
      stageLine('collect', collectResult(readStatus(d.statusDir)), at),
      stageLine('push', pushResult(readPushStatus(d.statusDir)), at),
    ]);
  } catch {
    /* shadow record only */
  }
}

const USAGE = 'usage: nightly-fix.ts [run|collect-and-fix|report] [--dry-run] [--resume-night]\n';

/** Only the three commands, --dry-run, --resume-night and a bare `--` are accepted; anything else must never reach the fix loop. */
export function argsValid(argv: readonly string[]): boolean {
  const args = argv.filter((a) => a !== '--');
  const cmds = args.filter((a) => !a.startsWith('--'));
  return cmds.length <= 1 && (cmds.length === 0 || ['run', 'collect-and-fix', 'report'].includes(cmds[0]!)) && args.every((a) => !a.startsWith('--') || a === '--dry-run' || a === '--resume-night');
}

export function main(argv: readonly string[], d: FixDeps): number {
  if (!argsValid(argv)) {
    d.err(USAGE);
    return 2;
  }
  const args = argv.filter((a) => a !== '--');
  const dry = args.includes('--dry-run');
  const cmd = args.find((a) => !a.startsWith('--'));
  if (cmd === 'collect-and-fix') {
    const start = d.now();
    const notBefore = start.toISOString();
    if (dry) return fix(d, true, { notBefore, startMs: start.getTime() });
    // The lock covers the collect wait too, so a manual run cannot overlap it.
    if (!acquireLock(d)) {
      d.out('nightly:fix: another run holds the lock; nothing to do\n');
      return 0;
    }
    const pre: string[] = []; // failed pre-steps: logged, and recorded in the status blockers when the fix loop runs; they never stop the job
    try {
      pre.push(...claudeCheckStep(d));
      collectWithRetry(d, start);
      // No new reds (green or known-red only, collected by this run): no fix loop, push local main if its preconditions hold.
      const st = readStatus(d.statusDir);
      if (st && pushRoute({ st, usable: statusIsThisNights(st, d.now().getTime(), start, d.localOffsetMin?.() ?? 0) }) === 'clean') return pushCleanNight(d, st, start.getTime());
      pre.push(...fixDryRunStep(d));
      const rc = fix(d, false, { notBefore, startMs: start.getTime(), lockHeld: true });
      // The fix loop pushed nothing (for example claude failed): second chance for the last sha whose full run had no new reds.
      const fx = readFixStatus(d.statusDir);
      if (st && pushRoute({ st, usable: false, fx }) === 'second-chance') pushLastGreen(d, st.sha, start.getTime());
      const fxNow = fx && fx.finishedAt >= notBefore ? fx : undefined; // a fix status from an earlier night says nothing about tonight
      if (!(fxNow?.pushed || fxNow?.pushedSha)) recordEarlyExit(d, st?.sha ?? '', pendingBlocker(st) ?? fxNow?.blockers[0] ?? `fix loop ended ${fxNow?.state ?? 'without a status'} and no clean run could be pushed`, notBefore);
      recordPrecheckBlockers(d, st?.sha ?? '', pre, notBefore);
      return rc;
    } catch (e) {
      const st = readStatus(d.statusDir);
      const msg = redact(e instanceof Error ? e.message : String(e));
      recordEarlyExit(d, st?.sha ?? '', `nightly job threw: ${msg.slice(0, 200)}`, notBefore);
      writeFixStatus(d, st?.sha ?? '', [], false, [`error: ${msg.slice(0, 300)}`], 'needs-human');
      return 1;
    } finally {
      recordStages(d, pre);
      releaseLock(d);
    }
  }
  if (cmd === 'report') return report(d);
  if (cmd === 'run' || cmd === undefined) return fix(d, dry, args.includes('--resume-night') ? { resumeNight: true } : {});
  d.err(USAGE);
  return 2;
}

export function realDeps(): FixDeps {
  const repo = resolve(import.meta.dirname, '../..');
  const helper = join(repo, 'tools/ci/group-run.ts');
  const run: FixDeps['run'] = (cmd, args, cwd, env, timeoutMs) => {
    // Every child runs in its own process group with a wall-clock cap (group-run.ts kills the whole group on timeout).
    const r = spawnSync(process.execPath, ['--import', 'tsx', helper, cwd, String(timeoutMs ?? 2 * 3600_000), cmd, ...args], {
      cwd: repo, env: env as NodeJS.ProcessEnv, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
      timeout: (timeoutMs ?? 2 * 3600_000) + 30_000, // grace over group-run's own cap, so a hung helper cannot hang the loop
      killSignal: 'SIGKILL',
    });
    try {
      const o = JSON.parse(r.stdout.trim().split('\n').pop() ?? '') as { code: number; signal: string | null; timedOut: boolean; error: string; stdout: string; stderr: string };
      return { code: o.code, signal: o.signal ?? undefined, timedOut: o.timedOut, stdout: o.stdout, stderr: o.error ? `${o.stderr}\n${o.error}` : o.stderr };
    } catch {
      return { code: r.status ?? 1, signal: r.signal ?? undefined, stdout: r.stdout, stderr: r.stderr };
    }
  };
  const common = gitCommonDirOrExit(repo);
  const sleep = (ms: number): void => void Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
  return { env: process.env, repo, statusDir: join(common, 'tte-gate'), now: () => new Date(), localOffsetMin: () => osOffsetMin(osLocalMinutes(), new Date()), run, sleep, out: (s) => process.stdout.write(s), err: (s) => process.stderr.write(s) };
}

if (process.argv[1]?.endsWith('nightly-fix.ts')) {
  if (!argsValid(process.argv.slice(2))) {
    process.stderr.write(USAGE); // before realDeps, the status dir and the exit guard: nothing is written
    process.exit(2);
  }
  const d = realDeps();
  mkdirSync(d.statusDir, { recursive: true });
  const sub = process.argv.slice(2).filter((a) => a !== '--');
  if (!sub.includes('--dry-run') && (sub[0] === 'run' || sub[0] === undefined || sub[0].startsWith('--'))) installExitGuard(d); // signals and crashes still leave a status
  process.exit(existsSync(d.repo) ? main(process.argv.slice(2), d) : 2);
}
