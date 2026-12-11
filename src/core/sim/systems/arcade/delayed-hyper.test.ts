import { describe, expect, it } from 'vitest';
import { delayedHyperCost, DELAYED_HYPER_WINDOW_TICKS } from '../../../data/arcade-delayed-hyper';
import { METER_MAX } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { hash } from '../../hash';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_TEAM_BASE, ArcadeT, EntityFlag } from '../../state';
import type { SimWorld } from '../../world';
import { delayedHyperContextOf, delayedHyperReady } from './delayed-hyper';
import { skipIntro } from './round-testkit';

/** Team 0: Sindarosa (entity 0, active, in a super started now) and Cyclonius (1, bench); team 0 holds `meter`. */
function chain(meter: number, inSuperNow = true): SimWorld {
  const setup: MatchSetup = {
    simVersion: 18, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: ['sindarosa', 'cyclonius'].map((c) => ({ character: characterId(c), xp: 1 })),
    p2: ['pax', 'curomo'].map((c) => ({ character: characterId(c), xp: 1 })),
  };
  const w = skipIntro(createMatch(setup));
  w.state.arcade[ARCADE_TEAM_BASE + ArcadeT.meter] = Math.min(meter, METER_MAX);
  if (inSuperNow) {
    w.state.arcade[ARCADE_TEAM_BASE + ArcadeT.superState] = 1; // super entity 0, owned by entity 0
    w.state.owner[0] = 0;
  }
  return w;
}
const ready = (w: SimWorld, level: number, start: number, enabled = true): boolean =>
  delayedHyperReady(w, 0, level, start, enabled);

describe('delayedHyperReady', () => {
  it('is refused when the flag is off (default)', () => {
    const w = chain(METER_MAX);
    const h = hash(w.state);
    expect(delayedHyperReady(w, 0, 1, now(w.state))).toBe(false);
    expect(hash(w.state)).toBe(h);
  });
  it('is refused with no super running', () => {
    const w = chain(METER_MAX, false);
    expect(ready(w, 1, now(w.state))).toBe(false);
  });
  it('is refused outside the window', () => {
    const w = chain(METER_MAX);
    const t = now(w.state);
    expect(ready(w, 1, t - DELAYED_HYPER_WINDOW_TICKS)).toBe(true);
    expect(ready(w, 1, t - DELAYED_HYPER_WINDOW_TICKS - 1)).toBe(false);
    expect(ready(w, 1, t + 1)).toBe(false);
  });
  it('is refused short of the level cost', () => {
    for (const level of [1, 2, 3]) {
      const cost = delayedHyperCost(level);
      expect(ready(chain(cost - 1), level, now(chain(cost).state))).toBe(false);
    }
  });
  it('is refused with no living bench', () => {
    const w = chain(METER_MAX);
    w.state.flags[1] = (w.state.flags[1] ?? 0) | EntityFlag.dead;
    expect(ready(w, 1, now(w.state))).toBe(false);
  });
  it('is allowed at levels 1 to 3 with the exact cost', () => {
    for (const level of [1, 2, 3]) {
      const w = chain(delayedHyperCost(level));
      expect(ready(w, level, now(w.state))).toBe(true);
    }
  });
  it('builds the context from world state', () => {
    const w = chain(delayedHyperCost(2));
    const c = delayedHyperContextOf(w, 0, 2, now(w.state) - 7);
    expect(c).toEqual({
      level: 2, meter: delayedHyperCost(2), superActive: true, ticksSinceSuperStart: 7, hasLivingBench: true, duringAssist: false,
    });
  });
});
