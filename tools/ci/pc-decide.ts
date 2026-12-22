/**
 * Pure decision function of the PC-first e2e router: given the request, the latest PC probe, what already happened in this call,
 * the Mac load and the seconds waited so far, pick the next Step. No I/O, no host/address/user/key literals.
 * Invariants: never Mac after a PC exit 0 or 1; at most 2 PC attempts and 1 Mac attempt per call; the Mac only ever takes short runs
 * (<= testLimit tests incl. repeats; run/smoke/pages; not --pc, not --pc-detach) unless TTE_ALLOW_MAC_E2E=1 (`allowMac`).
 * A `fail` step also carries finished runs (exit 0/1/...): `code` is then the final exit code of the call.
 */
import { BESIDE_MAX_LOAD } from './pc-lane-concurrency';
import type { LaneName } from './pc-job';

export type { LaneName };

export type PcView =
  | { state: 'up' | 'busy'; why?: 'load' | 'ram' | 'detail' | 'ssh-throttled'; lanes: Record<LaneName, 'idle' | 'busy'>; gpuJobs: number; young: boolean; load1?: number }
  | { state: 'down'; why: 'unreachable' | 'timeout' | 'wsl' }
  | { state: 'broken'; why: 'frames' | 'disk' | 'clone' };

export type Policy = 'mac' | 'wait' | 'fail';

export interface Ask {
  kind: 'run' | 'smoke' | 'pages' | 'flake' | 'vitest-browser';
  /** Tests selected, repeats included; undefined = unknown (not short). */
  tests: number | undefined;
  /** Lane the router would pick without a probe. */
  lane: LaneName;
  /** --pc-lane, --full or explicit spec files were given: no spill to the full lane, and a full lane is not a short-only run. */
  laneForced: boolean;
  /** --pc */
  pc: boolean;
  /** --pc-detach */
  detach: boolean;
  policy: Policy;
  /** TTE_ALLOW_MAC_E2E=1: lifts the short-only limit. */
  allowMac: boolean;
  /** TTE_E2E_PC_ONLY=1 or --pc-only: never the Mac; a down PC exits 94 at once unless TTE_PC_WAIT_SEC is set (the router sets pcWaitMaxSec from it), and a stop while down gives 94, not 130. */
  pcOnly?: boolean;
  /** Lanes run concurrently (pc-lane-concurrency-1220; false under the `.claude/pc-lanes-serial.on` switch): a busy full lane alone does not hold a short job while probe load1 <= BESIDE_MAX_LOAD. */
  besideFull?: boolean;
}

export interface LastRun {
  where: 'pc' | 'mac';
  exit: number;
  /** Where in the PC pipeline a 3 or 93 happened. */
  stage?: 'upload' | 'fetch' | 'memory';
}
export interface History {
  pcAttempts: number;
  macAttempts: number;
  /** The one allowed re-attach after exit 255 was already used. */
  reattached?: boolean;
  last?: LastRun;
}
export interface Limits {
  testLimit: number;
  macLoadMax: number;
  macLoadWaitSec: number;
  pcBusyWaitSec: number;
  pcWaitMaxSec: number;
  /** Poll step while waiting for the Mac load or a down PC. */
  pollSec: number;
}
export const DEFAULT_LIMITS: Limits = { testLimit: 150, macLoadMax: 14, macLoadWaitSec: 900, pcBusyWaitSec: 600, pcWaitMaxSec: 1800, pollSec: 120 };
export const EXIT_NO_RUNNER = 89;
export const EXIT_MAC_RETRY = 75;

export type Step =
  | { do: 'pc'; lane: LaneName; attach?: true }
  | { do: 'mac'; reason: string }
  | { do: 'wait'; sec: number; why: string }
  | { do: 'fail'; code: number; reason: string };

