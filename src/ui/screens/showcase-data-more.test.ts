import { describe, expect, it } from 'vitest';
import { SHOWCASE_HEROES, SIZE_SCALE, mulberry32, pickShowcase, type SlotKind } from './showcase-data';

describe('showcase data (more)', () => {
  it('pins SIZE_SCALE', () => {
    expect(SIZE_SCALE).toEqual({ dragon: 1.25, large: 1, medium: 0.85, small: 0.4 });
  });

  it('gives every hero a feet anchor centred on x and inside the image', () => {
    for (const s of SHOWCASE_HEROES) {
      expect(s.feet[0], s.sprite).toBe(0.5);
      expect(s.feet[1], s.sprite).toBeGreaterThan(0.5);
      expect(s.feet[1], s.sprite).toBeLessThanOrEqual(1);
      expect(s.aspect, s.sprite).toBeGreaterThan(0);
    }
  });

  it('pins roster composition by size, motion and facing', () => {
    const count = (f: (h: (typeof SHOWCASE_HEROES)[number]) => boolean): number => SHOWCASE_HEROES.filter(f).length;
    expect(count((x) => x.size === 'dragon')).toBe(3);
    expect(count((x) => x.size === 'small')).toBe(1);
    expect(count((x) => x.size === 'large')).toBe(8);
    expect(count((x) => x.size === 'medium')).toBe(13);
    expect(count((x) => x.motion === 'dragon')).toBe(3);
    expect(count((x) => x.motion === 'float')).toBe(6);
    expect(count((x) => x.facing === 'right')).toBe(14);
  });

  it('pins a few hero rows', () => {
    const by = (s: string): (typeof SHOWCASE_HEROES)[number] | undefined => SHOWCASE_HEROES.find((x) => x.sprite === s);
    expect(by('wispera')).toEqual({ sprite: 'wispera', element: 'air', size: 'small', aspect: 1, feet: [0.5, 0.81], facing: 'front', motion: 'float' });
    expect(by('vortigal')?.aspect).toBe(1.681);
    expect(by('eternalVoid')?.element).toBe('void');
    expect(by('fiara')?.feet[1]).toBe(0.98);
  });
});

describe('mulberry32 (more)', () => {
  it('matches the reference stream', () => {
    const r = mulberry32(1);
    expect(r()).toBeCloseTo(0.6270739405881613, 15);
    expect(r()).toBeCloseTo(0.002735721180215478, 15);
    expect(r()).toBeCloseTo(0.5274470399599522, 15);
    expect(mulberry32(0)()).toBeCloseTo(0.26642920868471265, 15);
  });

  it('wraps seeds to uint32', () => {
    expect(mulberry32(-1)()).toBeCloseTo(0.8964226141106337, 15);
    expect(mulberry32(2 ** 32 + 1)()).toBe(mulberry32(1)());
  });

  it('stays in [0, 1)', () => {
    const r = mulberry32(99);
    for (let i = 0; i < 2000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('pickShowcase (more)', () => {
  const SIX: SlotKind[] = ['ground', 'floater', 'ground', 'floater', 'ground', 'floater'];

  it('pins seeded picks (large slot count, non-strict elements)', () => {
    const p = pickShowcase(5, SIX);
    expect(p.map((x) => [x.hero.sprite, x.slot, x.flip])).toEqual([
      ['glimmaw', 'ground', false],
      ['wispera', 'floater', false],
      ['ouroth', 'ground', true],
      ['cyclonius', 'floater', true],
      ['abyssor', 'ground', false],
      ['durrok', 'floater', false],
    ]);
    expect(p[0]?.phase).toBeCloseTo(0.21976301027461886, 12);
    expect(p[5]?.phase).toBeCloseTo(0.2535780982580036, 12);
  });

  it('keeps picks in slot order with a floater first', () => {
    const p = pickShowcase(3, ['floater', 'ground']);
    expect(p.map((x) => [x.hero.sprite, x.slot, x.flip])).toEqual([
      ['wispera', 'floater', true],
      ['abyssor', 'ground', false],
    ]);
    expect(p[1]?.phase).toBeCloseTo(0.4561921926215291, 12);
  });

  it('with more than four slots never repeats a hero, allows repeated elements, one dragon max', () => {
    let repeatedElement = false;
    for (let seed = 0; seed < 300; seed++) {
      const p = pickShowcase(seed, SIX);
      expect(new Set(p.map((x) => x.hero.sprite)).size).toBe(6);
      expect(p.filter((x) => x.hero.size === 'dragon').length).toBeLessThanOrEqual(1);
      if (new Set(p.map((x) => x.hero.element)).size < 6) repeatedElement = true;
    }
    expect(repeatedElement).toBe(true);
  });

  it('with four slots every element differs; five slots may exceed four elements', () => {
    for (let seed = 0; seed < 300; seed++) {
      const four = pickShowcase(seed, ['ground', 'ground', 'floater', 'floater']);
      expect(new Set(four.map((x) => x.hero.element)).size).toBe(4);
    }
  });

  it('returns phase in [0,1) and slot echoes input', () => {
    for (let seed = 0; seed < 100; seed++) {
      const p = pickShowcase(seed, ['ground', 'floater']);
      expect(p.map((x) => x.slot)).toEqual(['ground', 'floater']);
      for (const x of p) {
        expect(x.phase).toBeGreaterThanOrEqual(0);
        expect(x.phase).toBeLessThan(1);
      }
    }
  });

  it('returns an empty list for no slots', () => {
    expect(pickShowcase(1, [])).toEqual([]);
  });

  it('flips both ways for front-facing heroes across seeds', () => {
    const flips = new Set<boolean>();
    for (let seed = 0; seed < 200; seed++) for (const x of pickShowcase(seed, ['ground', 'ground'])) if (x.hero.facing === 'front') flips.add(x.flip);
    expect(flips.size).toBe(2);
  });

  it('five slots are not element-strict (most seeds repeat an element)', () => {
    let repeated = 0;
    for (let seed = 0; seed < 300; seed++) {
      const p = pickShowcase(seed, ['ground', 'ground', 'floater', 'floater', 'ground']);
      if (new Set(p.map((x) => x.hero.element)).size < 5) repeated++;
    }
    expect(repeated).toBe(295);
  });

  it('pins how often Wispera is drawn into a lone floater slot', () => {
    let wispera = 0;
    for (let seed = 0; seed < 1000; seed++) if (pickShowcase(seed, ['floater', 'floater'])[0]?.hero.sprite === 'wispera') wispera++;
    expect(wispera).toBe(529);
  });
});
