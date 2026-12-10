import { describe, expect, it } from 'vitest';
import { blob, poly, type Ctx2D } from './atlas-paint-kit';

function recorder(): { g: Ctx2D; calls: string[]; stops: number[] } {
  const calls: string[] = [];
  const stops: number[] = [];
  const g = {
    fillStyle: '',
    createRadialGradient: () => ({ addColorStop: (o: number) => { stops.push(o); } }),
    fillRect: () => { calls.push('fillRect'); },
    beginPath: () => { calls.push('beginPath'); },
    moveTo: () => { calls.push('moveTo'); },
    lineTo: () => { calls.push('lineTo'); },
    closePath: () => { calls.push('closePath'); },
    fill: () => { calls.push('fill'); },
  };
  return { g: g as unknown as Ctx2D, calls, stops };
}

describe('atlas-paint-kit', () => {
  it('poly moves once, lines n/2-1 times, then closes and fills', () => {
    const { g, calls } = recorder();
    poly(g, 1, 2, [0, 0, 4, 0, 4, 4, 0, 4]);
    expect(calls).toEqual(['beginPath', 'moveTo', 'lineTo', 'lineTo', 'lineTo', 'closePath', 'fill']);
  });
  it('blob adds three colour stops and fills a rect', () => {
    const { g, calls, stops } = recorder();
    blob(g, 5, 5, 4, 0.5, 1);
    expect(stops).toEqual([0, 0.5, 1]);
    expect(calls).toEqual(['fillRect']);
  });
});
