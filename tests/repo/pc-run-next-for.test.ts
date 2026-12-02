import { describe, expect, it } from 'vitest';
import { nextFor, type PcRunNext } from '../../tools/ci/pc-run';
import type { Verdict } from '../../tools/ci/result';

/** Exhaustive on purpose: a new Verdict member fails typecheck until its next action is decided here. */
const EXPECTED: Record<Verdict, PcRunNext> = {
  ok: 'none',
  red: 'fix',
  'not-run': 'resubmit',
  'infra-lost': 'resubmit',
  usage: 'report',
};

describe('nextFor', () => {
  for (const [verdict, next] of Object.entries(EXPECTED) as [Verdict, PcRunNext][]) {
    it(`${verdict} gives ${next}`, () => {
      expect(nextFor(verdict)).toBe(next);
    });
  }
});
