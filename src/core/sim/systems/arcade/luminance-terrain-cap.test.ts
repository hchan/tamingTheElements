import { describe, expect, it } from 'vitest';
import { LUMINANCE_PHASES, LUMINANCE_PHASE_TICKS, type LuminancePhase } from '../../../data/arcade-luminance';
import { Weather } from '../../../data/arcade';
import { ArcadeW, World as W } from '../../state';
import { arcadeHitAmount } from './hit';
import { luminancePhaseIndexAt } from './luminance';
import { AIR, AW, EARTH, FIRE, WATER, duel, terrain } from './terrain-testkit';

/**
 * How much of the day-phase swing survives the fire patch and its x2.5 total cap (`capDamage`). A record of the current
 * rules, not a wish: a change to the chart, the weather, the patch or the cap moves these numbers.
 */
describe('day phase against the fire patch damage cap', () => {
  /** Percent change the day phase makes to a fire hero's (sindarosa) hit on `def`, rounded to 2 places. */
  const swing = (def: string, phase: LuminancePhase, stage: number, inPatch: boolean, weather: number = Weather.none): number => {
    const w = duel('sindarosa', def);
    const s = w.state;
    terrain(w, stage, [inPatch ? [260, 260, 160, 160] : [700, 260, 160, 160]]);
    s.arcade[AW(ArcadeW.weather)] = weather;
    const n = LUMINANCE_PHASES.length;
    const start = luminancePhaseIndexAt(0, s.world[W.matchSeed] ?? 0);
    s.arcade[AW(ArcadeW.gameTick)] = ((LUMINANCE_PHASES.indexOf(phase) - start + n) % n) * LUMINANCE_PHASE_TICKS;
    const hit = (lum: boolean): number => arcadeHitAmount(s, 0, 1, 10, 0, false, 1000, 1000, lum);
    return Math.round((hit(true) / hit(false) - 1) * 10_000) / 100;
  };
  // Defender by its element against fire: pax (neutral), echo (air, fire has the advantage), curomo (water, disadvantage).
  const DEFS = ['pax', 'echo', 'curomo'] as const;
  const row = (phase: LuminancePhase, inPatch: boolean, weather: number): number[] =>
    DEFS.map((d) => swing(d, phase, FIRE, inPatch, weather));

  it('off the patch the whole swing applies, whatever the chart and weather', () => {
    for (const weather of [Weather.none, Weather.sun, Weather.rain]) {
      expect(row('noon', false, weather)).toEqual([10, 10, 10]);
      expect(row('midnight', false, weather)).toEqual([-5, -5, -5]);
    }
  });

  it('other stages have no damage cap in play: the whole swing applies on a patch too', () => {
    for (const stage of [WATER, EARTH, AIR]) expect(swing('echo', 'noon', stage, true)).toBe(10);
  });

  it('on the fire patch the cap eats all of the +10% against air, and most of it against neutral under the sun', () => {
    // Columns: neutral, air, water.
    expect(row('noon', true, Weather.none)).toEqual([10, 0, 10]);
    expect(row('noon', true, Weather.sun)).toEqual([4.17, 0, 10]);
    // Rain can only meet a fire patch in the ticks between the cast and the stage swap.
    expect(row('noon', true, Weather.rain)).toEqual([10, 10, 10]);
  });

  it('on the fire patch the -5% still applies, except against air under the sun', () => {
    expect(row('midnight', true, Weather.none)).toEqual([-5, -5, -5]);
    expect(row('midnight', true, Weather.sun)).toEqual([-5, 0, -5]);
  });
});
