import { describe, expect, it } from 'vitest';
import { KONAMI, advanceKonami } from './code';

const run = (codes: readonly string[]): number => codes.reduce(advanceKonami, 0);

describe('advanceKonami', () => {
  it('completes on the exact sequence', () => {
    expect(run(KONAMI)).toBe(KONAMI.length);
  });
  it('advances one step per correct key', () => {
    expect(advanceKonami(0, 'ArrowUp')).toBe(1);
    expect(advanceKonami(8, 'KeyB')).toBe(9);
  });
  it('resets on a wrong key', () => {
    expect(advanceKonami(5, 'KeyZ')).toBe(0);
  });
  it('a wrong key that is the first key falls back by prefix overlap ; a stray key before the sequence is harmless', () => {
    expect(advanceKonami(2, 'ArrowUp')).toBe(2);
    expect(run(['KeyZ', ...KONAMI])).toBe(KONAMI.length);
  });
  it('unlocks with an extra leading Up (overlap fallback)', () => {
    expect(run(['ArrowUp', ...KONAMI])).toBe(KONAMI.length);
    expect(run(['ArrowUp', 'ArrowUp', ...KONAMI])).toBe(KONAMI.length);
  });
  it('does not complete with a missing final key', () => {
    expect(run(KONAMI.slice(0, -1))).toBe(KONAMI.length - 1);
  });
});
