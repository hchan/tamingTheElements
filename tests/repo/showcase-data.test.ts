import { describe, expect, it } from 'vitest';
import { mulberry32, pickShowcase, type SlotKind } from '../../src/ui/screens/showcase-data';

describe('showcase-data', () => {
  it('mulberry32 is deterministic and within [0, 1)', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 50; i++) {
      const v = a();
      expect(v).toBe(b());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('mulberry32 differs between seeds', () => {
    expect(mulberry32(1)()).not.toBe(mulberry32(2)());
  });

  const slots: SlotKind[] = ['ground', 'floater', 'ground', 'floater'];

  it('pickShowcase is repeatable for a seed and returns one pick per slot', () => {
    const p = pickShowcase(7, slots);
    expect(p).toHaveLength(slots.length);
    expect(pickShowcase(7, slots)).toEqual(p);
    p.forEach((x, i) => {
      expect(x.slot).toBe(slots[i]);
    });
  });

  it('pickShowcase never repeats a hero, has at most one dragon, and keeps phase in 0..1', () => {
    for (let seed = 0; seed < 200; seed++) {
      const p = pickShowcase(seed, slots);
      expect(new Set(p.map((x) => x.hero.sprite)).size).toBe(p.length);
      expect(p.filter((x) => x.hero.size === 'dragon').length).toBeLessThanOrEqual(1);
      for (const x of p) {
        expect(x.phase).toBeGreaterThanOrEqual(0);
        expect(x.phase).toBeLessThan(1);
      }
    }
  });

  it('pickShowcase puts Wispera and dragons only where allowed and varies elements', () => {
    for (let seed = 0; seed < 200; seed++) {
      const p = pickShowcase(seed, slots);
      for (const x of p) {
        if (x.hero.sprite === 'wispera') expect(x.slot).toBe('floater');
        if (x.slot === 'floater') expect(x.hero.size).not.toBe('dragon');
      }
      expect(new Set(p.map((x) => x.hero.element)).size).toBe(p.length);
    }
  });
});
