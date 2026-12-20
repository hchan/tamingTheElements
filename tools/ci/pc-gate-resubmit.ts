/** pc:gate tick: when a submit is skipped by the nightly window, record the due-at time and print "resubmits at 07:00" once per window. */
import { WINDOW_END_MIN, inNightlyWindow, shiftLocal } from './pc-gate-logic';

/** Epoch ms of the next 07:00 local after `now` (the end of the current nightly window). */
export function windowEndMs(now: Date, localOffsetMin = 0): number {
  const l = shiftLocal(now, localOffsetMin);
  const at = (addDays: number): number => new Date(l.getFullYear(), l.getMonth(), l.getDate() + addDays, WINDOW_END_MIN / 60).getTime() - localOffsetMin * 60_000;
  return at(0) > now.getTime() ? at(0) : at(1);
}

const hhmm = (ms: number, localOffsetMin: number): string => {
  const d = shiftLocal(new Date(ms), localOffsetMin);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** The due-at to store plus the line to print for a window skip; line is null when this window's due-at was already recorded (print once). Null outside the window. */
export function resubmitNote(now: Date, recordedDueAt: number | null | undefined, localOffsetMin = 0): { dueAt: number; line: string | null } | null {
  if (!inNightlyWindow(now, localOffsetMin)) return null;
  const dueAt = windowEndMs(now, localOffsetMin);
  if (recordedDueAt === dueAt) return { dueAt, line: null };
  return { dueAt, line: `pc-gate: resubmits at ${hhmm(dueAt, localOffsetMin)} (nightly window ends)\n` };
}
