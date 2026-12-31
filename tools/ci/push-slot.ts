/**
 * Push slot (owner 2026-12-11: main is pushed and Pages deployed at 23:00, 02:00 and 05:00 local every night): ONE push attempt per
 * run, `tsx tools/ci/push-slot.ts --slot 23|02|05`. Never forced, never an untested sha, never another branch.
 *   - A live nightly-fix lock means the fix loop holds the night: skip and record `holds the night` (any slot).
 *   - Slot 23 pushes tonight's precheck-green sha when the PC gate is green at exactly that sha, else the newest PC green (`lastGreenSha`:
 *     on main, descends origin/main, not on origin, at most 48 h old; tools/ci/push-slot-pick.ts), and only when the newest nightly has no
 *     new unrecorded red. It waits (bounded, tools/ci/wait-until.sh, at most 100 min) for tonight's precheck row only while no PC-green
 *     candidate exists. A PC freeze does not block this push. When the precheck passed but the PC gate is still `pending` at that sha
 *     (and no fallback exists), it waits out the rest of the same cap, collecting the finished job itself (push-slot-pc-wait.ts).
 *   - Slots 02 and 05 use the existing pickers (`pushCleanNight` for a clean run, else `pushLastGreen`) in their own worktree
 *     `.scratch/push-slot-wt`, so they never fight the 23:00 nightly worktree.
 * The push lands through `pushThroughPusher` (push-main lease; lease-held is recorded, never retried with force). Pages is dispatched
 * only when the push moved origin/main (`pushed`, never `already-on-origin`). Every attempt writes a slot-tagged status and ledger row.
 * `slotDecision` is pure. Tests: tests/repo/push-slot.test.ts.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gitCommonDirOrExit } from './git-common-dir';
import { lockPath } from './nightly-fix-state';
import { lockDead, parseLockPid } from './nightly-lock';
import { osLocalMinutes } from './os-local-clock';
import { osOffsetMin } from './pc-gate-logic';
import { readPcStatus } from './nightly-case-a';
import { readStatus } from './nightly-e2e';
import { pickSlot23Sha, type SlotPick } from './push-slot-pick';
import { pickReverify } from './push-slot-reverify';
import { realWaitForPcGate } from './push-slot-pc-wait';
import { defaultEvidencePath, explain as explainEvidence, readEvidence } from './evidence';
import { readPrecheckChecked, type PrecheckCorrupt, type PrecheckStatus } from './nightly-precheck';
import { appendPushRun, dispatchPages, describePush, nightVerdict, pushCleanNight, pushLastGreen, pushOutcomeBlocker, pushOutcomeOk, pushReason, pushRoute, pushStatusPath, pushThroughPusher, readPushStatus, type PushDeps, type PushSlot, type PushStatus } from './nightly-push';
import type { NightVerdict } from './nightly-push-history';
import type { NightlyStatus } from './nightly-status';
import { onDemandGateDecision, nightKey, readOnDemandNight, recordOnDemandNight } from './push-slot-ondemand';
import { LEDGER_FILE, readLedger } from './pc-run-ledger';

export const PUSH_SLOT_WT_REL = join('.scratch', 'push-slot-wt');
/** Slot 23 waits at most this long for tonight's precheck. */
export const PRECHECK_WAIT_MAX_MS = 100 * 60_000;
/** wait-until.sh clamps one call to this, so the 100 min cap is reached by repeating calls. */
export const WAIT_CALL_MAX_MS = 60 * 60_000;
/** Poll interval of the bounded wait (wait-until.sh). */
export const PRECHECK_WAIT_INTERVAL_S = 60;

export interface SlotFacts { readonly slot: PushSlot; readonly lockLive: boolean; readonly precheckDone: boolean; readonly waitedMs: number }
export type SlotDecision = { action: 'skip'; reason: string } | { action: 'wait'; maxMs: number } | { action: 'attempt' };

/** What this run does next. A live fix lock always skips; slot 23 waits for tonight's precheck within the 100 min cap; then attempts. Pure. */
export function slotDecision(f: SlotFacts): SlotDecision {
  if (f.lockLive) return { action: 'skip', reason: 'nightly-fix lock is live: the fix loop holds the night; nothing pushed by this slot' };
  if (f.slot === '23' && !f.precheckDone && f.waitedMs < PRECHECK_WAIT_MAX_MS) return { action: 'wait', maxMs: PRECHECK_WAIT_MAX_MS - f.waitedMs };
  return { action: 'attempt' };
}

