import { describe, expect, it } from 'vitest';
import { characterId } from '../data/ids';
import { DEFAULT_SIM_FLAGS } from '../flags';
import { createMatch, type MatchSetup } from '../sim/match';
import { ARCADE_E, ArcadeE, EntityFlag, TeamField, cooldownIdx } from '../sim/state';
import { applyArenaCheat, applyTickCheats, benchRows } from './cheats';

const pax = { character: characterId('pax'), xp: 1 };
const lavax = { character: characterId('lavax'), xp: 1 };
const setup = (rulesetArcade = false): MatchSetup => ({
  simVersion: 1,
  seed: 7,
  flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade },
  chapter: 1,
  difficulty: 1,
  p1: [pax, lavax, pax],
  p2: [pax, pax],
});
const has = (flags: number, f: number): boolean => (flags & f) !== 0;

describe('cheats audit', () => {
  it('win zeroes only living enemies and sets no captured flag; dead enemies are skipped', () => {
    const w = createMatch(setup());
    const s = w.state;
    s.flags[4] = (s.flags[4] ?? 0) | EntityFlag.dead;
    s.hp[4] = 9;
    applyArenaCheat(w, 'win');
    expect([s.hp[3], s.hp[4]]).toEqual([0, 9]);
    expect(s.hp[0]).toBe(s.maxHp[0]);
    expect(has(s.flags[3] ?? 0, EntityFlag.captured)).toBe(false);
  });

  it('captureWin flags the living enemies captured and leaves the player team untouched', () => {
    const w = createMatch(setup());
    const s = w.state;
    applyArenaCheat(w, 'captureWin');
    expect(has(s.flags[3] ?? 0, EntityFlag.captured) && has(s.flags[4] ?? 0, EntityFlag.captured)).toBe(true);
    expect([s.hp[3], s.hp[4]]).toEqual([0, 0]);
    expect(has(s.flags[0] ?? 0, EntityFlag.captured)).toBe(false);
    expect(s.hp[0]).toBe(s.maxHp[0]);
  });

  it('god mode refills hp and rest cap of the living player team only, and false options change nothing', () => {
    const w = createMatch(setup());
    const s = w.state;
    s.hp[0] = 1;
    s.hp[1] = 2;
    s.restCap[1] = 3;
    s.hp[3] = 4;
    s.flags[2] = (s.flags[2] ?? 0) | EntityFlag.dead;
    s.hp[2] = 0;
    applyTickCheats(w, { godMode: false, instantSwap: false });
    expect([s.hp[0], s.hp[1], s.restCap[1]]).toEqual([1, 2, 3]);
    applyTickCheats(w, { godMode: true, instantSwap: false });
    expect([s.hp[0], s.hp[1], s.restCap[1]]).toEqual([s.maxHp[0], s.maxHp[1], s.maxHp[1]]);
    expect([s.hp[2], s.hp[3]]).toEqual([0, 4]);
  });

  it('arcade cooldown cheat clears all four ready-at slots and every ability slot of the player team, with the meter flag off', () => {
    const w = createMatch(setup(true));
    const s = w.state;
    const set = (id: number): void => {
      s.abil[cooldownIdx(id, 0)] = 500;
      for (const k of [ArcadeE.dashReadyAt, ArcadeE.weatherReadyAt, ArcadeE.cleanseReadyAt, ArcadeE.runReadyAt]) s.arcade[id * ARCADE_E + k] = 500;
    };
    set(1);
    set(3);
    applyTickCheats(w, { godMode: false, instantSwap: false, arcadeNoCooldowns: true });
    expect(s.abil[cooldownIdx(1, 0)]).toBe(0);
    for (const k of [ArcadeE.dashReadyAt, ArcadeE.weatherReadyAt, ArcadeE.cleanseReadyAt, ArcadeE.runReadyAt]) {
      expect([s.arcade[1 * ARCADE_E + k], s.arcade[3 * ARCADE_E + k]]).toEqual([0, 500]);
    }
    expect(s.abil[cooldownIdx(3, 0)]).toBe(500);
    const rows = benchRows(w, 1);
    expect(rows.map((r) => [r.id, r.name, r.active, r.dead])).toEqual([
      [3, 'Pax', true, false],
      [4, 'Pax', false, false],
    ]);
    s.flags[3] = (s.flags[3] ?? 0) | EntityFlag.dead;
    s.flags[4] = (s.flags[4] ?? 0) | EntityFlag.dead | EntityFlag.captured;
    expect(benchRows(w, 1).map((r) => [r.id, r.active, r.dead])).toEqual([[3, false, true]]);
    s.teams[TeamField.swapCooldownUntil] = 99;
    applyTickCheats(w, { godMode: false, instantSwap: false });
    expect(s.teams[TeamField.swapCooldownUntil]).toBe(99);
    applyTickCheats(w, { godMode: false, instantSwap: true });
    expect(s.teams[TeamField.swapCooldownUntil]).toBe(0);
    applyArenaCheat(w, 'freezeEnemy');
    expect(has(s.flags[0] ?? 0, EntityFlag.frozen)).toBe(false);
  });
});
