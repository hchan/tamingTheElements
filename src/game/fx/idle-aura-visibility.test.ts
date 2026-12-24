import { describe, expect, it } from 'vitest';
import type { IdleElement } from '../platform/idle-look';
import { ELEMENT_IDLE_DEFAULTS } from '../platform/idle-look';
import type { Box } from '../views/hero-scale';
import { LINES, PARTS, idleLines, idleParts, makeCtx } from './idle-aura';

// Pins what the idle-aura e2e pixel check (changed pixels > 2500 and mean change > 40 between aura shown and hidden) rested on:
// the parts and line segments the look writes for a real-size hero (about 160x160 px, drawn at 2x) carry enough area and alpha.
// The floors are measured values with margin, so a look that dims or thins out for any element fails here, without a browser.

const HERO: Box = { x: 400, y: 300, w: 160, h: 160 };
const ELEMENTS: readonly IdleElement[] = ['fire', 'air', 'earth', 'water'];
const AGES = Array.from({ length: 20 }, (_, i) => 60 + i * 7);

function visible(el: IdleElement): { area: number; parts: number; segs: number } {
  let area = 0;
  let parts = 0;
  let segs = 0;
  for (const age of AGES) {
    const c = { ...makeCtx(), tier: 'full' as const, age, salt: 3 };
    const n = idleParts(ELEMENT_IDLE_DEFAULTS[el], HERO, c, PARTS, 0);
    for (let i = 0; i < n; i++) {
      const p = PARTS[i];
      if (p) area += p.size * p.size * p.alpha;
    }
    parts += n;
    segs += idleLines(ELEMENT_IDLE_DEFAULTS[el], HERO, c, LINES, 0);
  }
  return { area: area / AGES.length, parts: parts / AGES.length, segs: segs / AGES.length };
}

// Measured means over the 20 ages (2026-12-23): fire 13 parts / area 215, air 7 / 2671, earth 7.7 / 143 plus 9 segments, water 5.2 / 2761.
const FLOORS: Readonly<Record<string, { parts: number; area: number; segs: number }>> = {
  fire: { parts: 10, area: 150, segs: 0 },
  air: { parts: 5, area: 1800, segs: 0 },
  earth: { parts: 6, area: 100, segs: 6 },
  water: { parts: 4, area: 1800, segs: 0 },
};

describe('idle aura visibility floor (was the idle-aura pixel diff)', () => {
  for (const el of ELEMENTS) {
    it(`${el}: a full-tier hero-size aura keeps its part count, visible area and line segments`, () => {
      const v = visible(el);
      const f = FLOORS[el];
      expect(v.parts).toBeGreaterThanOrEqual(f?.parts ?? Infinity);
      expect(v.area).toBeGreaterThanOrEqual(f?.area ?? Infinity);
      expect(v.segs).toBeGreaterThanOrEqual(f?.segs ?? Infinity);
    });
  }
});
