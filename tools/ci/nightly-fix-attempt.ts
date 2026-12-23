// Nightly fix loop, part 2 (attempt): the claude fix rounds and the verify loop (merge worktree, same-spec run, gate:commit, collateral full run), then integrate and push. Pure move out of nightly-fix-loop.ts; nothing here imports nightly-fix.ts.
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadKnownRed } from './known-red';
import {
  addsSkipMarkers, buildPrompt, noProgress, spendAllowed, NIGHT_SPEND_CAP_USD, ROUND_BUDGET_USD, type RoundSig, canStartFullRun, claudeFailureFile, claudeFailureWhy, canStartRound, canStartVerify, errorSig, failureSpendAllowed, normalizeDiff, PER_FAILURE_SPEND_CAP_USD, capTimeout, childFailed, claudeArgs, claudeEnv, preflightArgs, preflightBlocker, scrub, deadlineReached, deadlineFor, extractFailures,
  forbiddenTouched, FULL_RUN_MS, fullRunIncomplete, GATE_TIMEOUT_MS, judgeFullRun, landBlockers, mergeSubject, needsFullRun, noPushEnv, originUrl, parseNulList, parseTriage,
  RERUN_TIMEOUT_MS, rerunStops, ROUND_TIMEOUT_MS, slug, specPath, titlePassed, triage, verifyVerdict,
  type Failure, type FailureResult, type FixState, type FixStatus, type VerifyRound,
} from './nightly-fix-logic';
import { importantFiles, loadInputs } from './e2e-nightly-set';
import { claudeExitDiag } from './nightly-fix-claude-diag';
import { integrateMain, keepMerged, pushMerged } from './nightly-fix-land';
import type { PrepCtx } from './nightly-fix-prep';
import { hhmm, NO_BLOCK, pcRetryEnv, readSpent, rerunArgs, TRAILER, visualTouched, writeSpent } from './nightly-fix-state';
import type { FixRun, Ref } from './nightly-fix-types';
import { precheckNote, readPrecheckChecked } from './nightly-precheck';
import { gateFails } from './nightly-gate-fails';
import { GATE_TAIL_LINES } from './nightly-push';
import { parseRawId, parseResults, type Results } from './nightly-status';
import { redact } from './redact';

