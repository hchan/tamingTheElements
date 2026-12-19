import { describe, expect, it } from 'vitest';
import { KO_SLOWMO_TICKS, RoundPhase } from '../data/arcade';
import { flagBit } from '../flags';
import { advanceGameClock, clockHeld, inFight, isFrozen, isSlowMoHold, now, roundPhase } from './clock';
import { ARCADE_WORLD_BASE, ArcadeW, createSimState, World as W, type SimState } from './state';

const GT = ARCADE_WORLD_BASE + ArcadeW.gameTick;
const FZ = ARCADE_WORLD_BASE + ArcadeW.freezeUntil;
const PH = ARCADE_WORLD_BASE + ArcadeW.phase;
const SM = ARCADE_WORLD_BASE + ArcadeW.slowMoUntil;

function arcade(): SimState {
  const s = createSimState(1, true);
  s.world[W.flags] = flagBit('rulesetArcade');
  return s;
}

describe('clock audit 1218aq', () => {
  it('now and advanceGameClock follow the ruleset', () => {
    const c = createSimState(1);
    c.world[W.tick] = 9;
    expect(now(c)).toBe(9);
    advanceGameClock(c);
    expect(c.arcade.length).toBe(0);
    const a = arcade();
    a.world[W.tick] = 9;
    a.arcade[GT] = 4;
    expect(now(a)).toBe(4);
    advanceGameClock(a);
    expect(a.arcade[GT]).toBe(5);
    expect(a.world[W.tick]).toBe(9);
  });

  it('isFrozen is strict and Arcade only', () => {
    const a = arcade();
    a.arcade[FZ] = 10;
    a.world[W.tick] = 9;
    expect(isFrozen(a)).toBe(true);
    a.world[W.tick] = 10;
    expect(isFrozen(a)).toBe(false);
    const c = createSimState(1);
    expect(isFrozen(c)).toBe(false);
  });

  it('isSlowMoHold covers the window with odd remaining ticks only', () => {
    const a = arcade();
    a.world[W.tick] = 100;
    const check = (left: number): boolean => {
      a.arcade[SM] = 100 + left;
      return isSlowMoHold(a);
    };
    expect(check(KO_SLOWMO_TICKS + 1)).toBe(false);
    expect(check(KO_SLOWMO_TICKS - 1)).toBe(true);
    expect(check(KO_SLOWMO_TICKS)).toBe(false);
    expect(check(1)).toBe(true);
    expect(check(0)).toBe(false);
    expect(check(-1)).toBe(false);
    expect(clockHeld(a)).toBe(false);
    a.arcade[SM] = 101;
    expect(clockHeld(a)).toBe(true);
    const c = createSimState(1);
    expect(isSlowMoHold(c)).toBe(false);
  });

  it('roundPhase and inFight', () => {
    const c = createSimState(1);
    expect(roundPhase(c)).toBe(RoundPhase.fight);
    expect(inFight(c)).toBe(true);
    const a = arcade();
    a.arcade[PH] = RoundPhase.ko;
    expect(roundPhase(a)).toBe(RoundPhase.ko);
    expect(inFight(a)).toBe(false);
    a.arcade[PH] = RoundPhase.fight;
    expect(inFight(a)).toBe(true);
  });
});
