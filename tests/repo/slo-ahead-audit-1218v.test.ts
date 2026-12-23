import { describe, expect, it } from 'vitest';
import { AHEAD_BREACH, AHEAD_NEXT, AHEAD_WARN, aheadBreachIn, aheadFinding } from '../../tools/ci/slo-ahead';

describe('slo-ahead boundaries (audit 1218v)', () => {
  it('thresholds are 150 and 200 and below warn yields nothing', () => {
    expect([AHEAD_WARN, AHEAD_BREACH]).toEqual([150, 200]);
    expect(aheadFinding(149)).toBeUndefined();
    expect(aheadFinding(0)).toBeUndefined();
  });
  it('exactly warn is a warn and exactly breach is a breach, with full finding shape', () => {
    expect(aheadFinding(150)).toEqual({ stage: 'ahead', missed: 150, level: 'warn', cause: 'ahead: main is 150 commits ahead of origin/main (warn 150, breach 200)', next: AHEAD_NEXT, acked: false });
    expect(aheadFinding(199)?.level).toBe('warn');
    expect(aheadFinding(200)?.level).toBe('breach');
    expect(aheadFinding(512)?.missed).toBe(512);
  });
  it('non-finite counts give no finding', () => {
    expect(aheadFinding(Number.NaN)).toBeUndefined();
    expect(aheadFinding(Number.POSITIVE_INFINITY)).toBeUndefined();
  });
  it('aheadBreachIn matches BREACH and ESCALATE lines only, trimmed, anchored', () => {
    expect(aheadBreachIn('SLO BREACH ahead x1')).toBe(true);
    expect(aheadBreachIn('ok\n  SLO ESCALATE ahead x3  \n')).toBe(true);
    expect(aheadBreachIn('SLO WARN ahead x1')).toBe(false);
    expect(aheadBreachIn('SLO BREACH push x1')).toBe(false);
    expect(aheadBreachIn('note SLO BREACH ahead x1')).toBe(false);
    expect(aheadBreachIn('SLO BREACH ahead')).toBe(false);
  });
});

describe('AHEAD_NEXT wording (rule 11 flow)', () => {
  it('names submit --force, nightly:submit (only when none pending), then push:main <sha>, in order', () => {
    const a = AHEAD_NEXT.indexOf('pnpm pc:gate submit --force');
    const b = AHEAD_NEXT.indexOf('pnpm nightly:submit');
    const c = AHEAD_NEXT.indexOf('pnpm push:main <sha>');
    expect(a).toBeGreaterThanOrEqual(0);
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThan(b);
    expect(AHEAD_NEXT).toContain('only when none is pending');
  });
});
