// Cases added because a hand-flipped condition in the module left its sibling tests green (idea mutation-probe-tools-ci-2-1216).
import { describe, expect, it } from 'vitest';
import { parseCommand, headedFlag } from '../../tools/ci/browser-slot-args';
import { CLOCK_STEP_THRESHOLD_MS, clockStepLine, clockStepLines } from '../../tools/ci/clock-step';
import { wantsDocsOnlyPath } from '../../tools/ci/gate-docs-only';
import { judgeAbilityGates } from '../../tools/ci/ability-usage-gates';
import type { UsageRow } from '../../tools/sim/ability-usage';

describe('clock-step', () => {
  it('the threshold itself is not a step, one ms over is', () => {
    expect(clockStepLine(CLOCK_STEP_THRESHOLD_MS, 0, 'unit')).toBeNull();
    expect(clockStepLine(-CLOCK_STEP_THRESHOLD_MS, 0, 'unit')).toBeNull();
    expect(clockStepLine(CLOCK_STEP_THRESHOLD_MS + 1, 0, 'unit')).toBe('clock stepped forward 2 s during unit');
  });
  it('rounds seconds to nearest, not down', () => {
    expect(clockStepLine(0, 2600, 'unit')).toBe('clock stepped back 3 s during unit');
  });
  it('a log line without a stage name is not collected', () => {
    expect(clockStepLines('clock stepped back 7 s during \nclock stepped back 7 s during unit')).toEqual(['clock stepped back 7 s during unit']);
  });
});

describe('gate-docs-only', () => {
  it('wantsDocsOnlyPath is false (not a throw) when git cannot say', () => {
    expect(wantsDocsOnlyPath(['tsx', 'tools/ci/gate-fast.ts'], '/nonexistent-dir-for-probe')).toBe(false);
  });
});

describe('browser-slot-args', () => {
  it('parseCommand drops later bare -- tokens but keeps one in head position', () => {
    expect(parseCommand(['--', 'a', '--', 'b'])).toEqual(['a', 'b']);
    expect(parseCommand(['a', '--', 'b'])).toEqual(['b']);
    expect(parseCommand(['--', '--', 'b'])).toEqual(['--', 'b']);
  });
  it('headedFlag catches --headed=true and only an exact TTE_ALLOW_HEADED=1 allows it', () => {
    expect(headedFlag(['pw', '--headed=true'], {})).toBe('--headed=true');
    expect(headedFlag(['pw', '--headed'], { TTE_ALLOW_HEADED: '0' })).toBe('--headed');
    expect(headedFlag(['pw', '--headed'], { TTE_ALLOW_HEADED: 'true' })).toBe('--headed');
  });
});

describe('ability-usage-gates boundaries and messages', () => {
  const row = (over: Partial<UsageRow>): UsageRow => ({ race: 'x', ability: 'a', castsPerMinute: 1, castShare: 0.5, ...over } as UsageRow);
  const cfg = { deadBelowCastsPerMinute: 0.3, maxTopShare: { x: 0.8 } };
  it('exactly at the dead floor and exactly at the band pass', () => {
    expect(judgeAbilityGates([row({ castsPerMinute: 0.3, castShare: 0.8 })], cfg)).toEqual([]);
  });
  it('failure messages carry 2 and 3 decimals', () => {
    expect(judgeAbilityGates([row({ castsPerMinute: 0.123 })], cfg)).toEqual(['x/a is dead: 0.12 casts/min < 0.3']);
    expect(judgeAbilityGates([row({ castShare: 0.8123 })], cfg)).toEqual(['x: top slot cast share 0.812 > band 0.8']);
  });
});
