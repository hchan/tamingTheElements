import { describe, expect, it } from 'vitest';
import { Weather } from '../../data/arcade';
import { getCharacter } from '../../data/characters';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { SimEventKind, type SimEvent } from '../../sim/events';
import { createMatch } from '../../sim/match';
import { chargedWeather, skipIntro } from '../../sim/systems/arcade/round-testkit';
import { step } from '../../sim/step';
import { createObservationView } from '../agent';
import { AI_NORMAL } from './arcade-ai';
import { ScriptedAI, scriptedProfileFor } from './index';

/**
 * Moved from tests/e2e/arcade-weather.spec.ts ("Arcade Versus: the AI calls Gale"): air is at a disadvantage against fire,
 * so a charged Cyclonius AI calls its Gale within a few free ticks; a fire AI (favoured) does not call at all.
 */
function weatherCalls(me: string, foe: string, ticks: number): SimEvent[] {
  const world = skipIntro(createMatch({
    simVersion: 1, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(foe), xp: 1 }], p2: [{ character: characterId(me), xp: 1 }],
  }));
  chargedWeather(world);
  const ai = new ScriptedAI(scriptedProfileFor(getCharacter(characterId(me)), getCharacter(characterId(foe))), { id: 'ai', level: AI_NORMAL });
  const out: SimEvent[] = [];
  for (let i = 0; i < ticks; i++) out.push(...step(world, [0, ai.observe(createObservationView(world, 1))]));
  return out.filter((e) => e.kind === SimEventKind.weatherChanged);
}

describe('the Arcade AI calls its weather (WP-arcade-ai-personalities)', () => {
  it('an air hero facing fire calls Gale for team 1 on its first free ticks, spending the charge', () => {
    const calls = weatherCalls('cyclonius', 'sindarosa', 10);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ weather: Weather.gale, team: 1 });
    expect(calls[0]?.tick).toBeLessThanOrEqual(10);
  });

  it('a fire hero facing air (favoured) keeps its charge and calls nothing', () => {
    expect(weatherCalls('sindarosa', 'cyclonius', 60)).toEqual([]);
  });
});
