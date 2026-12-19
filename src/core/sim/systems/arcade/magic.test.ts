import { describe, expect, it } from 'vitest';
import { MAGIC_MAX, MAGIC_REGEN, MAGIC_START, MagicSpell } from '../../../data/arcade-magic';
import { RoundPhase } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { hash } from '../../hash';
import { createMatch } from '../../match';
import { createSnapshotBuf, restore, snapshot } from '../../snapshot';
import { ARCADE_T, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeT, ArcadeW } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { MAGIC_REFUSED, magicOf, magicOn, regenMagic, resetMagic, trySpell } from './magic';
import { skipIntro } from './round-testkit';

const M = (team: number): number => ARCADE_TEAM_BASE + team * ARCADE_T + ArcadeT.magic;
const AW = (f: number): number => ARCADE_WORLD_BASE + f;

function duel(withMagic: boolean, intro = false): SimWorld {
  const w = createMatch({
    simVersion: 15, seed: 3, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('sindarosa'), xp: 1 }],
    p2: [{ character: characterId('curomo'), xp: 1 }],
  });
  const world = intro ? w : skipIntro(w);
  world.state.hp[0] = 100_000;
  world.state.hp[1] = 100_000;
  return world;
}
const mg = (w: SimWorld, t: number): number => w.state.arcade[M(t)] ?? 0;

describe('magic regen and reset (M2b)', () => {
  it('regens only in fight, by MAGIC_REGEN per tick', () => {
    const w = duel(true);
    expect(magicOn(w.state)).toBe(true);
    step(w, [0, 0]);
    expect(mg(w, 0)).toBe(MAGIC_REGEN);
    const i = duel(true, true);
    for (let k = 0; k < 10; k++) step(i, [0, 0]);
    expect(mg(i, 0)).toBe(MAGIC_START);
    w.state.arcade[AW(ArcadeW.phase)] = RoundPhase.roundEnd;
    w.state.arcade[AW(ArcadeW.phaseUntil)] = 1_000_000;
    const before = mg(w, 0);
    step(w, [0, 0]);
    expect(mg(w, 0)).toBe(before);
  });

  it('holds on a freeze and on KO slow-motion hold ticks', () => {
    const w = duel(true);
    w.state.arcade[AW(ArcadeW.freezeUntil)] = (w.state.world[0] ?? 0) + 5;
    for (let k = 0; k < 5; k++) step(w, [0, 0]);
    expect(mg(w, 0)).toBe(0);
    const h = duel(true);
    // one tick left is an odd hold tick
    h.state.arcade[AW(ArcadeW.slowMoUntil)] = (h.state.world[0] ?? 0) + 1;
    regenMagic(h, 0);
    expect(mg(h, 0)).toBe(0);
  });

  it('caps at MAGIC_MAX', () => {
    const w = duel(true);
    w.state.arcade[M(0)] = MAGIC_MAX - 1;
    step(w, [0, 0]);
    step(w, [0, 0]);
    expect(mg(w, 0)).toBe(MAGIC_MAX);
  });

  it('resets both teams to MAGIC_START, and round 1 starts with it', () => {
    const w = duel(true);
    w.state.arcade[M(0)] = 5;
    w.state.arcade[M(1)] = 2500;
    resetMagic(w);
    expect([mg(w, 0), mg(w, 1)]).toEqual([MAGIC_START, MAGIC_START]);
    const i = duel(true, true);
    step(i, [0, 0]);
    expect([mg(i, 0), mg(i, 1)]).toEqual([MAGIC_START, MAGIC_START]);
  });

  it('teams are independent', () => {
    const w = duel(true);
    w.state.arcade[M(1)] = 100;
    expect(trySpell(w, 0, MagicSpell.Cleanse)).toBe(MAGIC_REFUSED);
    w.state.arcade[M(0)] = 1000;
    expect(trySpell(w, 0, MagicSpell.Cleanse)).toBe(100);
    expect([mg(w, 0), mg(w, 1)]).toEqual([0, 100]);
    step(w, [0, 0]);
    expect([mg(w, 0), mg(w, 1)]).toEqual([MAGIC_REGEN, 100 + MAGIC_REGEN]);
    expect(magicOf(w.state, 1)).toBe(102);
  });

  it('a snapshot taken mid-regen restores the same future', () => {
    const w = duel(true);
    for (let k = 0; k < 7; k++) step(w, [0, 0]);
    const buf = createSnapshotBuf(w.state);
    snapshot(w.state, buf);
    const run = (): number[] => Array.from({ length: 6 }, () => (step(w, [0, 0]), hash(w.state)));
    const a = run();
    restore(w.state, buf);
    expect(run()).toEqual(a);
  });

  it('with the flag off magic stays 0 and every helper is inert', () => {
    const w = duel(false, true);
    expect(magicOn(w.state)).toBe(false);
    for (let k = 0; k < 120; k++) step(w, [0, 0]);
    expect([mg(w, 0), mg(w, 1)]).toEqual([0, 0]);
    resetMagic(w);
    expect(mg(w, 0)).toBe(0);
    w.state.arcade[M(0)] = 3000;
    expect(trySpell(w, 0, MagicSpell.Cleanse)).toBe(MAGIC_REFUSED);
    expect(magicOf(w.state, 0)).toBe(0);
  });
});