/** Start of tonight: the most recent local 22:00 at or before `nowMs`. */
export function nightStartMs(nowMs: number): number {
  const d = new Date(nowMs);
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 22, 0, 0, 0);
  if (s.getTime() > nowMs) s.setDate(s.getDate() - 1);
  return s.getTime();
}

/**
 * The start the pusher's hard stop is computed from. A run that starts at or after 22:00 has no deadline left (deadlineFor), which would
 * refuse every 23:00 push; counting it from the next local midnight keeps the 07:00 stop and the 6 h cap. Earlier hours use `nowMs`. Pure.
 */
export function deadlineStartMs(nowMs: number): number {
  const d = new Date(nowMs);
  return d.getHours() >= 22 ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0).getTime() : nowMs;
}

/** True when the precheck row finished tonight (not a leftover of an earlier night). Pure. */
export function precheckIsTonight(p: PrecheckStatus | undefined, nowMs: number): p is PrecheckStatus {
  return p !== undefined && Date.parse(p.finishedAt) >= nightStartMs(nowMs);
}

export interface SlotDeps {
  readonly push: PushDeps;
  /** True while the nightly-fix lock is held by a live process. */
  lockLive: () => boolean;
  readNightly: () => NightlyStatus | undefined;
  /** Bounded wait (<= maxMs) for tonight's precheck row; true when it appeared. No bare shell loop: wait-until.sh in the real wiring. */
  waitForPrecheck: (maxMs: number) => boolean;
  /** Bounded wait (<= maxMs) that collects the PC gate job pending at `sha`; never submits or cancels. Absent: no wait. */
  waitForPcGate?: (sha: string, maxMs: number) => boolean;
  /** Evidence reasons against pushing `sha` (tools/ci/evidence.ts explain); [] means it counts, a red-spec re-verify included. Absent: no re-verify push. */
  explain?: (sha: string) => readonly string[];
  /** Submits one on-demand PC gate:commit (pc:gate submit --force). Absent: never submits. */
  submitGate?: () => void;
}

/** A refusal caused only by an open PC red with no descendant green: submit one on-demand gate per night (recorded) so the next slot can push. */
export function maybeSubmitOnDemandGate(d: SlotDeps): void {
  const p = d.push;
  const s = readPushStatus(p.statusDir);
  if (!d.submitGate || !s || s.pushed) return;
  const git = (...a: string[]): boolean => p.run('git', a, p.repo, p.env).code === 0;
  let rows: ReturnType<typeof readLedger> = [];
  try { rows = readLedger(join(p.statusDir, LEDGER_FILE)); } catch { /* no ledger */ }
  const night = nightKey(nightStartMs(p.now().getTime()));
  const dec = onDemandGateDecision({ blockers: s.blockers, rows, isAncestor: (a, b) => git('merge-base', '--is-ancestor', a, b), night, recordedNight: readOnDemandNight(p.statusDir) });
  if (dec.action !== 'submit') return;
  recordOnDemandNight(p.statusDir, night);
  p.out('push slot: refused on an open PC gate red only; submitting one on-demand PC gate (pc:gate submit --force)\n');
  try { d.submitGate(); } catch { /* best effort */ }
}

function record(d: PushDeps, slot: PushSlot, verdict: NightVerdict, sha: string, pushed: boolean, blockers: string[], untestedLocal = 0): void {
  const s: PushStatus = { schema: 1, verdict, sha, pushedSha: sha, pushed, blockers, reason: pushReason(pushed, blockers), untestedLocal, finishedAt: d.now().toISOString(), slot };
  mkdirSync(d.statusDir, { recursive: true });
  writeFileSync(pushStatusPath(d.statusDir), `${JSON.stringify(s, null, 2)}\n`);
  appendPushRun(d.statusDir, s);
  for (const l of describePush(s)) d.out(`${l}\n`);
}

/** The precheck row, or undefined when missing OR unusable (callers that must tell the two apart use precheckCorrupt). */
function readPrecheckOnly(dir: string): PrecheckStatus | undefined {
  const c = readPrecheckChecked(dir);
  return c && 'kind' in c ? undefined : c;
}

