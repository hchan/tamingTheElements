import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HOLD_OVERRIDE_ENV, holdForFull, holdOverridden, waitForFull, type LaneRows } from '../../tools/ci/e2e-route-hold';

const running: LaneRows = { 'cpu-full': { running: [{ owner: 'a' }], queued: [] }, 'cpu-short': { running: [], queued: [] } };
const queued: LaneRows = { 'cpu-full': { running: [], queued: [{}] } };
const idle: LaneRows = { 'cpu-full': { running: [], queued: [] }, 'cpu-short': { running: [{}], queued: [] } };

describe('hold short e2e while a full run holds the PC', () => {
  it('a running or queued full job holds a short job', () => {
    expect(holdForFull(running, 'short', false)).toBe(true);
    expect(holdForFull(queued, 'short', false)).toBe(true);
  });
  it('the override does not hold', () => {
    expect(holdForFull(running, 'short', true)).toBe(false);
    expect(holdOverridden({ [HOLD_OVERRIDE_ENV]: '1' })).toBe(true);
    expect(holdOverridden({})).toBe(false);
  });
  it('no full job does not hold (a busy short lane alone is not a reason)', () => {
    expect(holdForFull(idle, 'short', false)).toBe(false);
    expect(holdForFull({}, 'short', false)).toBe(false);
  });
  it('a full-lane submit is never held', () => {
    expect(holdForFull(running, 'full', false)).toBe(false);
  });
  it('waits with one line, is bounded, and releases when the full job ends', async () => {
    const seq = [running, running, idle];
    const lines: string[] = [];
    const slept: number[] = [];
    const w = await waitForFull(
      () => Promise.resolve(seq.shift() as LaneRows),
      (l) => lines.push(l),
      (s) => {
        slept.push(s);
        return Promise.resolve();
      },
      { pollSec: 10 },
    );
    expect(w).toBe(20);
    expect(slept).toEqual([10, 10]);
    expect(lines).toHaveLength(1);
    const lines2: string[] = [];
    const w2 = await waitForFull(() => Promise.resolve(running), (l) => lines2.push(l), () => Promise.resolve(), { maxSec: 60, pollSec: 30 });
    expect(w2).toBe(60);
    expect(lines2[1]).toContain('submitting anyway');
  });
  it('the router queue path calls the hold', () => {
    expect(readFileSync('tools/ci/e2e-route-remote.ts', 'utf8')).toContain('waitForFull(');
  });
});
