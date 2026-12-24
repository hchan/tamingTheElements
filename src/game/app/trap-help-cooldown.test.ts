import { describe, expect, it } from 'vitest';
import {
  ARCADE_WORLD_BASE, ArcadeW, CHARACTERS, Cmd, createMatch, createRenderView, DEFAULT_SIM_FLAGS, RoundPhase, ROUND_TIMER_TICKS, step,
  type CharacterId, type MatchSetup,
} from '@core/index';
import { secs } from '../platform/ability-text';
import { DEFAULT_BINDINGS } from '../platform/input/bindings';
import { commonAbilities } from '@ui/screens/guide-data';
import { LESSONS } from '@ui/screens/help-guide';

/** The wait the sim really puts on `hero` for one Trap, in ticks: press it once in a real match and read when it is ready again. */
function simWait(hero: CharacterId): number {
  const setup: MatchSetup = {
    simVersion: 0, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: hero, xp: 1 }],
    p2: [{ character: CHARACTERS[0]?.id as CharacterId, xp: 1 }],
  };
  const w = createMatch(setup);
  const a = w.state.arcade;
  a[ARCADE_WORLD_BASE + ArcadeW.round] = 1;
  a[ARCADE_WORLD_BASE + ArcadeW.phase] = RoundPhase.fight;
  a[ARCADE_WORLD_BASE + ArcadeW.roundTimer] = ROUND_TIMER_TICKS;
  step(w, [Cmd.trap, 0]);
  const bar = createRenderView(w).actionBar(0);
  if (bar?.trap?.count !== 1) throw new Error(`${hero} set no trap`);
  return bar.trap.readyTick - bar.tick;
}

describe('the Help Trap lesson', () => {
  it('does not say every trap waits for the foe to walk into it (some chase, one follows you)', () => {
    const text = LESSONS.find((l) => l.title === 'Trap and Element')?.text;
    expect(text).not.toMatch(/walk into/i);
    expect(text).toMatch(/^Trap: some wait, some hunt, some shield\./);
  });
});

describe('the Help Trap card wait matches the sim', () => {
  it('shows the shortest and longest wait any hero has', () => {
    const waits = CHARACTERS.map((c) => simWait(c.id));
    const [min, max] = [Math.min(...waits), Math.max(...waits)];
    expect(max).toBeGreaterThan(min);
    const card = commonAbilities(DEFAULT_BINDINGS).find((c) => c.id === 'trap');
    expect(card?.cooldown).toBe(`${secs(min).replace(' s', '')} to ${secs(max)}`);
  });
});
