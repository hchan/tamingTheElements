/**
 * Immediate nightly alarms for the coordinator Monitor (its grep: RED|GREEN|HEARTBEAT|MISSED|SLO BREACH|silence).
 * Two cases that used to leave only a status file: the nightly was never submitted (precheck failed) and the PC job
 * died before its report (exit 93 job lost, low free RAM). Pure formatting plus an injectable writer; no banners.
 */
import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { notifyFile } from './pc-gate-notify';

export type AlarmWriter = (line: string) => void;

const oneLine = (s: string): string => s.replace(/\s+/g, ' ').trim().slice(0, 200);

export function notRunAlarm(at: Date, reason: string): string {
  return `${at.toISOString()} nightly RED stage=nightly not-run: ${oneLine(reason)}`;
}

export function lostAlarm(at: Date, exit: number | null, detail: string): string {
  return `${at.toISOString()} nightly RED stage=nightly lost: exit ${exit === null ? 'unknown' : String(exit)} (${oneLine(detail)})`;
}

/** Appends to the notify file; never throws, writes nothing without HOME or the env override. */
export function fileAlarmWriter(env: Readonly<Record<string, string | undefined>>): AlarmWriter {
  return (line) => {
    try {
      const f = notifyFile(env);
      if (!f) return;
      mkdirSync(dirname(f), { recursive: true });
      appendFileSync(f, `${line}\n`);
    } catch { /* an alarm must never break the nightly */ }
  };
}
