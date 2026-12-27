import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  HAZARD_ACTIVE_TICKS, HAZARD_DAMAGE_PM, HAZARD_FIRST_TICKS, HAZARD_JITTER_TICKS, HAZARD_PERIOD_TICKS, hazardWarnTicks, OtKind,
} from '../../src/core/data/arcade';
import { LUMINANCE_FAVOURED_PM, LUMINANCE_NEUTRAL_PM, LUMINANCE_OPPOSED_PM } from '../../src/core/data/arcade-luminance';
import { characterId } from '../../src/core/data/ids';
import { DEFAULT_SIM_FLAGS } from '../../src/core/flags';
import { Cmd } from '../../src/core/sim/commands';
import { EventSink, SimEventKind, type SimEvent } from '../../src/core/sim/events';
import { createMatch } from '../../src/core/sim/match';
import { EntityFlag, ARCADE_WORLD_BASE, ArcadeW, HAZARD_BASE, HazardF } from '../../src/core/sim/state';
import { step } from '../../src/core/sim/step';
import { LIGHT_CYCLE_ENABLED } from '../../src/core/sim/systems/arcade/light-cycle';
import { LUMINANCE_SIM_ON } from '../../src/core/sim/systems/arcade/luminance';
import { applyOt } from '../../src/core/sim/systems/arcade/over-time';
import { chargedWeather, skipIntro } from '../../src/core/sim/systems/arcade/round-testkit';
import { run, terrain } from '../../src/core/sim/systems/arcade/terrain-testkit';
import { hasStatus, StatusId } from '../../src/core/sim/systems/status';
import type { SimWorld } from '../../src/core/sim/world';
import { SIM_VERSION } from '../../src/core/version';
import { ARENA_HAZARD_INTRO, ARENA_HAZARD_SAFETY, ARENA_HAZARDS, ARENA_WEATHER_TURNS } from '../../src/ui/screens/help-guide';

// Help, the Practice lessons and the Guide tell players about the stage hazards and about a cast Weather turning the arena. The words and numbers are
// written out in the ui layer, so they are pinned here to the chip words, the hazard data and what a match does.
const FIRE = 1;
const WATER = 2;
const EARTH = 3;
const AIR = 4;
const HZ = (f: number): number => ARCADE_WORLD_BASE + HAZARD_BASE + f;
const STAGE = ARCADE_WORLD_BASE + ArcadeW.stage;

const seconds = (ticks: number): string => `${String(ticks / 50)} second${ticks === 50 ? '' : 's'}`;
const lineOf = (word: string): string => ARENA_HAZARDS.find((l) => l.startsWith(word)) ?? '';

