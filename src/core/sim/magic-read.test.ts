import { describe, expect, it } from 'vitest';
import { createObservationView } from '../agents/observation';
import { MagicSpell } from '../data/arcade-magic';
import { characterId } from '../data/ids';
import { DEFAULT_SIM_FLAGS } from '../flags';
import { hash } from './hash';
import { elementalSpell, magicWaitTicks, withMagicWait } from './magic-read';
import { createMatch } from './match';
import { ARCADE_T, ARCADE_TEAM_BASE, ArcadeT } from './state';
import { skipIntro } from './systems/arcade/round-testkit';
import { createRenderView } from './view';
import type { SimWorld } from './world';

function duel(withMagic: boolean): SimWorld {
  return skipIntro(createMatch({
    simVersion: 168, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('sindarosa'), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  }));
}
const setPool = (w: SimWorld, team: number, v: number): void => { w.state.arcade[ARCADE_TEAM_BASE + team * ARCADE_T + ArcadeT.magic] = v; };

describe('magic read facades (M7)', () => {
  it('RenderArcade.magic shows both pools with the flag on and 0,0 with it off', () => {
    const on = duel(true);
    setPool(on, 0, 2500); setPool(on, 1, 400);
    expect(createRenderView(on).arcade()?.magic).toEqual([2500, 400]);
    const off = duel(false);
    setPool(off, 0, 2500);
    expect(createRenderView(off).arcade()?.magic).toEqual([0, 0]);
  });

  it('waits are 0 with the flag off and the later of lock and regen with it on', () => {
    const off = duel(false);
    expect(magicWaitTicks(off.state, 0, MagicSpell.Freeze)).toBe(0);
    expect(withMagicWait(off.state, 0, MagicSpell.Freeze, 7)).toBe(7);
    const on = duel(true);
    setPool(on, 0, 1000);
    expect(magicWaitTicks(on.state, 0, MagicSpell.Freeze)).toBe(500);
    expect(withMagicWait(on.state, 0, MagicSpell.Freeze, 7)).toBe(500);
    expect(withMagicWait(on.state, 0, MagicSpell.Freeze, 900)).toBe(900);
    expect(withMagicWait(on.state, 0, MagicSpell.Freeze, -1)).toBe(-1);
  });

  it('observation: unchanged with the flag off, a later cleanseIn and elemIn when the team is short on magic', () => {
    const off = duel(false);
    setPool(off, 0, 0);
    const before = hash(off.state);
    const o = createObservationView(off, 0).arcade;
    expect(o?.cleanseIn).toBe(0);
    expect(hash(off.state)).toBe(before);

    const rich = duel(true);
    setPool(rich, 0, 3000);
    expect(createObservationView(rich, 0).arcade?.cleanseIn).toBe(0);
    const poor = duel(true);
    setPool(poor, 0, 0);
    const p = createObservationView(poor, 0).arcade;
    expect(p?.cleanseIn).toBe(500);
    expect(p?.elemIn).toBe(500); // Ember cost 1000 at regen 2 per tick (was 1000 ticks at cost 2000)
  });

  it('elementalSpell maps each kind to the spell its cast charges (water casts Freeze, void Remove)', () => {
    expect(elementalSpell(1)).toBe(MagicSpell.Ember);
    expect(elementalSpell(2)).toBe(MagicSpell.Freeze);
    expect(elementalSpell(3)).toBe(MagicSpell.Stoneskin);
    expect(elementalSpell(4)).toBe(MagicSpell.Gale);
    expect(elementalSpell(5)).toBe(MagicSpell.Remove);
  });
});
