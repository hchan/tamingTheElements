import { describe, expect, it } from 'vitest';
import { matchOutcome } from './match-outcome';

describe('matchOutcome', () => {
  it('gives a drawn World Tour battle to the CPU', () => {
    expect(matchOutcome(-1, 'battle')).toBe(1);
  });
  it('keeps draws in Versus and practice', () => {
    expect(matchOutcome(-1, 'versus')).toBe(-1);
    expect(matchOutcome(-1, 'practice')).toBe(-1);
  });
  it('leaves decided results alone', () => {
    expect(matchOutcome(0, 'battle')).toBe(0);
    expect(matchOutcome(1, 'battle')).toBe(1);
    expect(matchOutcome(0, 'versus')).toBe(0);
  });
});
