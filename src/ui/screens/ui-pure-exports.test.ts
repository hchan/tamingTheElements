import { describe, expect, it } from 'vitest';
import { ABOUT_LINES } from './about';
import { mulberry32 } from './showcase-data';
import { ELEMENT_FACTOR, elementDescription } from './wiki';

describe('mulberry32', () => {
  it('is deterministic per seed and stays in [0, 1)', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 100; i++) {
      const v = a();
      expect(v).toBe(b());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('differs between seeds and treats the seed as uint32', () => {
    expect(mulberry32(1)()).not.toBe(mulberry32(2)());
    expect(mulberry32(-1)()).toBe(mulberry32(0xffffffff)());
  });
});

describe('ELEMENT_FACTOR', () => {
  it('drives the percentage shown in element descriptions', () => {
    expect(ELEMENT_FACTOR).toBe(1.25);
    expect(elementDescription('fire')).toContain(`${String(Math.round((ELEMENT_FACTOR - 1) * 100))}%`);
  });
});

describe('ABOUT_LINES', () => {
  it('is a non-empty list of non-blank sentences', () => {
    expect(ABOUT_LINES).toEqual([
      'Taming the Elements is a top-down elemental arena game.',
      'Pick your heroes and fight: a run of nine fights in World Tour, or one match in Versus or Online.',
    ]);
  });
});
