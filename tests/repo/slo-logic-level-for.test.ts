import { describe, expect, it } from 'vitest';
import { levelFor, type Level } from '../../tools/ci/slo-logic';

const row = { warn: 2, breach: 4, escalate: 7 };

describe('levelFor', () => {
  const cases: [number, Level][] = [
    [0, 'ok'],
    [1, 'ok'], // warn - 1
    [2, 'warn'], // warn boundary
    [3, 'warn'], // breach - 1
    [4, 'breach'], // breach boundary
    [6, 'breach'], // escalate - 1
    [7, 'escalate'], // escalate boundary
    [50, 'escalate'],
  ];
  it.each(cases)('missed %i is %s', (missed, level) => {
    expect(levelFor(missed, row)).toBe(level);
  });

  it('works with the shipped 1/2/3 thresholds', () => {
    const r = { warn: 1, breach: 2, escalate: 3 };
    expect([0, 1, 2, 3].map((m) => levelFor(m, r))).toEqual(['ok', 'warn', 'breach', 'escalate']);
  });
});
