import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AHEAD_BREACH, AHEAD_NEXT, AHEAD_WARN, aheadBreachIn, aheadFinding } from '../../tools/ci/slo-ahead';
import { STEPS, tick, type Runner } from '../../tools/ci/coord-tick';

const BREACH_LINE = `SLO BREACH ahead x${String(AHEAD_BREACH)}: ahead: main is 200 commits ahead; next: ${AHEAD_NEXT}`;

describe('ahead-200 push trigger', () => {
  it('thresholds: none below warn, warn at 150, breach at 200', () => {
    expect(AHEAD_WARN).toBe(150);
    expect(AHEAD_BREACH).toBe(200);
    expect(aheadFinding(AHEAD_WARN - 1)).toBeUndefined();
    expect(aheadFinding(AHEAD_WARN)?.level).toBe('warn');
    expect(aheadFinding(AHEAD_BREACH - 1)?.level).toBe('warn');
    expect(aheadFinding(AHEAD_BREACH)?.level).toBe('breach');
    expect(aheadFinding(AHEAD_BREACH)?.next).toMatch(/on-demand.*pc:gate submit --force.*nightly:submit.*push:main/);
  });
  it('breach line detection', () => {
    expect(aheadBreachIn(BREACH_LINE)).toBe(true);
    expect(aheadBreachIn('SLO WARN ahead x150: x')).toBe(false);
    expect(aheadBreachIn('SLO BREACH gate x2: x')).toBe(false);
  });

  const run = (sloOut: string, status: string, calls: string[]): Runner => (cmd) => {
    calls.push(cmd);
    if (cmd === `${STEPS.slo} 0`) return { code: 31, out: sloOut };
    if (cmd === STEPS.aheadStatus) return { code: 0, out: status };
    return { code: 0, out: cmd === STEPS.next ? '3 launchable' : 'ok' };
  };
  const go = (sloOut: string, status: string): string[] => {
    const calls: string[] = [];
    tick({ run: run(sloOut, status, calls), load1: () => 1, mergesSinceLastTick: () => 0 });
    return calls;
  };
  it('tick submits the PC gate and the full e2e at the breach', () => {
    const calls = go(BREACH_LINE, 'nightly e2e: pass');
    expect(calls).toContain(STEPS.aheadGate);
    expect(calls).toContain(STEPS.aheadE2e);
  });
  it('tick does not double a pending e2e and does nothing without the breach', () => {
    const pending = go(BREACH_LINE, 'nightly e2e: pending for abc1234 (job 7)');
    expect(pending).toContain(STEPS.aheadGate);
    expect(pending).not.toContain(STEPS.aheadE2e);
    const none = go('', 'nightly e2e: pass');
    expect(none).not.toContain(STEPS.aheadGate);
  });
  it('rule 11 and the cadence doc name the trigger', () => {
    expect(readFileSync('.claude/rules/coordinator-loop.md', 'utf8')).toMatch(/11\. \*\*Ahead-200 push trigger/);
    expect(readFileSync('docs/OPTIMISTIC-CI.md', 'utf8')).toMatch(/Ahead-200 push trigger[\s\S]*pnpm push:main/);
  });
});