/** Short-lane hold (owner 2026-11-30): above this PC load1, or while a full run holds the PC, a short job is not submitted (exit 93 job lost at load 26-45). */
export const PC_SHORT_MAX_LOAD = 25;
/** Longest total wait spent holding a short job for that guard; afterwards it is submitted anyway. The hold itself never picks the Mac (policy mac still can, elsewhere).
 * Scope: per router call, not per retry. `waitedSec` is the single counter e2e-route keeps for the whole call and never resets on a PC retry, so
 * the cap is shared by the first submit and every retry; a new `pnpm e2e` call starts at 0. A Mac-eligible policy-mac job is not held here (busy branch uses pcBusyWaitSec). */
export const PC_SHORT_HOLD_MAX_SEC = 600;
const PC_ATTEMPTS_MAX = 2;
const BUSY_POLL_SEC = 30;
const SHORT_KINDS: readonly Ask['kind'][] = ['run', 'smoke', 'pages'];
const failStep = (code: number, reason: string): Step => ({ do: 'fail', code, reason });
type Live = Extract<PcView, { lanes: unknown }>;
const isLive = (v: PcView): v is Live => v.state === 'up' || v.state === 'busy';

/** May this call ever run on the Mac? */
export function macEligible(ask: Ask, limits: Limits): boolean {
  if (ask.pcOnly) return false;
  if (ask.allowMac) return true;
  if (ask.pc || ask.detach || !SHORT_KINDS.includes(ask.kind)) return false;
  if (ask.laneForced && ask.lane === 'full') return false;
  return ask.tests !== undefined && ask.tests <= limits.testLimit;
}

/** Lane for a PC run: spill a busy short lane to an idle full lane when no GPU job runs. */
export function pcLane(ask: Ask, view: Live): LaneName {
  if (!ask.laneForced && ask.lane === 'short' && view.lanes.short === 'busy' && view.lanes.full === 'idle' && view.gpuJobs === 0) return 'full';
  return ask.lane;
}

/** The Mac guard: run when load is fine, else wait, then give up with exit 89. */
function macStep(reason: string, macLoad: number | undefined, waitedSec: number, limits: Limits): Step {
  if (macLoad !== undefined && macLoad > limits.macLoadMax) {
    const left = limits.macLoadWaitSec - waitedSec;
    const load = `Mac load ${macLoad.toFixed(1)}/${String(limits.macLoadMax)}`;
    if (left <= 0) return failStep(EXIT_NO_RUNNER, `no runner: ${load} after ${String(waitedSec)} s (${reason})`);
    return { do: 'wait', sec: Math.min(limits.pollSec, left), why: `${load}, PC unavailable (${reason})` };
  }
  return { do: 'mac', reason };
}

const policyOf = (ask: Ask): Policy => (ask.pc || ask.detach ? 'fail' : ask.pcOnly && ask.policy === 'mac' ? 'wait' : ask.policy);
const viewWhy = (v: PcView): string => `PC ${v.state}${v.why ? ` (${v.why})` : ''}`;
const viewCode = (v: PcView): number => (v.state === 'broken' ? (v.why === 'frames' ? 96 : 97) : v.state === 'busy' ? 95 : 94);

/** Hold a short-lane PC submit while the PC is overloaded or a full run holds it (bounded; the Mac is never used for this). */
export function shortHold(ask: Ask, view: PcView, waitedSec: number): Step | undefined {
  if (ask.pc || ask.detach || !isLive(view) || ask.lane !== 'short' || waitedSec >= PC_SHORT_HOLD_MAX_SEC) return undefined;
  const hot = view.load1 !== undefined && view.load1 > PC_SHORT_MAX_LOAD;
  if (!hot && view.lanes.full !== 'busy') return undefined;
  if (!hot && ask.besideFull === true && view.load1 !== undefined && view.load1 <= BESIDE_MAX_LOAD) return undefined;
  const why = hot ? `PC load ${String(view.load1)}/${String(PC_SHORT_MAX_LOAD)}, holding short job` : 'full run holds the PC, holding short job';
  return { do: 'wait', sec: Math.min(BUSY_POLL_SEC, PC_SHORT_HOLD_MAX_SEC - waitedSec), why };
}