/** Player 1 (`hero`, Fiara unless said) against Pax in the fight, on a bare stage of `stage`. */
function duel(stage: number, hero = 'fiara'): SimWorld {
  const w = skipIntro(createMatch({
    simVersion: SIM_VERSION, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withOverTime: true, withWeather: true },
    chapter: 1, difficulty: 1, p1: [{ character: characterId(hero), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  }));
  w.state.arcade[STAGE] = stage;
  w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
  return w;
}

/** Stands player 1 in the first fire or earth warning and returns its hit, holding `cmd` and `flag` until the strike. */
function strikeWith(stage: number, cmd: number, flag: number): SimEvent | undefined {
  const w = duel(stage);
  const s = w.state;
  let warn: SimEvent | undefined;
  for (let i = 0; i < 1000 && !warn; i++) warn = step(w, [0, 0]).find((e) => e.kind === SimEventKind.hazardWarn);
  if (!warn) throw new Error('no hazard warning');
  const centre = (at: number, size: number, own: number): number => Math.trunc((s.arcade[HZ(at)] ?? 0) + (s.arcade[HZ(size)] ?? 0) / 2 - own / 2);
  s.x[0] = centre(HazardF.x, HazardF.w, s.w[0] ?? 0);
  s.y[0] = centre(HazardF.y, HazardF.h, s.h[0] ?? 0);
  s.x[1] = s.x[0] > 800 ? 100 : 1500;
  for (let t = 0; t <= (warn['ticks'] ?? 0); t++) {
    s.flags[0] = (s.flags[0] ?? 0) | flag;
    const hit = step(w, [cmd, 0]).find((e) => e.kind === SimEventKind.hazardHit && e['team'] === 0);
    if (hit) return hit;
  }
  return undefined;
}

describe('Help on stage hazards', () => {
  it('names every hazard with the word on its warning chip', () => {
    const src = readFileSync('src/game/fx/hazard-look.ts', 'utf8');
    const m = /export const HAZARD_WORDS[^=]*= \[([^\]]+)\]/.exec(src);
    const words = [...(m?.[1] ?? '').matchAll(/'([^']*)'/g)].map((x) => x[1] ?? '').filter((w) => w !== '');
    expect(words).toHaveLength(4);
    expect(ARENA_HAZARDS.map((l) => l.split(' ')[0])).toEqual(words);
  });

  it('gives the times and damage of the hazard data', () => {
    expect(ARENA_HAZARD_INTRO.join(' ')).toContain(`about ${seconds(HAZARD_FIRST_TICKS)} into a round`);
    expect(ARENA_HAZARD_INTRO.join(' ')).toContain(`every ${String(HAZARD_PERIOD_TICKS / 50)} to ${seconds(Math.round((HAZARD_PERIOD_TICKS + HAZARD_JITTER_TICKS) / 50) * 50)}`);
    const words: readonly [string, number][] = [['LAVA', FIRE], ['RIPTIDE', WATER], ['ROCKFALL', EARTH], ['GUST', AIR]];
    for (const [word, kind] of words) expect(lineOf(word)).toContain(`after ${seconds(hazardWarnTicks(kind))}`);
    expect(lineOf('RIPTIDE')).toContain(`for ${seconds(HAZARD_ACTIVE_TICKS[WATER] ?? 0)}`);
    expect(lineOf('GUST')).toContain(`for ${seconds(HAZARD_ACTIVE_TICKS[AIR] ?? 0)}`);
    expect(lineOf('LAVA')).toContain(`${String((HAZARD_DAMAGE_PM[FIRE] ?? 0) / 10)}% of max health`);
    expect(lineOf('ROCKFALL')).toContain(`${String((HAZARD_DAMAGE_PM[EARTH] ?? 0) / 10)}% of max health`);
  });

  it.each([['lava', FIRE], ['rocks', EARTH]])('says true that guard and translucence do not stop %s', (_, stage) => {
    expect(ARENA_HAZARD_SAFETY.join(' ')).toContain('Guard and going translucent do not stop lava or rocks');
    expect(strikeWith(stage, Cmd.guard, 0)).toBeDefined();
    expect(strikeWith(stage, 0, EntityFlag.translucent)).toBeDefined();
  });
});

describe('Help on a cast Weather turning the arena', () => {
  it.each([['fiara', FIRE], ['curomo', WATER], ['rokcore', EARTH], ['echo', AIR], ['eternal-void', 0]])('%s: the arena turns to the element and stays turned (Eclipse leaves it)', (hero, element) => {
    expect(ARENA_WEATHER_TURNS.join(' ')).toContain('stays turned after the weather ends. Eclipse leaves the arena as it is.');
    const start = element === WATER ? FIRE : WATER;
    const w = chargedWeather(skipIntro(createMatch({
      simVersion: SIM_VERSION, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withWeather: true },
      chapter: 1, difficulty: 1, p1: [{ character: characterId(hero), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
    })));
    w.state.arcade[STAGE] = start;
    step(w, [Cmd.weather, 0]);
    for (let t = 0; t < 700; t++) step(w, [0, 0]);
    expect(w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.weather]).toBe(0);
    expect(w.state.arcade[STAGE]).toBe(element || start);
  });
});

describe('the facts the Practice lessons and the Guide state', () => {
  it('a water patch puts out burning (lesson 9 says so; tutorial-steps.test.ts pins the words)', () => {
    const burningAfter = (patchX: number): boolean => {
      const w = duel(WATER, 'curomo');
      w.state.x[0] = 300;
      w.state.y[0] = 300;
      terrain(w, WATER, [[patchX, 260, 160, 160]]);
      expect(applyOt(w, new EventSink(0), 1, 0, OtKind.burning)).toBe(true);
      run(w, 50);
      return hasStatus(w.state, 0, StatusId.burning);
    };
    expect(burningAfter(260)).toBe(false);
    expect(burningAfter(700)).toBe(true);
  });

  it('the day phase is the one light rule live, and the Guide gives its numbers', () => {
    // Turning the older light/dark flag on too would stack a second bonus: rewrite SKY_LIGHT_LINE (guide-data.ts) first.
    expect([LUMINANCE_SIM_ON, LIGHT_CYCLE_ENABLED]).toEqual([true, false]);
    const up = (LUMINANCE_FAVOURED_PM - LUMINANCE_NEUTRAL_PM) / 10;
    const down = (LUMINANCE_NEUTRAL_PM - LUMINANCE_OPPOSED_PM) / 10;
    // Read as text: tests/** may not import guide-data (no-dom-imports-in-tests).
    expect(readFileSync('src/ui/screens/guide-data.ts', 'utf8')).toContain(`export const SKY_LIGHT_LINE = 'The hour gives one element +${String(up)}% damage, its opposite -${String(down)}%.';`);
  });
});
