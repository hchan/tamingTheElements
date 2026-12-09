import { describe, expect, it } from 'vitest';
import type { NightlyStatus } from '../../tools/ci/nightly-status';
import {
  collectUnfinished,
  GATE_TIMEOUT_MS,
  MORNING_STOP_HOUR,
  NIGHT_SLOT_HOUR,
  nightStartFor,
  RETRY_CUTOFF,
  RETRY_EXITS,
  ROUND_TIMEOUT_MS,
  STOP_EXITS,
  STOP_HOUR,
} from '../../tools/ci/nightly-fix-logic-schedule';

const status = (state: NightlyStatus['state'], exit: number | null): NightlyStatus => ({
  schema: 1,
  state,
  sha: 'x',
  rawId: 'x',
  startedAt: '',
  finishedAt: '',
  exit,
  ranOn: '',
  failed: [],
  flaky: [],
  unrecorded: [],
  reason: '',
});

describe('nightly schedule exit sets and hours', () => {
  it('pins the exit sets', () => {
    expect([...RETRY_EXITS]).toEqual([94, 95]);
    expect([...STOP_EXITS]).toEqual([89, 94, 95, 96]);
    for (const e of RETRY_EXITS) expect(STOP_EXITS).toContain(e);
  });
  it('pins cutoff, hours and timeouts', () => {
    expect(RETRY_CUTOFF).toEqual({ hour: 4, minute: 30 });
    expect(STOP_HOUR).toBe(22);
    expect(MORNING_STOP_HOUR).toBe(7);
    expect(NIGHT_SLOT_HOUR).toBe(23);
    expect(ROUND_TIMEOUT_MS).toBe(25 * 60_000);
    expect(GATE_TIMEOUT_MS).toBe(90 * 60_000);
  });
  it('maps a 02:00 job to the 23:00 slot of the evening before', () => {
    const n = nightStartFor(new Date(2026, 0, 2, 2, 0));
    expect(n.getHours()).toBe(NIGHT_SLOT_HOUR);
    expect(n.getDate()).toBe(1);
  });
  it('collectUnfinished retries on 94 but not on 96', () => {
    expect(collectUnfinished(status('not-run', 94))).toBe(true);
    expect(collectUnfinished(status('not-run', 96))).toBe(false);
  });
});
