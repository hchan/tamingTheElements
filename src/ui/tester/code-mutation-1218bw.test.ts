import { describe, expect, it } from 'vitest';
import { KONAMI, advanceKonami } from './code';

const feed = (codes: readonly string[], from = 0): number => codes.reduce((p, c) => advanceKonami(p, c), from);

describe('advanceKonami exact (1218bw)', () => {
  it('pins the sequence', () => {
    expect(KONAMI.join(',')).toBe('ArrowUp,ArrowUp,ArrowDown,ArrowDown,ArrowLeft,ArrowRight,ArrowLeft,ArrowRight,KeyB,KeyA');
  });
  it('advances one step per correct key through the whole code', () => {
    KONAMI.forEach((c, i) => { expect(advanceKonami(i, c)).toBe(i + 1); });
  });
  it('resets to 0 on a wrong key that starts nothing', () => {
    expect(advanceKonami(5, 'KeyZ')).toBe(0);
    expect(advanceKonami(1, 'ArrowDown')).toBe(0);
    expect(advanceKonami(0, 'KeyA')).toBe(0);
  });
  it('a repeated first key keeps one step (prefix fallback)', () => {
    expect(advanceKonami(1, 'ArrowUp')).toBe(2);
    expect(feed(['ArrowUp', 'ArrowUp', 'ArrowUp'])).toBe(2);
    expect(feed(['ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown'])).toBe(4);
  });
  it('restarts from ArrowUp mid-sequence', () => {
    expect(advanceKonami(3, 'ArrowUp')).toBe(1);
    expect(advanceKonami(9, 'ArrowUp')).toBe(1);
    expect(advanceKonami(9, 'KeyB')).toBe(0);
  });
  it('a junk key in the middle breaks the run and a clean run still completes', () => {
    expect(feed(['ArrowUp', 'ArrowUp', 'KeyX', 'ArrowDown'])).toBe(0);
    expect(feed(['KeyX', ...KONAMI])).toBe(KONAMI.length);
    expect(feed(['ArrowUp', 'ArrowDown', ...KONAMI])).toBe(KONAMI.length);
  });
});
