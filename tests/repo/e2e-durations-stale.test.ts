import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { durationsAgeDays, durationsStale, STALE_AFTER_DAYS } from '../../tools/ci/e2e-durations';
import { durationsPath } from '../../tools/ci/touched-specs';

const day = 86_400_000;
const at = Date.parse('2026-12-21T12:00:00Z');

describe('e2e-durations staleness guard', () => {
  it('is fresh up to the limit and stale after it', () => {
    expect(durationsStale({ recordedAt: new Date(at - STALE_AFTER_DAYS * day).toISOString() }, at)).toBe(false);
    expect(durationsStale({ recordedAt: new Date(at - (STALE_AFTER_DAYS + 1) * day).toISOString() }, at)).toBe(true);
  });
  it('counts whole days and treats an unreadable stamp as stale', () => {
    expect(durationsAgeDays({ recordedAt: '2026-12-02T03:24:15.356Z' }, at)).toBe(19);
    expect(durationsStale({ recordedAt: 'r' }, at)).toBe(true);
  });
  it('warns (does not fail) when the recorded file is stale', () => {
    const d = JSON.parse(readFileSync(durationsPath, 'utf8')) as { recordedAt: string };
    expect(Number.isNaN(Date.parse(d.recordedAt))).toBe(false);
    if (durationsStale(d, Date.now())) console.warn(`e2e-durations.json is stale (recorded ${d.recordedAt}); run: corepack pnpm e2e:durations -- --age`);
  });
});
