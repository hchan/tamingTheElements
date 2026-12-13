import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '@core/index';
import { SHOWCASE_HEROES, SIZE_SCALE, pickShowcase, type SlotKind } from './showcase-data';

const GROUND3: SlotKind[] = ['ground', 'ground', 'floater'];

describe('showcase data', () => {
  it('covers every playable hero with the core element', () => {
    const all: readonly { element: string; sprite: string }[] = CHARACTERS;
    for (const s of SHOWCASE_HEROES) {
      const c = all.find((x) => x.sprite === s.sprite);
      expect(c?.sprite, s.sprite).toBe(s.sprite);
      expect(s.element).toBe(c?.element);
    }
    expect(SHOWCASE_HEROES).toHaveLength(25);
  });
  it('includes the 12 released roster24 heroes with an existing large portrait', async () => {
    const fsSpecifier = 'node:fs';
    const { existsSync } = (await import(/* @vite-ignore */ fsSpecifier)) as { existsSync: (path: string) => boolean };
    const r24 = ['kindrel', 'brazgor', 'ouroth', 'nykra', 'glimmaw', 'abyssor', 'quarrak', 'durrok', 'umbrel', 'hyalia', 'zephra', 'vortigal'];
    for (const id of r24) {
      expect(SHOWCASE_HEROES.map((x) => x.sprite), id).toContain(id);
      expect(existsSync(`public/assets/img/map/${id}Large.png`), id).toBe(true);
    }
  });
  it('Wispera is the smallest and dragons are the largest', () => {
    const scale = (sprite: string): number => SIZE_SCALE[SHOWCASE_HEROES.find((x) => x.sprite === sprite)?.size ?? 'large'];
    expect(Math.min(...SHOWCASE_HEROES.map((x) => SIZE_SCALE[x.size]))).toBe(scale('wispera'));
    for (const d of ['sindarosa', 'curomo', 'fiara']) expect(scale(d)).toBe(Math.max(...Object.values(SIZE_SCALE)));
  });
});

describe('pickShowcase', () => {
  it('is deterministic per seed', () => {
    expect(pickShowcase(7, GROUND3)).toEqual(pickShowcase(7, GROUND3));
  });
  it('never repeats a hero or an element, has at most one dragon, and only floaters hold Wispera', () => {
    for (let seed = 0; seed < 1000; seed++) {
      const p = pickShowcase(seed, GROUND3);
      expect(new Set(p.map((x) => x.hero.sprite)).size).toBe(3);
      expect(new Set(p.map((x) => x.hero.element)).size).toBe(3);
      expect(p.filter((x) => x.hero.size === 'dragon').length).toBeLessThanOrEqual(1);
      for (const x of p) if (x.hero.sprite === 'wispera') expect(x.slot).toBe('floater');
      expect(p[2]?.hero.size).not.toBe('dragon');
    }
  });
  it('reaches all 25 heroes over seeds 0 to 999', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 1000; seed++) for (const x of pickShowcase(seed, GROUND3)) seen.add(x.hero.sprite);
    expect(seen.size).toBe(25);
  });
  it('points right-facing heroes toward the buttons', () => {
    let leftSlotRight = 0;
    let rightSlotRight = 0;
    for (let seed = 0; seed < 200; seed++) {
      const [l, r] = pickShowcase(seed, ['ground', 'ground']);
      if (l?.hero.facing === 'right') {
        leftSlotRight++;
        expect(l.flip).toBe(false);
      }
      if (r?.hero.facing === 'right') {
        rightSlotRight++;
        expect(r.flip).toBe(true);
      }
    }
    expect(leftSlotRight).toBeGreaterThan(0);
    expect(rightSlotRight).toBeGreaterThan(0);
  });
});
