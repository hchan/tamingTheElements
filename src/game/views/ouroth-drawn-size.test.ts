import { describe, expect, it } from 'vitest';
import { boxOfSlug } from '../../core';
import { arcadeHeroScale } from './hero-scale';
import { displayScaleOf } from './display-scale';

/** Drawn visual-box width of `name` in world px: sim box x size x the view's hero scale x its display scale (character-view.ts). */
function drawnW(name: string): { sim: number; drawn: number } {
  const [sim, h] = boxOfSlug(name);
  return { sim, drawn: sim * arcadeHeroScale(h) * displayScaleOf(name) };
}

/**
 * Owner report 2026-12-20 "ouroth looks too big" (idea ouroth-drawn-too-big-1220). The wyrm's sim box is already 2.5 Treenoc
 * widths (200 vs 80), and the 2x hero presentation scale doubled it again to 400 px (art stretched 2.1x wider than tall).
 * Rule: a body whose sim box is wider than 2x a normal hero is drawn no wider than 1.1x its sim box; every other hero keeps the
 * roster norm (drawn = 2x its box, the presentation scale).
 */
describe('ouroth drawn size (QA 2026-12-20)', () => {
  it('draws the wyrm no wider than 1.1x its sim box', () => {
    const o = drawnW('ouroth');
    expect(o.sim).toBe(200);
    expect(o.drawn).toBeLessThanOrEqual(o.sim * 1.1);
  });
  it('still draws it wider than a 100% Treenoc (it is the long hero)', () => {
    expect(drawnW('ouroth').drawn).toBeGreaterThan(drawnW('treenoc').drawn);
  });
  it('leaves the roster norm (2x the box) for the other normal-box heroes', () => {
    for (const n of ['treenoc', 'fiara', 'durrok', 'kindrel']) {
      const r = drawnW(n);
      expect(r.drawn / r.sim).toBeCloseTo(arcadeHeroScale(boxOfSlug(n)[1]) * displayScaleOf(n), 5);
    }
    expect(drawnW('treenoc').drawn).toBe(160);
  });
});
