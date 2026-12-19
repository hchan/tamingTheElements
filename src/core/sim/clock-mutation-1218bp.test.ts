import { describe, expect, it } from 'vitest';
import { KO_SLOWMO_TICKS, RoundPhase } from '../data/arcade';
import { flagBit } from '../flags';
import { advanceGameClock, clockHeld, inFight, isArcade, isFrozen, isSlowMoHold, now, roundPhase } from './clock';
import { ARCADE_WORLD_BASE, ArcadeW, World as W, createSimState, type SimState } from './state';

const AW = (f: keyof typeof ArcadeW): number => ARCADE_WORLD_BASE + ArcadeW[f];

function arcadeState(): SimState {
  const s = createSimState(1, true);
  s.world[W.flags] = flagBit('rulesetArcade');
  return s;
}

describe('clock mutation guards', () => {
  it('isArcade reads only the arcade flag bit', () => {
    const s = createSimState(1, true);
    expect(isArcade(s)).toBe(false);
    s.world[W.flags] = ~flagBit('rulesetArcade');
    expect(isArcade(s)).toBe(false);
    s.world[W.flags] = flagBit('rulesetArcade');
    expect(isArcade(s)).toBe(true);
    s.world[W.flags] = -1;
    expect(isArcade(s)).toBe(true);
  });

  it('now picks W.tick in Classic and gameTick in Arcade', () => {
    const c = createSimState(1);
    c.world[W.tick] = 9;
    expect(now(c)).toBe(9);
    const a = arcadeState();
    a.world[W.tick] = 9;
    a.arcade[AW('gameTick')] = 4;
    expect(now(a)).toBe(4);
  });

  it('isFrozen is strict less-than and never in Classic', () => {
    const a = arcadeState();
    a.arcade[AW('freezeUntil')] = 10;
    a.world[W.tick] = 9;
    expect(isFrozen(a)).toBe(true);
    a.world[W.tick] = 10;
    expect(isFrozen(a)).toBe(false);
    a.world[W.tick] = 11;
    expect(isFrozen(a)).toBe(false);
    const c = createSimState(1);
    c.world[W.tick] = 0;
    expect(isFrozen(c)).toBe(false);
  });

  it('isSlowMoHold holds on odd remaining ticks inside the window only', () => {
    const a = arcadeState();
    const until = 1000;
    a.arcade[AW('slowMoUntil')] = until;
    const at = (left: number): boolean => {
      a.world[W.tick] = until - left;
      return isSlowMoHold(a);
    };
    expect(at(0)).toBe(false);
    expect(at(1)).toBe(true);
    expect(at(2)).toBe(false);
    expect(at(3)).toBe(true);
    expect(at(KO_SLOWMO_TICKS)).toBe(false);
    expect(at(KO_SLOWMO_TICKS - 1)).toBe(true);
    expect(at(KO_SLOWMO_TICKS + 1)).toBe(false);
    expect(at(KO_SLOWMO_TICKS + 2)).toBe(false);
    expect(at(-1)).toBe(false);
    expect(at(-3)).toBe(false);
    const c = createSimState(1);
    c.world[W.tick] = 0;
    expect(isSlowMoHold(c)).toBe(false);
  });

  it('clockHeld is the OR of freeze and slow-mo hold', () => {
    const a = arcadeState();
    a.world[W.tick] = 5;
    expect(clockHeld(a)).toBe(false);
    a.arcade[AW('freezeUntil')] = 6;
    expect(clockHeld(a)).toBe(true);
    a.arcade[AW('freezeUntil')] = 0;
    a.arcade[AW('slowMoUntil')] = 6;
    expect(clockHeld(a)).toBe(true);
    a.arcade[AW('slowMoUntil')] = 7;
    expect(clockHeld(a)).toBe(false);
  });

  it('roundPhase and inFight: Classic is fight, Arcade reads the phase', () => {
    const c = createSimState(1);
    expect(roundPhase(c)).toBe(RoundPhase.fight);
    expect(inFight(c)).toBe(true);
    const a = arcadeState();
    for (const p of Object.values(RoundPhase)) {
      a.arcade[AW('phase')] = p;
      expect(roundPhase(a)).toBe(p);
      expect(inFight(a)).toBe(p === RoundPhase.fight);
    }
  });

  it('advanceGameClock adds exactly one in Arcade and nothing in Classic', () => {
    const a = arcadeState();
    a.arcade[AW('gameTick')] = 41;
    advanceGameClock(a);
    expect(a.arcade[AW('gameTick')]).toBe(42);
    expect(a.world[W.tick]).toBe(0);
    const c = createSimState(1);
    const before = Array.from(c.world);
    advanceGameClock(c);
    expect(Array.from(c.world)).toEqual(before);
    expect(c.arcade.length).toBe(0);
  });
});
