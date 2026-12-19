import { describe, expect, it } from 'vitest';
import { CLEANSE_COOLDOWN_TICKS, ENTRY_BOOST_EXPIRE_TICKS, SUPPORT_CAST_TICKS } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { Cmd } from '../../commands';
import { SimEventKind, type SimEvent } from '../../events';
import { createMatch } from '../../match';
import { ARCADE_E, ArcadeE } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { cleansableCount } from './cleanse';
import { skipIntro } from './round-testkit';
import { supportReadyAt } from './support';

const E = (id: number, f: number): number => id * ARCADE_E + f;
const DOWN_CLEANSE = Cmd.cleanse | Cmd.down;
const cleanses = (evs: readonly SimEvent[]): SimEvent[] => evs.filter((e) => e.kind === SimEventKind.cleanse);

/** Team 0 = ids 0 (active) and 1 (bench partner), team 1 = id 2. */
function trio(): SimWorld {
  const w = skipIntro(createMatch({
    simVersion: 47, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('sindarosa'), xp: 1 }, { character: characterId('cyclonius'), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  }));
  w.state.x[0] = 300; w.state.y[0] = 300; w.state.x[2] = 900; w.state.y[2] = 300;
  return w;
}

describe('cleanse audit (idea -1218ba)', () => {
  it('partner cleanse ends only the partner debuffs, counts them, arms the boost and books both cooldowns', () => {
    const w = trio();
    const s = w.state;
    const g = now(s);
    s.arcade[E(1, ArcadeE.rootUntil)] = g + 60;
    s.arcade[E(1, ArcadeE.trapSlowUntil)] = g + 60;
    s.arcade[E(0, ArcadeE.trapSlowUntil)] = g + 60;
    expect(cleansableCount(w, 1)).toBe(2);
    const evs = cleanses(step(w, [DOWN_CLEANSE, 0]));
    expect(evs).toMatchObject([{ sourceId: 0, element: 1, team: 0, cleared: 2, target: 1, boost: 1 }]);
    expect(s.arcade[E(1, ArcadeE.rootUntil)]).toBe(0);
    expect(s.arcade[E(1, ArcadeE.trapSlowUntil)]).toBe(0);
    expect(s.arcade[E(0, ArcadeE.trapSlowUntil)]).toBe(g + 60);
    expect(s.arcade[E(1, ArcadeE.entryBoostUntil)]).toBe(g + ENTRY_BOOST_EXPIRE_TICKS);
    expect(s.arcade[E(0, ArcadeE.supportCastUntil)]).toBe(g + SUPPORT_CAST_TICKS);
    expect(s.arcade[E(0, ArcadeE.cleanseReadyAt)]).toBe(g + CLEANSE_COOLDOWN_TICKS);
    expect(supportReadyAt(s, 0)).toBe(g + CLEANSE_COOLDOWN_TICKS);
  });

  it('without the down chord the press cleanses the caster itself and leaves the partner alone', () => {
    const w = trio();
    const s = w.state;
    const g = now(s);
    s.arcade[E(1, ArcadeE.trapSlowUntil)] = g + 60;
    s.arcade[E(0, ArcadeE.trapSlowUntil)] = g + 60;
    const evs = cleanses(step(w, [Cmd.cleanse, 0]));
    expect(evs).toMatchObject([{ element: 1, team: 0, cleared: 1 }]);
    expect(evs[0]).not.toHaveProperty('target');
    expect(s.arcade[E(0, ArcadeE.trapSlowUntil)]).toBe(0);
    expect(s.arcade[E(1, ArcadeE.trapSlowUntil)]).toBe(g + 60);
    expect(s.arcade[E(1, ArcadeE.entryBoostUntil)]).toBe(0);
    expect(supportReadyAt(s, 0)).toBe(0);
  });

  it('the partner branch is refused, spending nothing, while the support pool or the own cooldown is not ready', () => {
    const pool = trio();
    const g = now(pool.state);
    pool.state.arcade[E(1, ArcadeE.trapSlowUntil)] = g + 60;
    step(pool, [DOWN_CLEANSE, 0]);
    expect(pool.state.arcade[E(1, ArcadeE.trapSlowUntil)]).toBe(0);
    pool.state.arcade[E(1, ArcadeE.trapSlowUntil)] = g + 60;
    pool.state.arcade[E(0, ArcadeE.cleanseReadyAt)] = 0;
    expect(cleanses(step(pool, [DOWN_CLEANSE, 0]))).toEqual([]);
    expect(pool.state.arcade[E(1, ArcadeE.trapSlowUntil)]).toBe(g + 60);

    const own = trio();
    own.state.arcade[E(1, ArcadeE.trapSlowUntil)] = now(own.state) + 60;
    own.state.arcade[E(0, ArcadeE.cleanseReadyAt)] = now(own.state) + 30;
    expect(cleanses(step(own, [DOWN_CLEANSE, 0]))).toEqual([]);
    expect(own.state.arcade[E(1, ArcadeE.trapSlowUntil)]).toBe(now(own.state) + 59);
    expect(supportReadyAt(own.state, 0)).toBe(0);
  });

  it('the own cooldown is ready exactly at cleanseReadyAt, and a cast mid support cast is refused', () => {
    const w = trio();
    const s = w.state;
    s.arcade[E(0, ArcadeE.cleanseReadyAt)] = now(s) + 3;
    const fired: number[] = [];
    for (let i = 0; i < 6; i++) {
      if (cleanses(step(w, [i % 2 === 0 ? 0 : Cmd.cleanse, 0])).length > 0) fired.push(now(s));
    }
    expect(fired).toHaveLength(1);
    expect(fired[0]).toBeGreaterThanOrEqual(now(s) - 6 + 3);
    const v = trio();
    v.state.arcade[E(0, ArcadeE.supportCastUntil)] = now(v.state) + 5;
    expect(cleanses(step(v, [Cmd.cleanse, 0]))).toEqual([]);
    expect(v.state.arcade[E(0, ArcadeE.cleanseReadyAt)]).toBe(0);
  });
});
