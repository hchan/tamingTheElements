/** Pure helpers of the PC job client (env parsing, exit-code mapping, lane and priority planning); no I/O. Re-exported by client.ts. */
import { EXIT } from '../ci/pc-remote';

/** Smallest accepted TTE_JOBS_POLL_MS; anything lower would busy-loop against the PC. */
export const POLL_MS_FLOOR = 100;
/** Largest accepted TTE_JOBS_POLL_MS: setTimeout runs delays above 2^31-1 after 1 ms, the busy loop the floor stops. */
export const POLL_MS_CEIL = 2_147_483_647;
export const POLL_MS_DEFAULT = 2000;
/** Poll interval while a job is still queued (nothing to stream yet), unless TTE_JOBS_POLL_MS is set. */
export const POLL_MS_QUEUED = 10_000;
export const pollMsOf = (env: Record<string, string | undefined>): number => {
  const raw = env['TTE_JOBS_POLL_MS'];
  if (raw === undefined || !/^\d+$/.test(raw)) return POLL_MS_DEFAULT;
  const v = Number(raw);
  return v >= POLL_MS_FLOOR && v <= POLL_MS_CEIL ? v : POLL_MS_DEFAULT;
};

/** How long a poll loop tolerates an unreachable PC before giving up (time-based; env TTE_JOBS_UNREACHABLE_MS overrides). */
export const UNREACHABLE_GRACE_MS = 120_000;
export const graceMsOf = (env: Record<string, string | undefined>): number => {
  const raw = env['TTE_JOBS_UNREACHABLE_MS'];
  return raw !== undefined && /^\d+$/.test(raw) ? Number(raw) : UNREACHABLE_GRACE_MS;
};

export const FINAL = new Set(['done', 'failed', 'cancelled', 'lost']);
/** Every state a live server reports; a reply with any other state (e.g. metadata without `state`, which ctl.py logs as "unknown") is suspect. */
export const KNOWN_STATES = new Set(['queued', 'running', 'cancelling', ...FINAL]);
/** Polls in a row with an unrecognised state before a wait loop gives up with EXIT.lost. */
export const UNKNOWN_STATE_POLLS = 3;
/** Consecutive-unknown counter after one poll: reset by a known state, else prev + 1. */
export const unknownStreak = (state: string, prev: number): number => (KNOWN_STATES.has(state) ? 0 : prev + 1);
/** One-line message for the unknown-state give-up (exit 93). */
export const unknownStateMessage = (id: string, state: string): string => `job ${id}: server reports unrecognised state "${state}" ${String(UNKNOWN_STATE_POLLS)} polls in a row; treating it as lost`;
/** True when a poll error text is the unknown-state give-up from `unknownStateMessage`. */
export const isUnknownStateError = (text: string): boolean => text.includes('server reports unrecognised state') && text.includes('treating it as lost');
/** Next log offset: only an integer >= prev is accepted (a string, NaN, negative or backwards value keeps prev, so `--offset NaN` is never sent). */
export const nextOffset = (raw: unknown, prev: number): number => (typeof raw === 'number' && Number.isInteger(raw) && raw >= prev ? raw : prev);

/** Exit code for a finished raw job. A failed job with no numeric rc died without reporting (infra fault): 93 (lost), never 1 (red). */
export function finalExit(state: string, rc: unknown): number {
  if (state === 'lost') return EXIT.lost;
  if (state === 'cancelled') return 130;
  if (typeof rc === 'number') return rc;
  return state === 'done' ? 0 : EXIT.lost;
}

/** One clause per lane the server marks `paused_unrecorded`: its pueue group is paused but no hold is recorded. */
export function pausedLaneNotes(lanes: object): string[] {
  return Object.entries(lanes as Record<string, { paused_unrecorded?: unknown } | undefined>)
    .filter(([, l]) => l?.paused_unrecorded === true)
    .map(([n]) => `${n} lane paused, no recorded reason`);
}

export type RawLane = 'cpu-short' | 'cpu-full' | 'cpu-unit';
/** `cpu-unit` (builder unit gate, own lane so it does not wait behind e2e or pc-gate) needs the server cap `raw-lane-unit`; an older server gets `cpu-short`. */
export function effectiveLane(lane: RawLane, caps: unknown): RawLane {
  return lane === 'cpu-unit' && !(Array.isArray(caps) && caps.includes('raw-lane-unit')) ? 'cpu-short' : lane;
}
export type RawPriority = 'normal' | 'high' | 'top';
/**
 * Where and how a raw job is queued for the server's caps. `top` (pc-gate, owner 2026-12-01) is queued ahead of every waiting job whatever
 * its age (cap `raw-priority-top`); an older server only knows `high` (ahead of young normal jobs); a server with neither would leave it
 * FIFO behind builder jobs, so it goes to `cpu-full`, which builders never use. Pure.
 */
export function submitPlan(lane: RawLane, priority: RawPriority, caps: unknown): { lane: RawLane; flags: string[] } {
  const has = (c: string): boolean => Array.isArray(caps) && caps.includes(c);
  if (priority === 'top') {
    if (has('raw-priority-top')) return { lane: effectiveLane(lane, caps), flags: ['--priority', 'top'] };
    if (has('raw-priority')) return { lane: effectiveLane(lane, caps), flags: ['--priority', 'high'] };
    return { lane: 'cpu-full', flags: [] };
  }
  return { lane: effectiveLane(lane, caps), flags: priority === 'high' && has('raw-priority') ? ['--priority', 'high'] : [] };
}
