/**
 * Push slot (owner 2026-12-11: main is pushed and Pages deployed at 23:00, 02:00 and 05:00 local every night): ONE push attempt per
 * run, `tsx tools/ci/push-slot.ts --slot 23|02|05`. Never forced, never an untested sha, never another branch.
 *   - A live nightly-fix lock means the fix loop holds the night: skip and record `holds the night` (any slot).
 *   - Slot 23 waits (bounded, tools/ci/wait-until.sh, at most 100 min) for tonight's precheck row (nightly-precheck.json), then pushes
 *     that precheck-green sha only if the PC gate is also green at exactly that sha and the newest nightly has no new unrecorded red.
 *   - Slots 02 and 05 use the existing pickers (`pushCleanNight` for a clean run, else `pushLastGreen`) in their own worktree
 *     `.scratch/push-slot-wt`, so they never fight the 23:00 nightly worktree.
 * The push lands through `pushThroughPusher` (push-main lease; lease-held is recorded, never retried with force). Pages is dispatched
 * only when the push moved origin/main (`pushed`, never `already-on-origin`). Every attempt writes a slot-tagged status and ledger row.
 * `slotDecision` is pure. Tests: tests/repo/push-slot.test.ts.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { lockPath } from './nightly-fix-state';
import { lockDead, parseLockPid } from './nightly-lock';
import { osLocalMinutes } from './os-local-clock';
import { osOffsetMin } from './pc-gate-logic';
import { readPcStatus } from './nightly-case-a';
import { readStatus } from './nightly-e2e';
import { readPrecheck, type PrecheckStatus } from './nightly-precheck';
import { appendPushRun, dispatchPages, describePush, nightVerdict, pushCleanNight, pushLastGreen, pushOutcomeBlocker, pushOutcomeOk, pushReason, pushRoute, pushStatusPath, pushThroughPusher, readPushStatus, type PushDeps, type PushSlot, type PushStatus } from './nightly-push';
import type { NightVerdict } from './nightly-push-history';
import type { NightlyStatus } from './nightly-status';

export const PUSH_SLOT_WT_REL = join('.scratch', 'push-slot-wt');
/** Slot 23 waits at most this long for tonight's precheck. */
export const PRECHECK_WAIT_MAX_MS = 100 * 60_000;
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
}

function record(d: PushDeps, slot: PushSlot, verdict: NightVerdict, sha: string, pushed: boolean, blockers: string[], untestedLocal = 0): void {
  const s: PushStatus = { schema: 1, verdict, sha, pushedSha: sha, pushed, blockers, reason: pushReason(pushed, blockers), untestedLocal, finishedAt: d.now().toISOString(), slot };
  mkdirSync(d.statusDir, { recursive: true });
  writeFileSync(pushStatusPath(d.statusDir), `${JSON.stringify(s, null, 2)}\n`);
  appendPushRun(d.statusDir, s);
  for (const l of describePush(s)) d.out(`${l}\n`);
}

/** Slot 23: push tonight's precheck-green sha when the PC gate is green at it too and the newest nightly has no new red. Returns 0. */
function attempt23(d: SlotDeps): number {
  const p = d.push;
  const st = d.readNightly();
  const verdict = nightVerdict(st);
  const pre = readPrecheck(p.statusDir);
  const sha = pre?.sha ?? st?.sha ?? '';
  const fail = (...b: string[]): number => { record(p, '23', verdict, sha, false, b); return 0; };
  if (!precheckIsTonight(pre, p.now().getTime())) return fail('no precheck row finished tonight; never pushing an untested sha');
  if (!pre.pass) return fail(`tonight's precheck gate:commit failed at ${pre.sha.slice(0, 7)}`);
  const pc = readPcStatus(p.statusDir);
  if (pc?.state !== 'pass' || pc.sha !== pre.sha) return fail(`PC gate is not green at ${pre.sha.slice(0, 7)} (state ${pc?.state ?? 'unknown'} at ${(pc?.sha ?? 'none').slice(0, 7)})`);
  if (verdict === 'new-red') return fail('the newest nightly has a new unrecorded red; not pushing');
  const git = (...a: string[]): { code: number; stdout: string } => p.run('git', a, p.repo, p.env);
  git('fetch', 'origin', 'main');
  if (git('merge-base', '--is-ancestor', 'origin/main', pre.sha).code !== 0) return fail(`origin/main is not an ancestor of ${pre.sha.slice(0, 7)}; not a fast-forward`);
  if (git('merge-base', '--is-ancestor', pre.sha, 'main').code !== 0) return fail(`${pre.sha.slice(0, 7)} is not on main`);
  const out = pushThroughPusher(p, pre.sha, deadlineStartMs(p.now().getTime()), 'push slot 23');
  if (!pushOutcomeOk(out)) return fail(pushOutcomeBlocker(out));
  // Pages only when origin/main actually moved.
  if (out.kind === 'pushed') dispatchPages(p);
  record(p, '23', 'green', pre.sha, true, []);
  return 0;
}

/** One push attempt for `slot`. Returns 0 (the outcome is in the slot-tagged status and ledger row). */
export function pushSlot(d: SlotDeps, slot: PushSlot, startMs: number): number {
  const p = d.push;
  const precheckDone = (): boolean => precheckIsTonight(readPrecheck(p.statusDir), p.now().getTime());
  let waitedMs = 0;
  for (;;) {
    const dec = slotDecision({ slot, lockLive: d.lockLive(), precheckDone: precheckDone(), waitedMs });
    if (dec.action === 'skip') {
      record(p, slot, nightVerdict(d.readNightly()), d.readNightly()?.sha ?? '', false, [dec.reason]);
      return 0;
    }
    if (dec.action === 'wait') {
      d.waitForPrecheck(dec.maxMs);
      waitedMs = PRECHECK_WAIT_MAX_MS; // one bounded wait per run; what it saw is re-read by the next decision
      continue;
    }
    break;
  }
  if (slot === '23') return attempt23(d);
  const st = d.readNightly();
  if (!st) { record(p, slot, 'not-run', '', false, ['no nightly status to pick a push target from']); return 0; }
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
  const common = spawnSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: repo, encoding: 'utf8' }).stdout.trim();
  const statusDir = join(common, 'tte-gate');
  if (argv.includes('--probe')) return precheckIsTonight(readPrecheck(statusDir), Date.now()) ? 0 : 1;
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
    waitForPrecheck: (maxMs) => spawnSync('sh', ['tools/ci/wait-until.sh', '--timeout', String(Math.floor(maxMs / 1000)), '--interval', String(PRECHECK_WAIT_INTERVAL_S), '--', 'corepack', 'pnpm', 'exec', 'tsx', 'tools/ci/push-slot.ts', '--slot', slot, '--probe'], { cwd: repo, stdio: 'inherit' }).status === 0,
  };
  return pushSlot(deps, slot, Date.now());
}

if (process.argv[1]?.endsWith('push-slot.ts')) process.exit(main());
