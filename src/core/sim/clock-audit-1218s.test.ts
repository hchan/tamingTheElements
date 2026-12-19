import { describe, expect, it } from 'vitest';
import { KO_SLOWMO_TICKS, RoundPhase } from '../data/arcade';
import { advanceGameClock, clockHeld, inFight, isFrozen, isSlowMoHold, now, roundPhase } from './clock';
import { flagBit } from '../flags';
import { ARCADE_WORLD_BASE, ArcadeW, createSimState, World as W } from './state';

const mk = (arcade: boolean) => { const s = createSimState(1, arcade); if (arcade) s.world[W.flags] = flagBit('rulesetArcade'); return s; };

describe('clock audit 1218s', () => {
  it('freeze boundary is exclusive and tick-unit', () => {
    const s = mk(true);
    s.arcade[ARCADE_WORLD_BASE + ArcadeW.freezeUntil] = 10;
    s.world[W.tick] = 9;
    expect(isFrozen(s)).toBe(true);
    s.world[W.tick] = 10;
    expect(isFrozen(s)).toBe(false);
    const c = mk(false);
    c.arcade[0] = 0;
    c.world[W.tick] = 0;
    expect(isFrozen(c)).toBe(false);
  });
  it('slow-mo hold window edges and parity', () => {
    const s = mk(true);
    s.arcade[ARCADE_WORLD_BASE + ArcadeW.slowMoUntil] = 1000;
    const at = (left: number): boolean => { s.world[W.tick] = 1000 - left; return isSlowMoHold(s); };
    expect(at(KO_SLOWMO_TICKS + 1)).toBe(false);
    expect(at(KO_SLOWMO_TICKS)).toBe(false);
    expect(at(KO_SLOWMO_TICKS - 1)).toBe(true);
    expect(at(3)).toBe(true);
    expect(at(2)).toBe(false);
    expect(at(1)).toBe(true);
    expect(at(0)).toBe(false);
    expect(at(-1)).toBe(false);
    s.world[W.tick] = 1000 - 1;
    expect(clockHeld(s)).toBe(true);
  });
  it('classic never holds, now reads tick, phase is fight; arcade reads own', () => {
    const c = mk(false);
    c.world[W.tick] = 7;
    expect(now(c)).toBe(7);
    expect(roundPhase(c)).toBe(RoundPhase.fight);
    expect(inFight(c)).toBe(true);
    expect(isSlowMoHold(c)).toBe(false);
    advanceGameClock(c);
    expect(c.arcade.length).toBe(0);
    const a = mk(true);
    a.world[W.tick] = 50;
    a.arcade[ARCADE_WORLD_BASE + ArcadeW.gameTick] = 3;
    a.arcade[ARCADE_WORLD_BASE + ArcadeW.phase] = RoundPhase.ko;
    expect(now(a)).toBe(3);
    expect(roundPhase(a)).toBe(RoundPhase.ko);
    expect(inFight(a)).toBe(false);
    advanceGameClock(a);
    expect(now(a)).toBe(4);
    expect(a.world[W.tick]).toBe(50);
  });
});