/** The fix rounds, the verify loop and the landing; returns the process exit code. */
export function attemptAndVerify(ctx: PrepCtx): number {
  const { d, st, json, results, life, stamp, branch, startMs, fixWt, mergeWt, sh, git, done, todo } = ctx;
  const off = d.localOffsetMin?.() ?? 0;
  let seq = 0;
  const gateNote = precheckNote(readPrecheckChecked(d.statusDir), st.sha);
  /** Re-run one spec on the PC (never the Mac) and read its JSON: green = exit 0 and the title ended `passed` (not skipped). */
  const rerun = (cwd: string, f: Ref): { stop: boolean; green: boolean; code: number; tail: string; error: string; timedOut: boolean } => {
    const jsonOut = join(d.statusDir, `nightly-fix-rerun-${String(++seq)}.json`);
    rmSync(jsonOut, { force: true });
    const r = sh(cwd, 'corepack', rerunArgs(f.file), capTimeout(RERUN_TIMEOUT_MS, startMs, d.now(), off), pcRetryEnv({ ...noPushEnv(d.env), PLAYWRIGHT_JSON_OUTPUT_FILE: jsonOut }));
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

  /** The confirming run covers the important set (e2e-nightly-set.ts); TTE_NIGHTLY_FIX_FULL=1 runs the whole suite. */
  const fullSuite = d.env['TTE_NIGHTLY_FIX_FULL'] === '1';
  const confirmSpecs = fullSuite ? [] : importantFiles(loadInputs()).map(specPath);
  const confirmLabel = fullSuite ? 'full suite' : `important set (${String(confirmSpecs.length)} files)`;
  /** Confirming run on the merged tree: detach-submit then attach through the router (PC only). */
  const fullRun = (cwd: string): { results?: Results; json?: unknown; why: string } => {
    const env = pcRetryEnv({ ...noPushEnv(d.env), TTE_E2E_VIA_QUEUE: '1' });
    const route = (a: string[], timeout: number, extra: Record<string, string> = {}): FixRun =>
      sh(cwd, 'corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/e2e-route.ts', ...a], timeout, { ...env, ...extra });
    const sub = route(['run', '--full', '--pc-detach', ...(confirmSpecs.length ? ['--', ...confirmSpecs] : [])], 10 * 60_000);
    const id = parseRawId(`${sub.stdout}\n${sub.stderr}`);
    if (sub.code !== 0 || !id) return { why: sub.code === 0 ? 'no job id from the router' : `submit exit ${String(sub.code)}` };
    const jsonOut = join(d.statusDir, `nightly-fix-full-${String(++seq)}.json`);
    rmSync(jsonOut, { force: true });
    const at = route(['run', '--pc-attach', id], capTimeout(FULL_RUN_MS, startMs, d.now(), off), { PLAYWRIGHT_JSON_OUTPUT_FILE: jsonOut });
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

  /** A child that timed out at the deadline is the hard stop (checked before any red/failure reading), else a plain timeout. */
  const timeoutWhy = (what: string): string => (deadlineReached(startMs, d.now(), off) ? `hard stop at ${hhmm(deadlineFor(new Date(startMs), off), off)}: ${what} timed out at the deadline; stopping` : `${what} timed out; stopping`);
  const reset = (to: string): void => {
    git(fixWt, 'reset', '--hard', to);
    git(fixWt, 'clean', '-ffdx', '-e', 'node_modules'); // ignored files too (settings.local.json), never node_modules
  };
  // Auth preflight: under launchd the provider settings may be missing; fail once, clearly, before any round is spent.
  if (todo.length > 0) {
    const pf = sh(fixWt, 'claude', preflightArgs(d.env['HOME']), capTimeout(120_000, startMs, d.now(), off), claudeEnv(d.env));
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
        if (deadlineReached(startMs, d.now(), off) || !canStartRound(startMs, d.now(), off)) {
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
        const cArgs = claudeArgs(buildPrompt(f, rounds, previous, gateNote), d.env['HOME']);
        const callClaude = (): FixRun => sh(fixWt, 'claude', cArgs, capTimeout(ROUND_TIMEOUT_MS, startMs, d.now(), off), claudeEnv(d.env));
        let c = callClaude();
        // One retry for a non-timeout failure (a transient exit 1 stopped a whole night with no push, 2026-11-28).
        const dumps: string[] = [];
        const whichClaude = (): string => sh(fixWt, 'which', ['claude'], undefined, claudeEnv(d.env)).stdout.trim();
        const dump = (r: FixRun, n: number): void => {
          if (childFailed(r)) dumps.push(claudeFailureFile(r, cArgs, whichClaude(), n));
        };
        dump(c, 1);
        if (childFailed(c) && !c.timedOut && !c.signal && !deadlineReached(startMs, d.now(), off)) {
          c = callClaude();
          dump(c, 2);
        }
        if (childFailed(c)) {
          // The full stderr/stdout of each failed call goes next to the status json (redacted), so an empty reason is still traceable.
          writeFileSync(join(d.statusDir, `nightly-fix-claude-fail-${String(rounds)}.txt`), dumps.join('\n'));
          const why = claudeFailureWhy(c, cArgs, whichClaude());
          stopped = `claude failed (exit ${String(c.code)}${c.signal ? `, ${c.signal}` : ''}${c.timedOut ? ', timed out' : ''}${why ? `: ${why}` : ''})${claudeExitDiag(c, () => sh(d.repo, 'claude', preflightArgs(d.env['HOME']), 120_000, claudeEnv(d.env)), { version: () => sh(d.repo, 'claude', ['--version'], 30_000, claudeEnv(d.env)).stdout.trim(), path: whichClaude, vars: claudeEnv(d.env) })}; stopping, nothing is recorded${gateNote ? `; needs-human: ${gateNote}` : ''}`;
          // A red precheck gives the human the failing names even though claude never answered (2026-11-28/29: nothing was recorded).
          put(gateNote ? 'needs-human' : 'unfixed', rounds, stopped);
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
          if (deadlineReached(startMs, d.now(), off)) {
            stopped = 'the hard stop passed before the re-run; stopping';
            put('unfixed', rounds, stopped);
            reset(head0);
            break;
          }
          // The router tests a snapshot whose tree differs from HEAD while the fix is only staged, and turns a green into exit 99. Commit it temporarily for the run (the soft reset after keeps it staged; the real commit stays below).
          const tmp = names.length > 0 && git(fixWt, 'commit', '--no-verify', '-m', 'nightly-fix: temporary commit for the re-run').code === 0;
          const r = rerun(fixWt, f);
          if (tmp) git(fixWt, 'reset', '--soft', head0);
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
  let gateFailNames: string[] = [];
  let verified: { M: string; changed: string[] } | undefined;
  let queue: readonly Failure[] = todo;
  let lastStopped = '';
  for (let round = 1; queue.length > 0; round++) {
    if (deadlineReached(startMs, d.now(), off) || (round > 1 && !spendAllowed(roundsStarted))) {
      blockers.push(deadlineReached(startMs, d.now(), off) ? 'the hard stop passed before the next verify round; fixes kept on a local branch' : 'night spend cap reached before the next verify round; fixes kept on a local branch');
      break;
    }
    const before = ahead();
    const stopped = fixPass(queue);
    lastStopped = stopped;
    if (ahead() === before) {
      if (stopped) blockers.push(stopped);
      break; // nothing new to verify
    }
    if (!canStartVerify(startMs, d.now(), off)) {
      blockers.push('not enough time before the hard stop to verify the fixed tree; fixes kept on a local branch');
      break;
    }
    // M: merge --no-ff of the fix branch onto the tested commit T, in a detached worktree.
    git(d.repo, 'worktree', 'remove', '--force', mergeWt);
    rmSync(mergeWt, { recursive: true, force: true });
    git(d.repo, 'worktree', 'prune');
    life.mergePrepared = true;
    if (git(d.repo, 'worktree', 'add', '--detach', mergeWt, st.sha).code !== 0 || sh(mergeWt, 'corepack', ['pnpm', 'install', '--frozen-lockfile', '--prefer-offline'], capTimeout(GATE_TIMEOUT_MS, startMs, d.now(), off)).code !== 0) {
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
    const vr = sh(mergeWt, 'corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/e2e-route.ts', 'run', '--pc', '--', ...specList], capTimeout(RERUN_TIMEOUT_MS, startMs, d.now(), off), pcRetryEnv({ ...noPushEnv(d.env), PLAYWRIGHT_JSON_OUTPUT_FILE: vJson }));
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
    const g = sh(mergeWt, 'corepack', ['pnpm', 'gate:commit'], capTimeout(GATE_TIMEOUT_MS, startMs, d.now(), off), noPushEnv(d.env, originUrl(git(mergeWt, 'remote', 'get-url', 'origin'))));
    if (g.timedOut) {
      rounds.push(entry('skipped'));
      blockers.push(timeoutWhy('gate:commit'), 'nothing pushed, the fixes stay on a local branch');
      break;
    }
    if (g.code !== 0) {
      rounds.push(entry('red'));
      gateTail = redact(`${g.stdout}\n${g.stderr}`).split('\n').filter((l) => l.trim() !== '').slice(-GATE_TAIL_LINES);
      gateFailNames = gateFails(redact(`${g.stdout}\n${g.stderr}`));
      blockers.push(...landBlockers({ ...NO_BLOCK, gateCommitOk: false }));
      forced = 'needs-human';
      break;
    }
    rounds.push(entry('green'));
    if (needsFullRun(changed, specList)) {
      if (!canStartFullRun(startMs, d.now(), off)) {
        blockers.push('not enough time before the hard stop for the collateral full run on the merged commit; fixes kept on a local branch');
        break;
      }
      const fr = fullRun(mergeWt);
      if (!fr.results) {
        blockers.push(`the collateral full run did not finish (${fr.why}); nothing pushed`);
        break;
      }
      const incomplete = fullRunIncomplete(fr.json, fr.results, json, fullSuite ? undefined : confirmSpecs);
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
      d.out(`nightly:fix: collateral run (${confirmLabel}) has no new reds (${String(v.remaining.length)} still open)\n`);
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
  const extra: Partial<FixStatus> = { ...(rounds.length ? { rounds } : {}), ...(gateTail.length ? { gateTail } : {}), ...(gateFailNames.length ? { gateFails: gateFailNames } : {}) };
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
