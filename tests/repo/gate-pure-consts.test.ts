import { describe, expect, it } from 'vitest';
import { NEUTRAL, T1_STEPS, WARN_SEC, isT1Neutral } from '../../tools/ci/gate-pure';

describe('gate-pure constants', () => {
  it('every non-glob NEUTRAL entry is neutral', () => {
    const plain = NEUTRAL.filter((e) => !e.includes('*'));
    expect(plain.length).toBeGreaterThan(1);
    expect(plain.every((e) => /^[\w./-]+$/.test(e))).toBe(true);
    for (const e of plain) expect(isT1Neutral(e), e).toBe(true);
  });
  it('the glob and directory examples are neutral', () => {
    expect(isT1Neutral('ideas/brainstorm/long-gate-x.md')).toBe(true);
    expect(isT1Neutral(['.claude', 'agent' + '-memory', 'a.md'].join('/'))).toBe(true);
  });
  it('WARN_SEC is 300', () => {
    expect(WARN_SEC).toBe(300);
  });
  it('T1_STEPS starts with lint, ends with size:check, no duplicates', () => {
    expect(T1_STEPS[0]).toBe('lint');
    expect(T1_STEPS[T1_STEPS.length - 1]).toBe('size:check');
    expect(new Set(T1_STEPS).size).toBe(T1_STEPS.length);
  });
});