const precheckUnusable = (c: PrecheckCorrupt): string => `precheck file unusable: ${c.why} (${c.file})`;

/** The blocker text for a present-but-unusable precheck file, else undefined. A torn file is UNKNOWN, never "no precheck". */
export function precheckCorrupt(dir: string): string | undefined {
  const c = readPrecheckChecked(dir);
  return c && 'kind' in c ? precheckUnusable(c) : undefined;
}

/** Slot 23 target: tonight's precheck-green sha, else the newest PC green (pickSlot23Sha). Reads status files and git; no push. */
function pick23(p: PushDeps): SlotPick {
  const pre0 = readPrecheckOnly(p.statusDir);
  const pre = precheckIsTonight(pre0, p.now().getTime()) ? pre0 : undefined;
  const pc = readPcStatus(p.statusDir);
  const git = (...a: string[]): { code: number; stdout: string } => p.run('git', a, p.repo, p.env);
  git('fetch', 'origin', 'main');
  const g = pc?.lastGreenSha ?? null;
  // The status keeps no green clock: the commit time of the green sha stands in for its age.
  const ct = g ? Date.parse(git('show', '-s', '--format=%cI', g).stdout.trim()) : NaN;
  return pickSlot23Sha({
    pre, pcState: pc?.state ?? null, pcSha: pc?.sha ?? null, pcLastGreen: g, pcGreenFinishedAt: Number.isNaN(ct) ? undefined : ct, now: p.now().getTime(),
    isAncestor: (a, b) => git('merge-base', '--is-ancestor', a, b).code === 0, originSha: 'origin/main',
  });
}

/**
 * New-red nightly: push the candidate S anyway when the evidence ledger accepts it (a passed red-spec re-verify, tools/ci/push-slot-reverify.ts).
 * True when this slot handled the run (pushed, or recorded the failed push: lease-held is recorded, never retried); false leaves today's blocker path.
 */
function tryReverify(d: SlotDeps, slot: PushSlot, verdict: NightVerdict, startMs: number): boolean {
  const p = d.push;
  const { explain } = d;
  if (verdict !== 'new-red' || !explain) return false;
  const git = (...a: string[]): { code: number; stdout: string } => p.run('git', a, p.repo, p.env);
  const r = pickReverify({ pick: pick23(p), explain, isAncestor: (a, b) => git('merge-base', '--is-ancestor', a, b).code === 0, originSha: 'origin/main' });
  if (!r.push) return false;
  const out = pushThroughPusher(p, r.sha, startMs, `push slot ${slot} (reverify)`);
  if (!pushOutcomeOk(out)) { record(p, slot, verdict, r.sha, false, [pushOutcomeBlocker(out)]); return true; }
  if (out.kind === 'pushed') dispatchPages(p);
  record(p, slot, 'green', r.sha, true, []);
  return true;
}

/** Tonight's precheck-green sha while the PC gate is still pending at it and slot 23 has nothing else to push, else undefined. */
function pendingGateSha(p: PushDeps): string | undefined {
  const pre = readPrecheckOnly(p.statusDir);
  if (!precheckIsTonight(pre, p.now().getTime()) || !pre.pass) return undefined;
  const pc = readPcStatus(p.statusDir);
  return pc?.state === 'pending' && pc.sha === pre.sha && 'blocker' in pick23(p) ? pre.sha : undefined;
}

const PC_WAIT_MAX_CALLS = Math.ceil(PRECHECK_WAIT_MAX_MS / WAIT_CALL_MAX_MS);

/** Waits for a pending PC gate inside what is left of the 100 min cap counted from `t0`. Returns a note for the blocker ('' when it did not wait). */
function awaitPcGate(d: SlotDeps, t0: number): string {
  const p = d.push;
  const sha = pendingGateSha(p);
  if (!sha || !d.waitForPcGate) return '';
  const from = p.now().getTime();
  for (let i = 0; i < PC_WAIT_MAX_CALLS && pendingGateSha(p) === sha; i++) {
    const left = PRECHECK_WAIT_MAX_MS - (p.now().getTime() - t0);
    if (left <= 0) break;
    d.waitForPcGate(sha, left);
  }
  return `waited ${String(Math.round((p.now().getTime() - from) / 60_000))} min for the pending PC gate`;
}

