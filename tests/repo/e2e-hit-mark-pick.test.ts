import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { pickHitMarkCases } from '../e2e/support/hit-mark-pick';

const CASES = ['fire', 'water', 'earth', 'air'] as const;
const DAY = 86_400_000;
const spec = readFileSync('tests/e2e/hit-mark-element.spec.ts', 'utf8');

describe('hit-mark element rotation', () => {
  it('runs one element per day, stable within a day', () => {
    const a = pickHitMarkCases(CASES, {}, 5 * DAY + 100);
    const b = pickHitMarkCases(CASES, {}, 6 * DAY - 1);
    expect(a).toHaveLength(1);
    expect(b).toEqual(a);
  });
  it('covers every element over one rotation period', () => {
    const seen = new Set<string>();
    for (let d = 0; d < CASES.length; d++) for (const c of pickHitMarkCases(CASES, {}, (20_000 + d) * DAY)) seen.add(c);
    expect([...seen].sort()).toEqual([...CASES].sort());
  });
  it('TTE_E2E_HIT_MARK_FULL=1 runs all', () => {
    expect(pickHitMarkCases(CASES, { TTE_E2E_HIT_MARK_FULL: '1' }, 3 * DAY)).toEqual(CASES);
  });
  it('the spec uses the picker for full motion (the reduced case moved to a unit test)', () => {
    expect(spec).toContain('pickHitMarkCases(CASES, process.env, Date.now())');
    expect(spec).toContain('for (const [element, hero] of FULL_MOTION)');
  });
});
