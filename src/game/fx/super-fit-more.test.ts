import { describe, expect, it } from 'vitest';
import { fitInBox } from './super-fit';

describe('fitInBox more', () => {
  it('guards an infinite height next to a finite width', () => {
    expect(fitInBox(10, Infinity, 300)).toEqual({ w: 300, h: 300 });
    expect(fitInBox(10, -Infinity, 300)).toEqual({ w: 300, h: 300 });
  });
  it('a square frame returns the box exactly, not a rescaled float (11 * (100 / 11) is not 100)', () => {
    expect(11 * (100 / 11)).not.toBe(100);
    expect(fitInBox(11, 11, 100)).toEqual({ w: 100, h: 100 });
  });
  it('the longer side lands exactly on the box for both orientations', () => {
    expect(fitInBox(1000, 250, 300)).toEqual({ w: 300, h: 75 });
    expect(fitInBox(250, 1000, 300)).toEqual({ w: 75, h: 300 });
  });
  it('upscales a small frame to the box', () => {
    expect(fitInBox(10, 5, 100)).toEqual({ w: 100, h: 50 });
  });
});
