import { describe, expect, it } from 'vitest';
import { PROBE_TIMEOUT_MS } from '../../tools/ci/gate-pc-down';
import { FLAG_TTL_SEC } from '../../tools/ci/pc-flag';
import {
  DOWN_TTL_SEC,
  MAX_PROBE_DETAIL_MS,
  PROBE_BACKOFF_MS,
  PROBE_DETAIL_MS,
  PROBE_TOTAL_MS,
  PROBE_TRY_MS,
  detailBudgetMs,
  probeTtlSec,
} from '../../tools/ci/pc-probe';

describe('pc probe and flag timing constants stay in step', () => {
  it('the flag TTL equals the cached-down TTL', () => {
    expect(FLAG_TTL_SEC).toBe(DOWN_TTL_SEC);
  });

  it('the down TTL is shorter than the default up TTL', () => {
    expect(DOWN_TTL_SEC).toBeLessThan(probeTtlSec({}));
  });

  it('gate-pc-down uses the probe total budget', () => {
    expect(PROBE_TIMEOUT_MS).toBe(PROBE_TOTAL_MS);
  });

  it('backoff offsets start at 0, strictly increase and fit the total', () => {
    expect(PROBE_BACKOFF_MS[0]).toBe(0);
    PROBE_BACKOFF_MS.forEach((o, i) => {
      if (i > 0) expect(o).toBeGreaterThan(PROBE_BACKOFF_MS[i - 1] as number);
      expect(o).toBeLessThan(PROBE_TOTAL_MS);
    });
  });

  it('the last try still fits inside the total budget', () => {
    expect(PROBE_TRY_MS).toBeLessThan(PROBE_TOTAL_MS);
    expect((PROBE_BACKOFF_MS[PROBE_BACKOFF_MS.length - 1] as number) + PROBE_TRY_MS).toBeLessThanOrEqual(PROBE_TOTAL_MS);
  });

  it('the detail budget default is within its ceiling and an over-ceiling env falls back to it', () => {
    expect(PROBE_DETAIL_MS).toBeLessThanOrEqual(MAX_PROBE_DETAIL_MS);
    expect(detailBudgetMs({ TTE_PC_PROBE_DETAIL_MS: String(MAX_PROBE_DETAIL_MS + 1) })).toBe(PROBE_DETAIL_MS);
  });
});
