/**
 * pc-gate status store: the stored status type and its file read/write (split out of pc-gate.ts so pc-gate-alarms.ts never imports pc-gate.ts at runtime).
 * pc-gate.ts re-exports every name here.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { EMPTY_STATUS, type FailureInfo, type PcGateStatus } from './pc-gate-logic';
import type { RedClass } from './pc-gate-fallbacks';
import { redact } from './redact';

export const errText = (e: unknown): string => redact(e instanceof Error ? e.message : String(e));

export type StoredStatus = PcGateStatus & {
  rawId: string | null; jobId: string | null; updatedAt: string;
  /** Parsed failure of the last red job (detail max 10 lines, last 40 log lines, cause, stage, exit code; redacted). */
  failure: FailureInfo | null;
  /** Dedupe key of the last line written to the notification queue, and epoch ms of the last heartbeat line. */
  notifiedKey?: string | null; heartbeatAt?: number | null;
  /** Dedupe key of the last missed-slots alarm line (null when none is active). */
  missedKey?: string | null;
  /** red-classify fallback verdict of the last red (flaky: its unit specs pass alone); null when not classified. */
  redClass?: RedClass | null;
  /** Priority flag actually sent with the last submit, and where the job stood in the queue right after it. */
  sentPriority?: string | null; queuePlace?: 'queued' | 'running' | null;
  /** `stage:count` keys of the SLO breach lines already written (dedupe). */
  sloKeys?: string[];
  /** Keys (`slot:condition`) of the stalled and watchdog alarm lines already written this slot (dedupe). */
  stalledKeys?: string[];
  /** Episode key of the last stale-verdict line written (one line per episode). */
  staleKey?: string | null;
  /** Epoch ms (07:00 local) a nightly-window skip said the gate resubmits; the "resubmits at" line prints once per value. */
  resubmitDueAt?: number | null;
  /** Sha whose rc=124 timeout was already requeued once (pc-gate-requeue.ts). */
  timeoutRequeuedSha?: string | null;
  /** Set by readStored when the status file exists but cannot be parsed (never persisted); absent for a missing file (never run). */
  unreadable?: string;
};

export const statusFile = (dir: string): string => join(dir, 'pc-gate-status.json');
export const historyFile = (dir: string): string => join(dir, 'pc-gate-history.jsonl');
const tickFile = (dir: string): string => join(dir, 'pc-gate-tick.json');

/**
 * The time of the last completed tick, for the `no tick` alarm only. Apart from the status file, which a tick with nothing to
 * say does not write and whose `updatedAt` other readers take as the time of the state. Never throws.
 */
export function markTick(dir: string, now: Date): void {
  try {
    mkdirSync(dir, { recursive: true });
    const tmp = `${tickFile(dir)}.${String(process.pid)}.tmp`;
    writeFileSync(tmp, `${JSON.stringify({ lastTickAt: now.toISOString() })}\n`);
    renameSync(tmp, tickFile(dir));
  } catch { /* a missing trace only raises the alarm */ }
}

export function readLastTick(dir: string): string | undefined {
  try {
    const at = (JSON.parse(readFileSync(tickFile(dir), 'utf8')) as { lastTickAt?: unknown }).lastTickAt;
    return typeof at === 'string' ? at : undefined;
  } catch {
    return undefined;
  }
}

export function readStored(dir: string): StoredStatus {
  const blank: StoredStatus = { ...EMPTY_STATUS, rawId: null, jobId: null, updatedAt: '', failure: null };
  try {
    const j = JSON.parse(readFileSync(statusFile(dir), 'utf8')) as Partial<StoredStatus>;
    return { ...blank, ...j, freeze: { ...EMPTY_STATUS.freeze, ...(j.freeze ?? {}) }, failed: Array.isArray(j.failed) ? j.failed : [], failure: j.failure ?? null };
  } catch (e) {
    if (!existsSync(statusFile(dir))) return blank;
    return { ...blank, unreadable: `${statusFile(dir)}: ${errText(e)}` };
  }
}

export function writeStored(dir: string, s: StoredStatus): void {
  mkdirSync(dir, { recursive: true });
  const tmp = `${statusFile(dir)}.${String(process.pid)}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(s, null, 2)}\n`);
  renameSync(tmp, statusFile(dir));
  const hp = historyFile(dir);
  const old = existsSync(hp) ? readFileSync(hp, 'utf8').split('\n').filter(Boolean) : [];
  writeFileSync(hp, `${[...old, JSON.stringify(s)].slice(-200).join('\n')}\n`);
}
