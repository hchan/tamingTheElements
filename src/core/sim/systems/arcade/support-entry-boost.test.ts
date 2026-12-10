import { describe, expect, it } from 'vitest';
import { ENTRY_BOOST_EXPIRE_TICKS, ENTRY_BOOST_SHIELD_TICKS, TAG_INVULN_TICKS } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { Cmd } from '../../commands';
import { SimEventKind, type SimEvent } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_E, ArcadeE } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { skipIntro } from './round-testkit';

const E = (id: number, f: number): number => id * ARCADE_E + f;

function arcade(): SimWorld {
  const setup: MatchSetup = {
    simVersion: 18, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: ['sindarosa', 'cyclonius'].map((c) => ({ character: characterId(c), xp: 1 })),
    p2: [{ character: characterId('pax'), xp: 1 }],
  };
  const w = skipIntro(createMatch(setup));
  w.state.x[0] = 300; w.state.y[0] = 300; w.state.x[2] = 900; w.state.y[2] = 300;
  return w;
}
const tagIns = (evs: readonly SimEvent[]): SimEvent[] => evs.filter((e) => e.kind === SimEventKind.tagIn);

describe('support slice C: entry boost', () => {
  it('the partner cleanse arms the bench partner only, expiring ENTRY_BOOST_EXPIRE_TICKS later', () => {
    const w = arcade();
    const g = now(w.state);
    step(w, [Cmd.cleanse | Cmd.down, 0]);
    expect(w.state.arcade[E(1, ArcadeE.entryBoostUntil)]).toBe(g + ENTRY_BOOST_EXPIRE_TICKS);
    expect(w.state.arcade[E(0, ArcadeE.entryBoostUntil)]).toBe(0);
  });

  it('a self cleanse arms nothing', () => {
    const w = arcade();
    step(w, [Cmd.cleanse, 0]);
    expect(w.state.arcade[E(1, ArcadeE.entryBoostUntil)]).toBe(0);
  });

  it('the tag entrance adds the shield and consumes the boost', () => {
    const w = arcade();
    const s = w.state;
    s.arcade[E(1, ArcadeE.entryBoostUntil)] = now(s) + 100;
    const evs = tagIns(step(w, [Cmd.swap1, 0]));
    expect(evs).toMatchObject([{ to: 1, boost: 1 }]);
    const left = (s.arcade[E(1, ArcadeE.invulnUntil)] ?? 0) - now(s);
    expect(left).toBeGreaterThanOrEqual(TAG_INVULN_TICKS + ENTRY_BOOST_SHIELD_TICKS - 2);
    expect(s.arcade[E(1, ArcadeE.entryBoostUntil)]).toBe(0);
  });

  it('without a boost the entrance is unchanged, and an expired boost is cleared unused', () => {
    const w = arcade();
    const s = w.state;
    s.arcade[E(1, ArcadeE.entryBoostUntil)] = now(s) - 1;
    const evs = tagIns(step(w, [Cmd.swap1, 0]));
    expect(evs).toMatchObject([{ to: 1, boost: 0 }]);
    expect((s.arcade[E(1, ArcadeE.invulnUntil)] ?? 0) - now(s)).toBeLessThanOrEqual(TAG_INVULN_TICKS);
    expect(s.arcade[E(1, ArcadeE.entryBoostUntil)]).toBe(0);
  });
});
