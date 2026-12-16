import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The status-ring pixel tests take screenshots at about 10-20 s each on the loaded PC and the 300 s timeout was hit twice
// (nightly at de63fb7 with 14 tide shots). The tide half is split so no test takes more than a handful of shots.
const spec = readFileSync('tests/e2e/status-ring.spec.ts', 'utf8');

describe('status-ring spec shot budget', () => {
  it('splits the tide pixel test into a draw test and a motion test', () => {
    expect(spec).toContain("['left', 'right', 'tide', 'tide-motion'] as const");
  });

  it('has no idle-noise sweep inside the tide tests', () => {
    expect(spec).not.toContain('worstNoise');
    expect(spec).not.toContain('none-win');
  });

  it('keeps the tide motion loop at five windows or fewer', () => {
    const m = /for \(let w = 2; w <= (\d+); w\+\+\)/.exec(spec);
    expect(m, 'tide window loop').not.toBeNull();
    expect(Number(m?.[1])).toBeLessThanOrEqual(5);
  });
});
