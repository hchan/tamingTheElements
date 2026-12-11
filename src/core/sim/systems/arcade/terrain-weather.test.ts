import { describe, expect, it } from 'vitest';
import { WEATHER_TICKS, Weather } from '../../../data/arcade';
import { CHARACTER_WIDTH } from '../../../data/chapters';
import { TERRAIN_TELEGRAPH_TICKS } from '../../arcade-numbers';
import { now } from '../../clock';
import { Cmd } from '../../commands';
import { EventSink, type SimEvent } from '../../events';
import { ArcadeW } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { chargedWeather } from './round-testkit';
import { stageOf } from './terrain';
import { castTerrain } from './terrain-layout';
import { AW, K, IDLE, FIRE, WATER, EARTH, AIR, of, duel, terrain, patches, px, run } from './terrain-testkit';

describe('weather swap (rule: a cast swaps the stage and patches after a 30 tick telegraph)', () => {
  /** Sindarosa (fire, id 0) casts the sun on game tick 0 of the fight; returns the events of the tick. */
  const cast = (w: SimWorld, team = 0): readonly SimEvent[] => {
    chargedWeather(w);
    return step(w, team === 0 ? [Cmd.weather, 0] : [0, Cmd.weather]);
  };

  it('telegraphs, then lands exactly TERRAIN_TELEGRAPH_TICKS game ticks after the cast with new patches', () => {
    const w = duel('sindarosa', 'curomo', 11);
    terrain(w, EARTH, [[420, 220, 100, 240]]);
    const ev = cast(w);
    expect(of(ev, K.terrainSwap)).toMatchObject([{ stage: FIRE, ticks: TERRAIN_TELEGRAPH_TICKS }]);
    const castAt = now(w.state) - 1;
    expect(stageOf(w.state)).toBe(EARTH);
    let landed = -1;
    for (let i = 0; i < 60 && landed < 0; i++) {
      const e = step(w, IDLE);
      if (of(e, K.terrainChanged).length > 0) landed = now(w.state) - 1;
      if (landed < 0) expect(stageOf(w.state)).toBe(EARTH);
    }
    expect(landed - castAt).toBe(TERRAIN_TELEGRAPH_TICKS);
    expect(stageOf(w.state)).toBe(FIRE);
    expect(patches(w)).not.toEqual([[420, 220, 100, 240]]);
    expect(patches(w).length).toBeGreaterThanOrEqual(1);
  });

  it('keeps the old stage and its effects during the telegraph (a rock is still a rock)', () => {
    const w = duel('sindarosa', 'rokcore');
    terrain(w, EARTH, [[420, 220, 100, 240]]);
    cast(w);
    run(w, TERRAIN_TELEGRAPH_TICKS - 5, [Cmd.right, 0]);
    expect(px(w, 0) + CHARACTER_WIDTH).toBeLessThanOrEqual(420);
  });

  it('swaps both the damage modifier and the terrain: the sun is fire weather and a fire stage', () => {
    const w = duel('sindarosa', 'curomo');
    terrain(w, WATER, [[420, 220, 100, 240]]);
    cast(w);
    expect(w.state.arcade[AW(ArcadeW.weather)]).toBe(Weather.sun);
    run(w, TERRAIN_TELEGRAPH_TICKS + 2);
    expect(stageOf(w.state)).toBe(FIRE);
  });

  it('maps each element\'s weather to its stage: sun fire, rain water, sandstorm earth, gale air', () => {
    const cases: readonly (readonly [string, number])[] = [['sindarosa', FIRE], ['curomo', WATER], ['rokcore', EARTH], ['echo', AIR]];
    for (const [race, stage] of cases) {
      const w = duel(race, 'pax');
      terrain(w, stage === FIRE ? WATER : FIRE, [[420, 220, 100, 240]]);
      cast(w);
      run(w, TERRAIN_TELEGRAPH_TICKS + 2);
      expect(stageOf(w.state), race).toBe(stage);
    }
  });

  it('recasting the same weather keeps the patches and starts no swap', () => {
    const w = duel('sindarosa', 'curomo');
    terrain(w, FIRE, [[420, 220, 100, 240]]);
    const ev = cast(w);
    expect(of(ev, K.terrainSwap)).toHaveLength(0);
    expect(of(run(w, 60), K.terrainChanged)).toHaveLength(0);
    expect(patches(w)).toEqual([[420, 220, 100, 240]]);
    expect(w.state.arcade[AW(ArcadeW.swapAt)]).toBe(0);
  });

  it('a cast back to the standing stage cancels a pending swap; a second cast of the pending one keeps its timer', () => {
    const w = duel('sindarosa', 'curomo');
    terrain(w, FIRE, [[420, 220, 100, 240]]);
    step(w, IDLE);
    const sink = new EventSink(0);
    const g = now(w.state);
    castTerrain(w.state, sink, WATER, g);
    const at = w.state.arcade[AW(ArcadeW.swapAt)];
    expect(at).toBe(g + TERRAIN_TELEGRAPH_TICKS);
    castTerrain(w.state, sink, WATER, g + 10);
    expect(w.state.arcade[AW(ArcadeW.swapAt)]).toBe(at);
    expect(of(sink.events, K.terrainSwap)).toHaveLength(1);
    castTerrain(w.state, sink, FIRE, g + 12);
    expect(w.state.arcade[AW(ArcadeW.swapAt)]).toBe(0);
    run(w, 60);
    expect(stageOf(w.state)).toBe(FIRE);
    expect(patches(w)).toEqual([[420, 220, 100, 240]]);
  });

  it('a second weather during the telegraph retargets the swap to the later one', () => {
    const w = duel('sindarosa', 'curomo');
    terrain(w, EARTH, [[420, 220, 100, 240]]);
    chargedWeather(w);
    step(w, [Cmd.weather, Cmd.weather]);
    run(w, TERRAIN_TELEGRAPH_TICKS + 2);
    // Team 1 (water) cast after team 0 (fire) in the same tick: the later cast wins.
    expect(stageOf(w.state)).toBe(WATER);
  });

  it('eclipse has no terrain: no swap, patches kept', () => {
    const w = duel('eternal-void', 'curomo');
    terrain(w, EARTH, [[420, 220, 100, 240]]);
    const ev = cast(w);
    expect(of(ev, K.weatherChanged)).toMatchObject([{ weather: Weather.eclipse }]);
    expect(of(ev, K.terrainSwap)).toHaveLength(0);
    run(w, 60);
    expect(stageOf(w.state)).toBe(EARTH);
    expect(patches(w)).toEqual([[420, 220, 100, 240]]);
  });

  it('a weather that ends keeps the last stage and patches', () => {
    const w = duel('sindarosa', 'curomo', 11);
    terrain(w, WATER, [[420, 220, 100, 240]]);
    cast(w);
    const ev = run(w, WEATHER_TICKS + 20);
    expect(of(ev, K.weatherEnded)).toHaveLength(1);
    expect(stageOf(w.state)).toBe(FIRE);
    expect(patches(w).length).toBeGreaterThan(0);
    const kept = patches(w);
    run(w, 100);
    expect(patches(w)).toEqual(kept);
  });
});
