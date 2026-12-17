// Writes <worktree>/.scratch/pc-queue-status.json after a PC queue submit, so a coordinator tick can read a builder's queue position.
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { redact } from './redact';

export interface PcQueueStatus {
  /** 1 = next to run (or running), N = N-1 jobs ahead. */
  position: number;
  /** Owners of the jobs running in the lane ('none' when nothing runs). Never a host, IP or user. */
  holder: string;
  submittedAt: string;
  job: string;
}

type Lanes = Record<string, { running?: { owner?: unknown }[] } | undefined>;
/** The slice of the queue client this module needs. */
export interface QueueProbe {
  ahead?(rawId: string): Promise<number>;
  laneStatus?(signal?: AbortSignal): Promise<Lanes>;
}

export const QUEUE_STATUS_FILE = join('.scratch', 'pc-queue-status.json');

export function holderOf(lanes: Lanes | undefined, lane: string): string {
  const owners = (lanes?.[lane]?.running ?? []).map((r) => (typeof r.owner === 'string' && r.owner ? redact(r.owner) : '?'));
  return owners.length ? owners.join('+') : 'none';
}

/** Pure: the one printed line. */
export const queueLine = (s: PcQueueStatus): string => `PC queue position ${String(s.position)} (holder ${s.holder}), job ${s.job}`;

/** Best effort (never throws): reads the position and holder, writes the file atomically, returns the status or undefined. */
export async function recordQueueStatus(cwd: string, q: QueueProbe, job: string, lane: string, now: Date = new Date()): Promise<PcQueueStatus | undefined> {
  try {
    const ahead = q.ahead ? await q.ahead(job).catch(() => undefined) : undefined;
    const lanes = q.laneStatus ? await q.laneStatus().catch(() => undefined) : undefined;
    const st: PcQueueStatus = { position: (ahead ?? 0) + 1, holder: holderOf(lanes, lane), submittedAt: now.toISOString(), job };
    const file = join(cwd, QUEUE_STATUS_FILE);
    mkdirSync(join(cwd, '.scratch'), { recursive: true });
    const tmp = `${file}.${String(process.pid)}.tmp`;
    writeFileSync(tmp, `${JSON.stringify(st)}\n`);
    renameSync(tmp, file);
    return st;
  } catch {
    return undefined;
  }
}
