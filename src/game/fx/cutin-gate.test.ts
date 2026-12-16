import { describe, expect, it } from 'vitest';
import { ROSTER_24_CHARACTERS } from '@core/index';
import { CUTIN_ALPHA, CUTIN_HEROES, CUTIN_MS, ORIGINAL_CUTIN_HEROES, CUTIN_SLIDE, cutinFlagOn, cutinFlipX, CUTIN_NATIVE_FACING, cutinFrame, cutinKey, cutinUrl, heroReleased, shouldCutin } from './cutin-gate';

describe('super cut-in gate', () => {
  it('covers exactly the roster24 heroes (tests/repo/cutin-backdrops pins the files)', () => {
    expect([...CUTIN_HEROES].sort()).toEqual(ROSTER_24_CHARACTERS.map((c) => c.sprite).sort());
  });

  it('needs ?ff=roster24 and a dev or test build', () => {
    expect(cutinFlagOn('?ff=roster24', true)).toBe(true);
    expect(cutinFlagOn('?ff=play,roster24', true)).toBe(true);
    expect(cutinFlagOn('?ff=roster24', false)).toBe(false);
    expect(cutinFlagOn('', true)).toBe(false);
    expect(cutinFlagOn('?ff=play', true)).toBe(false);
  });

  it('shows for a roster24 hero (released: no flag) and the approved originals', () => {
    expect(shouldCutin('umbrel', '?ff=roster24', true)).toBe(true);
    expect(shouldCutin('curomo', '?ff=roster24', true)).toBe(true); // original, approved
    expect(shouldCutin(undefined, '?ff=roster24', true)).toBe(false);
    expect(shouldCutin('zephra', '', false)).toBe(true); // released: no flag needed
    expect(shouldCutin('vortigal', '', false)).toBe(true);
    expect(shouldCutin('durrok', '', false)).toBe(true);
    expect(shouldCutin('glimmaw', '', false)).toBe(true);
    expect(shouldCutin('hyalia', '', false)).toBe(true);
    expect(shouldCutin('brazgor', '', false)).toBe(true);
    expect(shouldCutin('kindrel', '', false)).toBe(true);
    expect(shouldCutin('ouroth', '', false)).toBe(true);
    expect(shouldCutin('nykra', '', false)).toBe(true);
    expect(shouldCutin('abyssor', '', false)).toBe(true);
    expect(shouldCutin('quarrak', '', false)).toBe(true);
    expect(shouldCutin('umbrel', '', false)).toBe(true);
    expect(shouldCutin('fiara', '', false)).toBe(false); // rejected original: never, flag or not
    expect(shouldCutin('fiara', '?ff=roster24', true)).toBe(false);
    expect(shouldCutin('curomo', '?ff=roster24', false)).toBe(true);
  });

  it('shows each approved original with no flag, never cyclonius, fiara or echo', () => {
    expect([...ORIGINAL_CUTIN_HEROES].sort()).toEqual(['curomo', 'ishimi', 'lavax', 'morblass', 'pax', 'rokcore', 'sindarosa', 'treenoc', 'wispera']);
    for (const h of ORIGINAL_CUTIN_HEROES) {
      expect(shouldCutin(h, '', false), h).toBe(true);
      expect(shouldCutin(h, '', true), h).toBe(true);
    }
    for (const h of ['cyclonius', 'fiara', 'echo']) {
      expect(shouldCutin(h, '', false), h).toBe(false);
      expect(shouldCutin(h, '?ff=roster24', true), h).toBe(false);
    }
  });

  it('builds the texture key and url', () => {
    expect(cutinKey('nykra')).toBe('cutin:nykra');
    expect(cutinUrl('/', 'nykra')).toBe('/assets/img/cutin/nykra.png');
    expect(cutinUrl('/tte', 'nykra')).toBe('/tte/assets/img/cutin/nykra.png');
  });

  it('fades in and out, slides only without reduced motion', () => {
    const o = { alpha: 0, dx: 0 };
    expect(cutinFrame(0, false, -1, o).alpha).toBe(0);
    expect(o.dx).toBe(-CUTIN_SLIDE);
    expect(cutinFrame(0, false, 1, o).dx).toBe(CUTIN_SLIDE);
    expect(cutinFrame(0, true, 1, o).dx).toBe(0);
    expect(cutinFrame(CUTIN_MS / 2, false, 1, o)).toEqual({ alpha: CUTIN_ALPHA, dx: 0 });
    expect(cutinFrame(CUTIN_MS, false, 1, o).alpha).toBe(0);
  });
});

describe('cutin mirroring toward the foe', () => {
  it('flips only when the art faces away from the foe (side -1 = caster left, foe right)', () => {
    expect(cutinFlipX(1, -1)).toBe(false);
    expect(cutinFlipX(1, 1)).toBe(true);
    expect(cutinFlipX(-1, -1)).toBe(true);
    expect(cutinFlipX(-1, 1)).toBe(false);
    expect(cutinFlipX(0, -1)).toBe(false);
    expect(cutinFlipX(0, 1)).toBe(false);
  });

  it('nykra runs east: unflipped on the left, flipped on the right', () => {
    expect(CUTIN_NATIVE_FACING['nykra']).toBe(1);
    expect(cutinFlipX(CUTIN_NATIVE_FACING['nykra'] ?? 0, -1)).toBe(false);
    expect(cutinFlipX(CUTIN_NATIVE_FACING['nykra'] ?? 0, 1)).toBe(true);
  });

  it('umbrel composite looks right (claws forward, tentacles trailing): flipped when cast from the right, so it faces the foe', () => {
    expect(CUTIN_NATIVE_FACING['umbrel']).toBe(1);
    expect(cutinFlipX(CUTIN_NATIVE_FACING['umbrel'] ?? 0, -1)).toBe(false);
    expect(cutinFlipX(CUTIN_NATIVE_FACING['umbrel'] ?? 0, 1)).toBe(true);
  });

  it('has a facing for every hero with a composite', () => {
    for (const h of [...CUTIN_HEROES, ...ORIGINAL_CUTIN_HEROES]) expect([-1, 0, 1], h).toContain(CUTIN_NATIVE_FACING[h]);
  });

  it('heroReleased is true for released roster24 heroes and false for a legacy hero', () => {
    for (const h of ['zephra', 'umbrel', 'quarrak']) expect(heroReleased(h), h).toBe(true);
    expect(heroReleased('fiara')).toBe(false);
  });
});
