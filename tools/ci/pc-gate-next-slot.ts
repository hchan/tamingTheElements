/** Next hourly PC-gate submit slot: minutes to the next local clock hour, and the skip-line suffix built from it. */
import { hourStartMs } from './pc-gate-logic';

const HOUR_SKIP_REASON = 'a gate was already submitted this clock hour';

/** Whole minutes (rounded up, 1..60) until the next local clock hour opens the next hourly submit slot; mirrors decide()'s hourStart. */
export function nextSlotMinutes(now: Date, localOffsetMin = 0): number {
  return Math.max(1, Math.ceil((hourStartMs(now, localOffsetMin) + 3_600_000 - now.getTime()) / 60_000));
}

/** Skip-line suffix: ` next slot in N min` for the hourly skip reason, else ''. */
export function nextSlotSuffix(reason: string, now: Date, localOffsetMin = 0): string {
  return reason === HOUR_SKIP_REASON ? `; next slot in ${nextSlotMinutes(now, localOffsetMin)} min` : '';
}
