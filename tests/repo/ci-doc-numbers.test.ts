import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Docs repeat numbers owned by tools/ci; pin them to the source values. */
export function mentionsBudget(text: string, sec: number): boolean {
  return new RegExp(`budget ${String(sec)} s\\b`).test(text);
}
export function mentionsLaneLimit(text: string, n: number): boolean {
  return new RegExp(`\\b${String(n)} tests\\b`).test(text);
}

const read = (p: string): string => readFileSync(p, 'utf8');
const budgetSec = (JSON.parse(read('tools/ci/e2e-nightly-set.json')) as { budgetSec: number }).budgetSec;
const laneMatch = /const LANE_TEST_LIMIT = (\d+)/.exec(read('tools/ci/e2e-route-lanes.ts'));
const laneLimit = Number(laneMatch?.[1]);

describe('docs repeat CI source numbers', () => {
  it('reads the source values', () => {
    expect(budgetSec).toBeGreaterThan(0);
    expect(laneLimit).toBeGreaterThan(0);
  });
  it.each(['docs/TESTING.md', 'docs/OPTIMISTIC-CI.md'])('%s states the nightly budget', (f) => {
    expect(mentionsBudget(read(f), budgetSec)).toBe(true);
  });
  it.each(['docs/PROCESS-FLOW.md', 'docs/TESTING.md'])('%s states the lane test limit', (f) => {
    expect(mentionsLaneLimit(read(f), laneLimit)).toBe(true);
  });
  it('the checkers fail on edited text', () => {
    expect(mentionsBudget(read('docs/TESTING.md').replaceAll(`budget ${String(budgetSec)} s`, 'budget 1 s'), budgetSec)).toBe(false);
    expect(mentionsLaneLimit(read('docs/PROCESS-FLOW.md').replaceAll(`${String(laneLimit)} tests`, '1 tests'), laneLimit)).toBe(false);
  });
});
