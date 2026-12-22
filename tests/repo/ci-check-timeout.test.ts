import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The check job grew from about 11 to 15 min and the 2026-12-21 09:23Z dispatch was cancelled
// at its 15-minute timeout, skipping the Pages deploy. Keep at least 10 minutes of headroom.
describe('ci.yml check job timeout', () => {
  it('gives the check job at least 25 minutes', () => {
    const yml = readFileSync('.github/workflows/ci.yml', 'utf8');
    const m = /\n {2}check:\n(?: {4}.*\n)*? {4}timeout-minutes: (\d+)/.exec(yml);
    expect(m, 'check job timeout-minutes not found').not.toBeNull();
    expect(Number(m?.[1])).toBeGreaterThanOrEqual(25);
  });
});
