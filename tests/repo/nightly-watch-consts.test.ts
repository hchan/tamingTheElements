import { describe, expect, it } from 'vitest';
import { MAX_RUN_H, WATCH_MAX_MS, WATCH_RETRY_MS } from '../../tools/ci/nightly-watch';

const MAX_RUN_MS = MAX_RUN_H * 3_600_000;

describe('nightly watcher constants', () => {
  it('are positive', () => {
    for (const v of [WATCH_RETRY_MS, WATCH_MAX_MS, MAX_RUN_H]) {
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThan(0);
    }
  });
  it('retry is at least one second', () => {
    expect(WATCH_RETRY_MS).toBeGreaterThanOrEqual(1000);
  });
  it('retry is shorter than one gpu:wait block, which is shorter than the watch limit', () => {
    expect(WATCH_RETRY_MS).toBeLessThan(MAX_RUN_MS);
    expect(MAX_RUN_MS).toBeLessThan(WATCH_MAX_MS);
  });
  it('the watch limit covers at least two full gpu:wait blocks', () => {
    expect(WATCH_MAX_MS).toBeGreaterThanOrEqual(2 * MAX_RUN_MS);
  });
});
