import { describe, expect, it, vi } from 'vitest';
import { overlayHeight, overlayRect, syncTouchOverlays } from './touch-overlay';

describe('overlayRect', () => {
  it('puts a logical box over the canvas, relative to the offset parent, scaled by k', () => {
    expect(overlayRect({ touch: 'Dash', x: 100, y: 600, size: 77 }, { left: 20, top: 10 }, { left: 20, top: 0 }, 0.5)).toEqual({ left: 50, top: 310, size: 38.5 });
  });
  it('is the canvas origin for the box at 0,0 when canvas and parent coincide', () => {
    expect(overlayRect({ touch: 'Tag', x: 0, y: 0, size: 77 }, { left: 0, top: 0 }, { left: 0, top: 0 }, 1)).toEqual({ left: 0, top: 0, size: 77 });
  });
});

describe('syncTouchOverlays', () => {
  const fakeCanvas = (width: number, height: number) => ({ getBoundingClientRect: vi.fn(() => ({ left: 0, top: 0, width, height })) });
  const item = { touch: 'Dash', x: 0, y: 0, size: 77 };

  it('does nothing without a document: the canvas is never measured', () => {
    const canvas = fakeCanvas(1280, 720);
    syncTouchOverlays([item], canvas, undefined);
    expect(canvas.getBoundingClientRect).not.toHaveBeenCalled();
  });
  it.each([[0, 720], [1280, 0], [0, 0]])('does nothing for an unlaid canvas of %i x %i: measured once, the document untouched', (w, h) => {
    const canvas = fakeCanvas(w, h);
    const doc = { querySelector: vi.fn(), querySelectorAll: vi.fn(), getElementById: vi.fn() };
    syncTouchOverlays([item], canvas, doc as unknown as Document);
    expect(canvas.getBoundingClientRect).toHaveBeenCalledTimes(1);
    expect(doc.querySelector).not.toHaveBeenCalled();
    expect(doc.querySelectorAll).not.toHaveBeenCalled();
    expect(doc.getElementById).not.toHaveBeenCalled();
  });
});

describe('overlayHeight', () => {
  it('is the square without a skirt and grows by extendPx with one', () => {
    expect(overlayHeight(128 * 0.3047)).toBeCloseTo(39, 0);
    expect(overlayHeight(128 * 0.3047, 44)).toBeCloseTo(83, 0);
  });
});
