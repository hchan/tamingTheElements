// Decides whether a lost nightly e2e run is automatically resubmitted (at most once per night, only when the PC is up). Pure logic.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deadlineFor } from './nightly-fix-logic-schedule';
import type { NightlyStatus } from './nightly-status';

/** Router exit for a PC job that died before it wrote a report ("PC job lost", e2e-result.ts 93). */
export const JOB_LOST_EXIT = 93;
/** At most this many automatic resubmits per night. */
export const MAX_RESUBMITS_PER_NIGHT = 1;
/** Time a full e2e run needs; a resubmit that cannot finish this long before the hard stop is skipped. */
export const FULL_RUN_MS = 2.5 * 3600_000;

export interface ResubmitInput {
  /** Newest nightly status (the lost run), or undefined when none was readable. */
  readonly status: NightlyStatus | undefined;
  /** `pnpm pc:probe` verdict, injected by the caller. */
  readonly probeUp: boolean;
  /** Resubmits already made for this night (from the night's own marker/ledger). */
  readonly priorResubmits: number;
  readonly now: Date;
  readonly localOffsetMin?: number;
}

export interface ResubmitDecision {
  readonly resubmit: boolean;
  /** Always set: every decision, skip or go, is recorded with its cause. */
  readonly reason: string;
}

/** A lost job (infra), not a red run and not a precheck failure. */
export const isJobLost = (s: NightlyStatus | undefined): boolean => s?.state === 'not-run' && (s.exit === JOB_LOST_EXIT || /PC job lost/i.test(s.reason));

/** The router submit itself failed (nightly-e2e.ts `submit`: reason starts with "submit failed" or "no job id from the router"); no PC job exists, so a retry is safe. */
export const isSubmitFailed = (s: NightlyStatus | undefined): boolean => s?.state === 'not-run' && /^(submit failed|no job id from the router)/.test(s.reason);

/** Pure: resubmit once when the PC job was lost or the submit failed and the PC is back, never after the night's hard stop (07:00; 22:00 for a daytime run). */
export function decideResubmit(i: ResubmitInput): ResubmitDecision {
  const no = (reason: string): ResubmitDecision => ({ resubmit: false, reason });
  const s = i.status;
  if (!s) return no('skip resubmit: no readable nightly status');
  if (!isJobLost(s) && !isSubmitFailed(s)) return no(`skip resubmit: run is ${s.state} (exit ${String(s.exit)}), not a lost job`);
  if (i.priorResubmits >= MAX_RESUBMITS_PER_NIGHT) return no(`skip resubmit: already resubmitted ${String(i.priorResubmits)} time(s) this night`);
  const start = new Date(s.startedAt);
  if (!Number.isFinite(start.getTime())) return no('skip resubmit: status has no valid startedAt');
  const stop = deadlineFor(start, i.localOffsetMin ?? 0);
  if (i.now.getTime() >= stop.getTime()) return no(`skip resubmit: past the hard stop ${stop.toISOString()}`);
  if (i.now.getTime() + FULL_RUN_MS > stop.getTime()) return no(`skip resubmit: margin too small, a full run (~2.5 h) cannot finish before the hard stop ${stop.toISOString()}`);
  if (!i.probeUp) return no('skip resubmit: PC probe is down');
  return { resubmit: true, reason: `resubmit: ${isSubmitFailed(s) ? 'submit failed' : 'PC job lost'} (exit ${String(s.exit)}), PC probe up, before hard stop ${stop.toISOString()}` };
}

/** Marker file in the status dir; lives outside nightly-status.json because submit overwrites that file. */
export const RESUBMIT_MARKER = 'nightly-resubmit.json';

/** What `pcProbeUp` needs from the nightly Deps (structural, so this module does not import nightly-e2e). */
export interface ProbeDeps {
  readonly repo: string;
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly run: (cmd: string, args: readonly string[], cwd: string, env: Readonly<Record<string, string | undefined>>, timeoutMs?: number) => { code: number };
  /** Injected probe (tests); absent in production, which runs `pnpm pc:probe` synchronously through `run` (exit 0 = up). */
  readonly pcProbeUp?: () => boolean;
}

/** True when the PC answers. Synchronous so submitRetryOn stays sync. Never throws: a failed probe counts as down. */
export function pcProbeUp(d: ProbeDeps): boolean {
  try {
    return d.pcProbeUp ? d.pcProbeUp() : d.run('corepack', ['pnpm', '-s', 'pc:probe'], d.repo, d.env, 90_000).code === 0;
  } catch { return false; }
}

/** Resubmits already made for the lost run (marker keyed by its startedAt); 0 when none, unreadable or for another run. */
export function readResubmitCount(dir: string, s: NightlyStatus | undefined): number {
  if (!s) return 0;
  try {
    const m = JSON.parse(readFileSync(join(dir, RESUBMIT_MARKER), 'utf8')) as { startedAt?: unknown; count?: unknown };
    return m.startedAt === s.startedAt && typeof m.count === 'number' ? m.count : 0;
  } catch { return 0; }
}

/** Records one more resubmit for the lost run. */
export function bumpResubmitCount(dir: string, s: NightlyStatus): void {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, RESUBMIT_MARKER), JSON.stringify({ startedAt: s.startedAt, count: readResubmitCount(dir, s) + 1 }));
}
