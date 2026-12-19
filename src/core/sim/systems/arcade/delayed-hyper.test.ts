import { describe, expect, it } from 'vitest';
import { DELAYED_HYPER_COST, DELAYED_HYPER_WINDOW_TICKS } from '../../../data/arcade-delayed-hyper';
import { METER_MAX } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { hash } from '../../hash';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_T, ARCADE_TEAM_BASE, ArcadeT, EntityFlag } from '../../state';
import type { SimWorld } from '../../world';
import { CHORD_FLAG, Press } from './buffer';
import { chainPressReady, chainTarget, delayedHyperContextOf, delayedHyperReady } from './delayed-hyper';
import { skipIntro } from './round-testkit';

const T0 = ARCADE_TEAM_BASE;

/** Team 0 holds `heroes` (entities 0..n-1, entity 0 casting a super whose link started `age` ticks ago); team 0 holds `meter`. */
function chain(meter: number, heroes = ['sindarosa', 'cyclonius'], inSuperNow = true, age = 0): SimWorld {
  const setup: MatchSetup = {
    simVersion: 18, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: heroes.map((c) => ({ character: characterId(c), xp: 1 })),
    p2: ['pax', 'curomo'].map((c) => ({ character: characterId(c), xp: 1 })),
  };
  const w = skipIntro(createMatch(setup));
  w.state.arcade[T0 + ArcadeT.meter] = Math.min(meter, METER_MAX);
  if (inSuperNow) {
    w.state.arcade[T0 + ArcadeT.superState] = 1; // super entity 0, owned by entity 0
    w.state.owner[0] = 0;
    w.state.spawnTick[0] = now(w.state) - age;
  }
  return w;
}
const press = (w: SimWorld, age: number): void => {
  w.state.arcade[T0 + ArcadeT.pressTick + Press.super] = now(w.state) - age + 1;
  w.state.arcade[T0 + ArcadeT.pressUsed] = 0;
};

describe('delayedHyperReady', () => {
  it('is refused when the flag is off (default) and leaves the state untouched', () => {
    const w = chain(METER_MAX);
    const h = hash(w.state);
    expect(delayedHyperReady(w, 0)).toBe(false);
    expect(delayedHyperReady(w, 0, true)).toBe(true);
    expect(hash(w.state)).toBe(h);
  });
  it('is refused with no super running', () => {
    expect(delayedHyperReady(chain(METER_MAX, undefined, false), 0, true)).toBe(false);
  });
  it('uses the window from the live link start, not a caller tick', () => {
    expect(delayedHyperReady(chain(METER_MAX, undefined, true, DELAYED_HYPER_WINDOW_TICKS), 0, true)).toBe(true);
    expect(delayedHyperReady(chain(METER_MAX, undefined, true, DELAYED_HYPER_WINDOW_TICKS + 1), 0, true)).toBe(false);
    expect(delayedHyperReady(chain(METER_MAX, undefined, true, -1), 0, true)).toBe(false); // still frozen: spawnTick is start + 1
  });
  it('costs one bar flat', () => {
    expect(delayedHyperReady(chain(DELAYED_HYPER_COST - 1), 0, true)).toBe(false);
    expect(delayedHyperReady(chain(DELAYED_HYPER_COST), 0, true)).toBe(true);
  });
  it('is refused with no living bench', () => {
    const w = chain(METER_MAX);
    w.state.flags[1] = (w.state.flags[1] ?? 0) | EntityFlag.dead;
    expect(delayedHyperReady(w, 0, true)).toBe(false);
  });
  it('builds the context from world state', () => {
    const w = chain(DELAYED_HYPER_COST, undefined, true, 7);
    expect(delayedHyperContextOf(w, 0)).toEqual({
      meter: DELAYED_HYPER_COST, superActive: true, ticksSinceLinkStart: 7, hasLivingBench: true, duringAssist: false,
    });
  });
});

describe('chainTarget', () => {
  it('cycles A to B to C and B to C to A in a 3v3, and A to B to A in a 2v2', () => {
    const w3 = chain(METER_MAX, ['sindarosa', 'cyclonius', 'treenoc']);
    expect([0, 1, 2].map((c) => chainTarget(w3, 0, c))).toEqual([1, 2, 0]);
    const w2 = chain(METER_MAX);
    expect([chainTarget(w2, 0, 0), chainTarget(w2, 0, 1)]).toEqual([1, 0]);
  });
  it('skips a KO hero and is -1 for a solo hero', () => {
    const w3 = chain(METER_MAX, ['sindarosa', 'cyclonius', 'treenoc']);
    w3.state.flags[1] = (w3.state.flags[1] ?? 0) | EntityFlag.dead;
    expect(chainTarget(w3, 0, 0)).toBe(2);
    expect(chainTarget(chain(METER_MAX, ['sindarosa']), 0, 0)).toBe(-1);
  });
});

describe('chainPressReady', () => {
  it('needs a fresh pending press no older than the link', () => {
    const w = chain(METER_MAX, undefined, true, 5);
    expect(chainPressReady(w, 0)).toBe(false); // no press
    press(w, 3);
    expect(chainPressReady(w, 0)).toBe(true);
    press(w, 5);
    expect(chainPressReady(w, 0)).toBe(true);
    press(w, 6); // pressed before the link started
    expect(chainPressReady(w, 0)).toBe(false);
  });
  it('ignores a used press, a chord press and no running super', () => {
    const w = chain(METER_MAX, undefined, true, 5);
    press(w, 1);
    w.state.arcade[T0 + ArcadeT.pressUsed] = 1 << Press.super;
    expect(chainPressReady(w, 0)).toBe(false);
    w.state.arcade[T0 + ArcadeT.pressUsed] = CHORD_FLAG;
    expect(chainPressReady(w, 0)).toBe(false);
    const idle = chain(METER_MAX, undefined, false);
    press(idle, 0);
    expect(chainPressReady(idle, 0)).toBe(false);
  });
  it('team stride is not 1 (team 1 is untouched by team 0 state)', () => {
    const w = chain(METER_MAX, undefined, true, 5);
    press(w, 1);
    expect(w.state.arcade[T0 + ARCADE_T + ArcadeT.pressTick + Press.super] ?? 0).toBe(0);
    expect(chainPressReady(w, 1)).toBe(false);
  });
});