/** The probe-state table: the PC is the first choice; the Mac takes eligible runs only. */
function byProbe(ask: Ask, view: PcView, h: History, macLoad: number | undefined, waitedSec: number, limits: Limits): Step {
  if (view.state === 'up') return shortHold(ask, view, waitedSec) ?? { do: 'pc', lane: pcLane(ask, view) };
  const policy = policyOf(ask);
  const why = viewWhy(view);
  const code = viewCode(view);
  const canMac = h.macAttempts < 1 && policy === 'mac' && macEligible(ask, limits);
  if (view.state === 'busy') {
    // No Mac fallback: the PC's own lane queue handles the wait (no polling).
    if (!canMac) return shortHold(ask, view, waitedSec) ?? { do: 'pc', lane: pcLane(ask, view) };
    if (waitedSec < limits.pcBusyWaitSec) return { do: 'wait', sec: Math.min(BUSY_POLL_SEC, limits.pcBusyWaitSec - waitedSec), why };
    return macStep(why, macLoad, waitedSec - limits.pcBusyWaitSec, limits);
  }
  if (view.state === 'down' && !ask.allowMac && !(policy === 'wait' && waitedSec < limits.pcWaitMaxSec)) return failStep(94, why);
  if (canMac) return macStep(why, macLoad, waitedSec, limits);
  if (policy === 'wait' && view.state === 'down' && waitedSec < limits.pcWaitMaxSec) {
    return { do: 'wait', sec: Math.min(limits.pollSec, limits.pcWaitMaxSec - waitedSec), why };
  }
  return failStep(code, view.state === 'broken' && view.why !== 'frames' ? `${why}: PC needs setup` : why);
}

/** The after-PC-exit table. */
function afterPc(ask: Ask, view: PcView, h: History, last: LastRun, macLoad: number | undefined, waitedSec: number, limits: Limits): Step {
  const x = last.exit;
  const toMac = (reason: string): Step => {
    if (h.macAttempts >= 1 || policyOf(ask) !== 'mac' || !macEligible(ask, limits)) return failStep(x, `${reason}; no Mac fallback`);
    return macStep(reason, macLoad, waitedSec, limits);
  };
  const again = (): Step => (h.pcAttempts < PC_ATTEMPTS_MAX && isLive(view) ? (shortHold(ask, view, waitedSec) ?? { do: 'pc', lane: pcLane(ask, view) }) : toMac(`PC exit ${String(x)}`));
  if (x === 0 || x === 1 || x === 2 || x === 124 || x === 130) return failStep(x, 'final');
  switch (x) {
    case 93:
      return last.stage === 'memory' ? failStep(93, 'PC memory guard (final)') : again();
    case 255:
      return h.reattached ? toMac('ssh given up') : { do: 'pc', lane: ask.lane, attach: true };
    case 94:
      return ask.allowMac ? toMac('PC exit 94') : failStep(94, 'PC down (final, no Mac fallback)');
    case 95:
      return toMac(`PC exit ${String(x)}`);
    case 96:
      return toMac('PC frames stall');
    case 92:
      return again();
    case 3:
      return last.stage === 'fetch' ? failStep(3, 'result fetch failed (final)') : again();
    case 97:
    case 98:
    case 99:
      return toMac(`PC needs setup (exit ${String(x)})`);
    default:
      return failStep(x, 'PC exit, no fallback');
  }
}

/** Decide the next step. `view` is a fresh probe taken just before the call. */
export function decide(ask: Ask, view: PcView, h: History, macLoad: number | undefined, waitedSec: number, limits: Limits = DEFAULT_LIMITS): Step {
  const last = h.last;
  if (!last) return byProbe(ask, view, h, macLoad, waitedSec, limits);
  if (last.where === 'pc') return afterPc(ask, view, h, last, macLoad, waitedSec, limits);
  // after a Mac attempt: only exit 75 (no slot) goes back to the PC
  if (last.exit === EXIT_MAC_RETRY && isLive(view) && h.pcAttempts < PC_ATTEMPTS_MAX) return { do: 'pc', lane: pcLane(ask, view) };
  return failStep(last.exit, 'Mac run finished');
}
