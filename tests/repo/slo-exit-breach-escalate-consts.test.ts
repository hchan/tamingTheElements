import { describe, expect, it } from 'vitest';
import { EXIT_BREACH, EXIT_ESCALATE, GATE_PLACE_WARN_MIN, drillFinding, exitCodeFor } from '../../tools/ci/slo-logic';

describe('slo exit codes and thresholds', () => {
  it('pins the constants', () => {
    expect(EXIT_BREACH).toBe(31);
    expect(EXIT_ESCALATE).toBe(32);
    expect(GATE_PLACE_WARN_MIN).toBe(30);
  });

  it('maps the drill finding to EXIT_BREACH', () => {
    expect(exitCodeFor([drillFinding()])).toBe(EXIT_BREACH);
  });

  it('an unacked escalate finding wins over breach', () => {
    const esc = { ...drillFinding(), stage: 'x', level: 'escalate' as const };
    expect(exitCodeFor([drillFinding(), esc])).toBe(EXIT_ESCALATE);
  });

  it('an acked escalate finding falls back to EXIT_BREACH', () => {
    const esc = { ...drillFinding(), stage: 'x', level: 'escalate' as const, acked: true };
    expect(exitCodeFor([drillFinding(), esc])).toBe(EXIT_BREACH);
  });
});
