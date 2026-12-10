import { describe, expect, it } from 'vitest';
import { collapseHistory, formatHistory, padDigit } from './input-history';

describe('padDigit', () => {
  it('maps dir8 indices to numpad digits facing right', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((d) => padDigit(d))).toEqual([6, 9, 8, 7, 4, 1, 2, 3]);
  });

  it('mirrors left and right when facing left, keeping up and down', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((d) => padDigit(d, -1))).toEqual([4, 7, 8, 9, 6, 3, 2, 1]);
  });

  it('returns neutral 5 for -1 and out-of-range input in both facings', () => {
    for (const facing of [1, -1] as const) {
      expect(padDigit(-1, facing)).toBe(5);
      expect(padDigit(8, facing)).toBe(5);
      expect(padDigit(-5, facing)).toBe(5);
    }
  });
});

describe('collapseHistory', () => {
  it('returns an empty list for no samples', () => {
    expect(collapseHistory([])).toEqual([]);
  });

  it('run-length collapses consecutive equal samples, oldest first', () => {
    expect(collapseHistory([6, 2, 2, 0, 0, 0])).toEqual([
      { pad: 2, ticks: 1 },
      { pad: 8, ticks: 2 },
      { pad: 6, ticks: 3 },
    ]);
  });

  it('does not merge separated runs of the same direction', () => {
    expect(collapseHistory([0, -1, 0])).toEqual([
      { pad: 6, ticks: 1 },
      { pad: 5, ticks: 1 },
      { pad: 6, ticks: 1 },
    ]);
  });

  it('merges neutral and invalid samples into one neutral run', () => {
    expect(collapseHistory([-1, -1, 9])).toEqual([{ pad: 5, ticks: 3 }]);
  });

  it('mirrors when facing left', () => {
    expect(collapseHistory([0, 0, 4], -1)).toEqual([
      { pad: 4, ticks: 2 },
      { pad: 6, ticks: 1 },
    ]);
  });

  it('does not mutate its input', () => {
    const dirs = [0, 0, 1];
    collapseHistory(dirs);
    expect(dirs).toEqual([0, 0, 1]);
  });
});

describe('formatHistory', () => {
  const entries = [
    { pad: 2, ticks: 3 },
    { pad: 5, ticks: 1 },
    { pad: 3, ticks: 2 },
    { pad: 6, ticks: 1 },
  ];

  it('formats numpad digits space-separated, newest last', () => {
    expect(formatHistory(entries)).toBe('2 5 3 6');
  });

  it('formats arrows', () => {
    expect(formatHistory(entries, { arrows: true })).toBe('↓ • ↘ →');
  });

  it('skips neutral entries when asked', () => {
    expect(formatHistory(entries, { skipNeutral: true })).toBe('2 3 6');
    expect(formatHistory(entries, { arrows: true, skipNeutral: true })).toBe('↓ ↘ →');
  });

  it('covers every arrow glyph', () => {
    const all = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((pad) => ({ pad, ticks: 1 }));
    expect(formatHistory(all, { arrows: true })).toBe('↙ ↓ ↘ ← • → ↖ ↑ ↗');
  });

  it('returns an empty string for no entries', () => {
    expect(formatHistory([])).toBe('');
  });

  it('round-trips a quarter-circle motion', () => {
    // down, down-forward, forward held for 2, 1, 4 ticks facing left
    const dirs = [6, 6, 7, 4, 4, 4, 4];
    expect(formatHistory(collapseHistory(dirs, -1))).toBe('2 1 6');
  });
});