/** Slot 23: push tonight's precheck-green sha, else the newest PC green, unless the newest nightly has a new red. Returns 0. */
function attempt23(d: SlotDeps, waitNote: string): number {
  const p = d.push;
  const st = d.readNightly();
  const verdict = nightVerdict(st);
  const pick = pick23(p);
  const fail = (...b: string[]): number => { record(p, '23', verdict, 'sha' in pick ? pick.sha : (readPrecheckOnly(p.statusDir)?.sha ?? st?.sha ?? ''), false, b); return 0; };
  if ('blocker' in pick) return fail(waitNote ? `${pick.blocker}; ${waitNote}` : pick.blocker);
  const sha = pick.sha;
  if (verdict === 'new-red' && tryReverify(d, '23', verdict, deadlineStartMs(p.now().getTime()))) return 0;
  if (verdict === 'new-red') {
    // The red record can be older than tonight's submission: re-read, and say so when a newer run is still pending.
    const now = d.readNightly();
    const pending = now?.state === 'pending' && now.sha !== st?.sha ? [`tonight's run at ${now.sha.slice(0, 7)} is pending`] : [];
    record(p, '23', verdict, st?.sha ?? sha, false, ['the newest nightly has a new unrecorded red; not pushing', ...pending]);
    return 0;
  }
  const out = pushThroughPusher(p, sha, deadlineStartMs(p.now().getTime()), `push slot 23 (${pick.source})`);
  if (!pushOutcomeOk(out)) return fail(pushOutcomeBlocker(out));
  // Pages only when origin/main actually moved.
  if (out.kind === 'pushed') dispatchPages(p);
  record(p, '23', 'green', sha, true, []);
  return 0;
}

/** origin/main already contains local main. Any git failure answers false, so the normal path (and its blockers) still runs. */
function nothingAhead(p: PushDeps): boolean {
  p.run('git', ['fetch', 'origin', 'main'], p.repo, p.env);
  const r = p.run('git', ['rev-list', '--count', 'origin/main..refs/heads/main'], p.repo, p.env);
  return r.code === 0 && r.stdout.trim() === '0';
}

/** One push attempt for `slot`. Returns 0 (the outcome is in the slot-tagged status and ledger row). */
export function pushSlot(d: SlotDeps, slot: PushSlot, startMs: number): number {
  const rc = pushSlotInner(d, slot, startMs);
  if (slot !== '05') maybeSubmitOnDemandGate(d);
  return rc;
}

function pushSlotInner(d: SlotDeps, slot: PushSlot, startMs: number): number {
  const p = d.push;
  // Nothing to push: do not wait up to 100 min for a precheck (none is written when tonight's full run is skipped as already tested).
  if (!d.lockLive() && nothingAhead(p)) {
    const sha = p.run('git', ['rev-parse', 'origin/main'], p.repo, p.env).stdout.trim();
    record(p, slot, 'green', sha, true, []);
    return 0;
  }
  // A PC-green candidate ends the wait too: waiting for a precheck that the PC freeze never produces cost the 23:00 slot.
  const precheckDone = (): boolean => precheckIsTonight(readPrecheckOnly(p.statusDir), p.now().getTime()) || precheckCorrupt(p.statusDir) !== undefined || (slot === '23' && 'sha' in pick23(p));
  const t0 = p.now().getTime();
  const skip = (reason: string): number => { record(p, slot, nightVerdict(d.readNightly()), d.readNightly()?.sha ?? '', false, [reason]); return 0; };
  let waitedMs = 0;
  for (;;) {
    const dec = slotDecision({ slot, lockLive: d.lockLive(), precheckDone: precheckDone(), waitedMs });
    if (dec.action === 'skip') return skip(dec.reason);
    if (dec.action === 'wait') {
      d.waitForPrecheck(dec.maxMs);
      // A call that saw nothing used up to one clamped chunk; the next decision re-reads and asks for the rest.
      waitedMs += Math.min(dec.maxMs, WAIT_CALL_MAX_MS);
      continue;
    }
    break;
  }
  // Fail closed: an unusable precheck file gates every slot's push (it is UNKNOWN, not clear). A missing file is unchanged.
  const bad = precheckCorrupt(p.statusDir);
  if (bad) { const st0 = d.readNightly(); record(p, slot, nightVerdict(st0), st0?.sha ?? '', false, [bad]); return 0; }
  if (slot === '23') {
    const waitNote = awaitPcGate(d, t0);
    // The fix loop may have taken the night while this slot waited.
    const after = slotDecision({ slot, lockLive: d.lockLive(), precheckDone: true, waitedMs });
    return after.action === 'skip' ? skip(after.reason) : attempt23(d, waitNote);
  }
  const st = d.readNightly();
  if (!st) { record(p, slot, 'not-run', '', false, ['no nightly status to pick a push target from']); return 0; }
  if (tryReverify(d, slot, nightVerdict(st), deadlineStartMs(p.now().getTime()))) return 0;
  const opts = { wtRel: PUSH_SLOT_WT_REL, slot };
  if (pushRoute({ st, usable: true }) === 'clean') pushCleanNight(p, st, startMs, false, '', opts);
  else pushLastGreen(p, st.sha, startMs, opts);
  // The pickers can decline without writing a status; this slot still leaves its row.
  const s = readPushStatus(p.statusDir);
  if (!s || s.slot !== slot || s.finishedAt < new Date(startMs).toISOString()) record(p, slot, nightVerdict(st), st.sha, false, ['no push target: the picker found nothing safe to push (see the output above)']);
  return 0;
}

