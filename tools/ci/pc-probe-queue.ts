// PC probe helpers: read and cache the e2e router queue state (the PC job server's cpu lanes).
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pausedLaneNotes } from '../gpu-queue/client-pure';

/** pc:probe's view of the e2e router queue (the PC job server's cpu lanes): "busy (N queued, holder X)" versus idle. */
type LaneItems = { running?: { owner?: unknown }[]; queued?: unknown[]; hold?: unknown; paused_unrecorded?: boolean };
export type QueueStatus = Record<string, LaneItems | undefined>;

const CPU_LANES = ['cpu-short', 'cpu-full', 'cpu-unit'];

/** The redacted clauses for the probe line: the router queue (cpu lanes), then any lane paused with no recorded reason. */
export function formatQueue(lanes: QueueStatus | undefined): string {
  if (!lanes) return '';
  return [routerClause(lanes), ...pausedLaneNotes(lanes)].filter(Boolean).join('; ');
}

/** Empty when the status has no cpu lanes. */
function routerClause(lanes: QueueStatus): string {
  let queued = 0;
  let known = false;
  const holders: string[] = [];
  for (const n of CPU_LANES) {
    const l = lanes[n];
    if (!l) continue;
    known = true;
    queued += l.queued?.length ?? 0;
    for (const r of l.running ?? []) holders.push(typeof r.owner === 'string' && r.owner ? r.owner : '?');
  }
  if (!known) return '';
  if (holders.length === 0 && queued === 0) return 'router queue idle';
  return `router queue busy (${String(queued)} queued, holder ${holders.length ? holders.join('+') : 'none'})`;
}

/** Per-lane stuck record: since when the lane showed jobs queued but none running, or a RAM-floor hold. */
export interface LaneState {
  at: number;
  lanes: Record<string, { sinceMs: number; reason: string }>;
  /** Gate job queue place (> 1 = waiting behind others) and since when it has been above 1. */
  gate?: { place: number; sinceMs: number };
}
export const LANE_STATE_FILE = 'lane-state.json';

/** Pure: fold one lane snapshot into the previous state. A lane keeps its `sinceMs` while it stays stuck and loses it the moment it is not. */
export function updateLaneState(prev: LaneState | undefined, lanes: QueueStatus | undefined, nowMs: number, gatePlace?: number): LaneState {
  const out: LaneState = { at: nowMs, lanes: {} };
  for (const n of CPU_LANES) {
    const l = lanes?.[n];
    if (!l) continue;
    const queued = l.queued?.length ?? 0;
    const running = l.running?.length ?? 0;
    const reason = l.hold ? 'RAM-floor hold' : queued > 0 && running === 0 ? `${String(queued)} queued, none running` : undefined;
    if (reason) out.lanes[n] = { sinceMs: prev?.lanes[n]?.sinceMs ?? nowMs, reason };
  }
  if (gatePlace !== undefined && gatePlace > 1) out.gate = { place: gatePlace, sinceMs: prev?.gate?.sinceMs ?? nowMs };
  return out;
}

/** Read, fold and write `<dir>/lane-state.json` (dir = <git common dir>/tte-gate). Best effort: never throws, skipped when the queue was unreadable. */
export function recordLaneState(dir: string, lanes: QueueStatus | undefined, nowMs: number, gatePlace?: number): void {
  if (!lanes) return;
  try {
    const file = join(dir, LANE_STATE_FILE);
    let prev: LaneState | undefined;
    try { prev = JSON.parse(readFileSync(file, 'utf8')) as LaneState; } catch { /* first snapshot */ }
    mkdirSync(dir, { recursive: true });
    const tmp = `${file}.${String(process.pid)}.tmp`;
    writeFileSync(tmp, `${JSON.stringify(updateLaneState(prev, lanes, nowMs, gatePlace))}\n`);
    renameSync(tmp, file);
  } catch { /* the probe line matters more than the record */ }
}

/** Limit of the optional queue read: it runs after the verdict, so a hung ssh there must never hang pc:probe. */
export const QUEUE_READ_MS = 10_000;

/** Best effort: undefined when the queue cannot be read or does not answer within `ms` (the probe line then stays as it was). */
export async function readQueue(client: { laneStatus(signal?: AbortSignal): Promise<QueueStatus> } | undefined, ms: number = QUEUE_READ_MS): Promise<QueueStatus | undefined> {
  if (!client) return undefined;
  let timer: NodeJS.Timeout | undefined;
  const ac = new AbortController();
  try {
    const limit = new Promise<undefined>((res) => {
      timer = setTimeout(() => {
        ac.abort();
        res(undefined);
      }, ms);
    });
    return await Promise.race([client.laneStatus(ac.signal), limit]);
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}
