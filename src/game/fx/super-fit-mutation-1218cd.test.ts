import { describe, expect, it } from 'vitest';
import { fitInBox } from './super-fit';

// Mutation audit 1218cd. Equivalent mutant: dropping the `frameW === frameH` shortcut gives the same {box, box}
// (s = box / w, w * s = box; exact for the values tested here).
describe('fitInBox mutation audit', () => {
  it('scales the longer side to the box, keeping aspect', () => {
    expect(fitInBox(200, 100, 50)).toEqual({ w: 50, h: 25 });
    expect(fitInBox(100, 200, 50)).toEqual({ w: 25, h: 50 });
    expect(fitInBox(10, 40, 80)).toEqual({ w: 20, h: 80 });
  });
  it('scales small frames up too', () => {
    expect(fitInBox(2, 1, 100)).toEqual({ w: 100, h: 50 });
  });
  it('square frame fills the box', () => {
    expect(fitInBox(64, 64, 30)).toEqual({ w: 30, h: 30 });
  });
  it('zero, negative or non-finite sizes fall back to the square box', () => {
    for (const [w, h] of [[0, 10], [10, 0], [-5, 10], [10, -5], [NaN, 10], [10, NaN], [Infinity, 10], [10, Infinity], [0, 0]] as const) {
      expect(fitInBox(w, h, 40)).toEqual({ w: 40, h: 40 });
    }
  });
  it('wide frame keeps width as the long side', () => {
    expect(fitInBox(300, 100, 60)).toEqual({ w: 60, h: 20 });
  });
});
