import { describe, expect, it } from 'vitest';
import { SHOWCASE_HEROES, SIZE_SCALE, mulberry32, pickShowcase, type SlotKind } from './showcase-data';

describe('showcase data audit', () => {
  it('mulberry32 is seeded, in [0,1), and wraps the seed to 32 bits', () => {
    const a = mulberry32(1);
    const b = mulberry32(1);
    const xs = [a(), a(), a()];
    expect(xs).toEqual([b(), b(), b()]);
    expect(new Set(xs).size).toBe(3);
    expect(mulberry32(2)()).not.toBe(xs[0]);
    expect(mulberry32(2 ** 32 + 1)()).toBe(xs[0]);
    expect(xs[0]).toBeCloseTo(0.6270739405881613, 12);
    for (let i = 0; i < 200; i++) { const v = a(); expect(v >= 0 && v < 1).toBe(true); }
  });
  it('table invariants: unique sprites, scales, feet and aspect', () => {
    expect(SIZE_SCALE).toEqual({ dragon: 1.25, large: 1, medium: 0.85, small: 0.4 });
    expect(new Set(SHOWCASE_HEROES.map((x) => x.sprite)).size).toBe(SHOWCASE_HEROES.length);
    expect(SHOWCASE_HEROES.filter((x) => x.size === 'dragon').map((x) => x.sprite)).toEqual(['sindarosa', 'curomo', 'fiara']);
    expect(SHOWCASE_HEROES.find((x) => x.sprite === 'vortigal')).toMatchObject({ aspect: 1.681, feet: [0.5, 0.96], facing: 'right', motion: 'stand' });
    expect(SHOWCASE_HEROES.find((x) => x.sprite === 'pax')?.aspect).toBe(1);
  });
  it('pickShowcase rules hold across many seeds', () => {
    const slots: SlotKind[] = ['ground', 'floater', 'ground', 'floater'];
    for (let seed = 0; seed < 150; seed++) {
      const p = pickShowcase(seed, slots);
      expect(p.map((x) => x.slot)).toEqual(slots);
      expect(new Set(p.map((x) => x.hero.sprite)).size).toBe(4);
      expect(new Set(p.map((x) => x.hero.element)).size).toBe(4);
      expect(p.filter((x) => x.hero.size === 'dragon').length).toBeLessThanOrEqual(1);
      for (const x of p) {
        if (x.slot === 'ground') expect(x.hero.sprite).not.toBe('wispera');
        else expect(x.hero.size).not.toBe('dragon');
        expect(x.phase >= 0 && x.phase < 1).toBe(true);
      }
      const grounds = p.filter((x) => x.slot === 'ground');
      if (grounds[0]?.hero.facing === 'right') expect(grounds[0].flip).toBe(false);
      if (grounds[1]?.hero.facing === 'right') expect(grounds[1].flip).toBe(true);
    }
    expect(pickShowcase(7, slots)).toEqual(pickShowcase(7, slots));
  });
  it('the coin flip is a real coin: front-facing heroes get both flip values', () => {
    const flips = new Set<boolean>();
    for (let seed = 0; seed < 100; seed++) {
      for (const x of pickShowcase(seed, ['ground', 'floater'])) if (x.hero.facing === 'front') flips.add(x.flip);
    }
    expect([...flips].sort()).toEqual([false, true]);
  });
  it('a floater picks Wispera only about half the time when it is legal', () => {
    let wispera = 0;
    for (let seed = 0; seed < 200; seed++) if (pickShowcase(seed, ['floater'])[0]?.hero.sprite === 'wispera') wispera++;
    expect(wispera).toBeGreaterThan(40);
    expect(wispera).toBeLessThan(160);
  });
  it('long slot lists fall back past element uniqueness yet stay unique and dragon-limited', () => {
    const slots: SlotKind[] = Array.from({ length: 12 }, (_, i) => (i % 3 === 2 ? 'floater' : 'ground'));
    let sawRepeatEl = false;
    let sawWispera = false;
    for (let seed = 0; seed < 60; seed++) {
      const p = pickShowcase(seed, slots);
      expect(new Set(p.map((x) => x.hero.sprite)).size).toBe(12);
      expect(p.filter((x) => x.hero.size === 'dragon').length).toBeLessThanOrEqual(1);
      if (new Set(p.map((x) => x.hero.element)).size < 12) sawRepeatEl = true;
      if (p.some((x) => x.hero.sprite === 'wispera')) sawWispera = true;
    }
    expect(sawRepeatEl).toBe(true);
    expect(sawWispera).toBe(true);
    expect(pickShowcase(1, [])).toEqual([]);
  });
});
