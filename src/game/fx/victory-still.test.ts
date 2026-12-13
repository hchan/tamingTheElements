import { describe, expect, it } from 'vitest';
import { ELEMENT_COLORS } from './element-colors';
import { CHIP_COUNT, FLASH_HEROES, POP_SCALE, chipVectors, flashElementOf, VICTORY_HEROES, victoryFlashFor, victoryFlashFrames, victoryStillFor, victoryStillUrl } from './victory-still';

describe('victory still gate', () => {
  it('lists exactly the heroes with an approved victory still (files pinned in tests/repo/victory-frames)', () => {
    expect([...VICTORY_HEROES]).toEqual(['glimmaw', 'brazgor', 'kindrel', 'vortigal', 'zephra', 'nykra', 'hyalia', 'ouroth', 'umbrel', 'abyssor', 'durrok', 'quarrak', 'curomo', 'ishimi', 'sindarosa', 'morblass', 'wispera']);
  });
  it('needs a win, the hero, ?ff=roster24 and a dev or test build', () => {
    expect(victoryStillFor('umbrel', true, '?ff=roster24', true, '/')).toBe('/assets/img/victory/umbrel_victory.png');
    expect(victoryStillFor('umbrel', false, '?ff=roster24', true, '/')).toBeNull();
    expect(victoryStillFor('umbrel', true, '', false, '/')).toBe('/assets/img/victory/umbrel_victory.png'); // released
    expect(victoryStillFor('umbrel', false, '', false, '/')).toBeNull();
    expect(victoryStillFor('zephra', true, '?ff=roster24', true, '/')).toBe('/assets/img/victory/zephra_victory.png');
    expect(victoryStillFor('zephra', true, '', false, '/')).toBe('/assets/img/victory/zephra_victory.png'); // released
    expect(victoryStillFor('vortigal', true, '', false, '/')).toBe('/assets/img/victory/vortigal_victory.png');
    expect(victoryStillFor('durrok', true, '', false, '/')).toBe('/assets/img/victory/durrok_victory.png');
    expect(victoryStillFor('glimmaw', true, '', false, '/')).toBe('/assets/img/victory/glimmaw_victory.png');
    expect(victoryStillFor('hyalia', true, '', false, '/')).toBe('/assets/img/victory/hyalia_victory.png');
    expect(victoryStillFor('kindrel', true, '', false, '/')).toBe('/assets/img/victory/kindrel_victory.png');
    expect(victoryStillFor('brazgor', true, '', false, '/')).toBe('/assets/img/victory/brazgor_victory.png');
    expect(victoryStillFor('ouroth', true, '', false, '/')).toBe('/assets/img/victory/ouroth_victory.png');
    expect(victoryStillFor('nykra', true, '', false, '/')).toBe('/assets/img/victory/nykra_victory.png');
    expect(victoryStillFor('abyssor', true, '', false, '/')).toBe('/assets/img/victory/abyssor_victory.png');
    expect(victoryStillFor('fiara', true, '?ff=roster24', true, '/')).toBeNull();
  });
  it('honours a base path', () => {
    expect(victoryStillUrl('/tte', 'kindrel')).toBe('/tte/assets/img/victory/kindrel_victory.png');
  });
});

describe('victory flash fallback (no still)', () => {
  it('is off for quarrak now that it has a still, and for every other hero with one', () => {
    expect(victoryStillFor('quarrak', true, '', false, '/')).toBe('/assets/img/victory/quarrak_victory.png');
    expect(victoryFlashFor('quarrak', true, '?ff=roster24', true, false)).toBe(false);
    expect(victoryFlashFor('quarrak', true, '', false, false)).toBe(false);
    expect(victoryFlashFor('umbrel', true, '?ff=roster24', true, false)).toBe(false);
  });
  it('has no dead entries: no FLASH_HEROES slug also has a still', () => {
    expect(FLASH_HEROES.has('quarrak')).toBe(false);
    for (const h of FLASH_HEROES) expect(VICTORY_HEROES.has(h)).toBe(false);
  });
  it('pops about 6% and settles back', () => {
    const f = victoryFlashFrames();
    expect(POP_SCALE).toBeCloseTo(1.06);
    expect(f.map((k) => k.transform)).toEqual(['scale(1)', 'scale(1.06)', 'scale(1)']);
  });
  it('tints the flash by the hero element: Quarrak is earth, so the earth colour and not the old gold', () => {
    expect(flashElementOf('quarrak')).toBe('earth');
    const earth = `#${ELEMENT_COLORS.earth.toString(16)}`;
    const f = victoryFlashFrames(flashElementOf('quarrak'));
    for (const k of [f[0], f[1]]) {
      expect(String(k?.['filter'])).toContain(earth);
      expect(String(k?.['filter'])).not.toContain('#ffe600');
    }
    expect(String(victoryFlashFrames('water')[0]?.['filter'])).not.toContain(earth);
  });
});

describe('chipVectors', () => {
  const PALETTE = ['#8a6a3a', '#b08a50', '#5e4a2c', '#cdb27a'];
  it('returns CHIP_COUNT chips by default and honours an explicit count', () => {
    expect(chipVectors()).toHaveLength(CHIP_COUNT);
    expect(chipVectors(5)).toHaveLength(5);
    expect(chipVectors(0)).toEqual([]);
  });
  it('fans every chip into the upper half (dy < 0, screen coords)', () => {
    for (const v of chipVectors()) expect(v.dy).toBeLessThan(0);
  });
  it('keeps each chip radius within 60..104 px (rounding slack 1)', () => {
    for (const v of chipVectors()) {
      const r = Math.hypot(v.dx, v.dy);
      expect(r).toBeGreaterThanOrEqual(59);
      expect(r).toBeLessThanOrEqual(105);
    }
  });
  it('uses only palette colours and sizes 5..11, and is deterministic', () => {
    for (const v of chipVectors()) {
      expect(PALETTE).toContain(v.color);
      expect(v.size).toBeGreaterThanOrEqual(5);
      expect(v.size).toBeLessThanOrEqual(11);
    }
    expect(chipVectors()).toEqual(chipVectors());
  });
});