// ---- real wiring ----

const slotArg = (argv: readonly string[]): PushSlot | undefined => {
  const i = argv.indexOf('--slot');
  const v = i >= 0 ? argv[i + 1] : undefined;
  return v === '23' || v === '02' || v === '05' ? v : undefined;
};

export function main(argv: readonly string[] = process.argv.slice(2)): number {
  const slot = slotArg(argv);
  if (!slot) { process.stderr.write('usage: push-slot.ts --slot 23|02|05\n'); return 2; }
  const repo = resolve(import.meta.dirname, '../..');
  const common = gitCommonDirOrExit(repo);
  const statusDir = join(common, 'tte-gate');
  if (argv.includes('--probe')) return precheckIsTonight(readPrecheckOnly(statusDir), Date.now()) || precheckCorrupt(statusDir) !== undefined ? 0 : 1;
  const push: PushDeps = {
    env: process.env, repo, statusDir, now: () => new Date(), out: (s) => void process.stdout.write(s),
    run: (cmd, args, cwd, env, timeout) => {
      const r = spawnSync(cmd, [...args], { cwd, env: { ...env } as NodeJS.ProcessEnv, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...(timeout ? { timeout, killSignal: 'SIGKILL' as const } : {}) });
      return { code: r.status ?? 1, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
    },
  };
  const deps: SlotDeps = {
    push,
    lockLive: () => {
      const l = lockPath(statusDir);
      if (!existsSync(l)) return false;
      return !lockDead({ startedMs: statSync(l).mtimeMs, nowMs: Date.now(), pid: parseLockPid(readFileSync(l, 'utf8')), localOffsetMin: osOffsetMin(osLocalMinutes(), new Date()) });
    },
    readNightly: () => readStatus(statusDir),
    explain: (sha) => {
      const tree = push.run('git', ['rev-parse', `${sha}^{tree}`], repo, process.env).stdout.trim();
      return explainEvidence({ sha, tree }, readEvidence(defaultEvidencePath(common)));
    },
    waitForPcGate: realWaitForPcGate(repo, PRECHECK_WAIT_INTERVAL_S),
    submitGate: () => void spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/pc-gate.ts', 'submit', '--force'], { cwd: repo, stdio: 'inherit' }),
    waitForPrecheck: (maxMs) => spawnSync('sh', ['tools/ci/wait-until.sh', '--timeout', String(Math.floor(maxMs / 1000)), '--interval', String(PRECHECK_WAIT_INTERVAL_S), '--', 'corepack', 'pnpm', 'exec', 'tsx', 'tools/ci/push-slot.ts', '--slot', slot, '--probe'], { cwd: repo, stdio: 'inherit' }).status === 0,
  };
  return pushSlot(deps, slot, Date.now());
}

if (process.argv[1]?.endsWith('push-slot.ts')) process.exit(main());
