import { describe, expect, it } from 'vitest';
import {
  HitStopCause, KO_HIT_STOP_TICKS, KO_PHASE_TICKS, KO_SLOWMO_TICKS, ROUNDS_TO_WIN, ROUND_END_TICKS,
  ROUND_INTRO_TICKS, ROUND_TIMER_TICKS, RoundPhase, ARCADE_P1_START_X,
} from '../../../data/arcade';
import { clockHeld, inFight, isFrozen, isSlowMoHold, now, roundPhase } from '../../clock';
import { Cmd } from '../../commands';
import { SimEventKind, type SimEvent } from '../../events';
import { ArcadeW, cooldownIdx } from '../../state';
import { step } from '../../step';
import { canAct, isInvulnerable } from './stun';
import { roundsWon, teamHpPm } from './round';
import { AW, FIRST_FIGHT_TICK, IDLE, duel, koByHp, kindsOf, of, run, tickOf, toFight, until } from './round-helpers';

describe('round table (FUN-DESIGN 2.10)', () => {
  it('has the design numbers', () => {
    expect([ROUND_INTRO_TICKS, KO_PHASE_TICKS, KO_SLOWMO_TICKS, ROUND_END_TICKS]).toEqual([70, 120, 60, 60]);
    expect([ROUND_TIMER_TICKS, ROUNDS_TO_WIN, KO_HIT_STOP_TICKS]).toEqual([4500, 2, 30]);
    expect(RoundPhase).toEqual({ intro: 0, fight: 1, ko: 2, roundEnd: 3, over: 4 });
    expect([SimEventKind.roundStarted, SimEventKind.fight, SimEventKind.ko, SimEventKind.timeOver, SimEventKind.roundEnded]).toEqual([53, 54, 55, 56, 57]);
  });
});

describe('intro', () => {
  it('round 1 starts on tick 0; `fight` comes 90 ticks later and nobody can act or be hit before it', () => {
    const w = duel();
    const s = w.state;
    const first = step(w, IDLE);
    expect(of(first, SimEventKind.roundStarted)).toEqual([expect.objectContaining({ round: 1, tick: 0, sourceId: 0 })]);
    expect(s.arcade[AW(ArcadeW.roundTimer)]).toBe(ROUND_TIMER_TICKS);
    // Holding right and both abilities through the intro: no move, no cast, no swap; both sides are untouchable.
    const intro = run(w, ROUND_INTRO_TICKS - 1, [Cmd.right | Cmd.primary | Cmd.secondary | Cmd.super, Cmd.left | Cmd.primary]);
    expect(intro).toEqual([]);
    expect(s.x[0]).toBe(ARCADE_P1_START_X);
    expect(s.abil[cooldownIdx(0, 0)]).toBe(0);
    expect([canAct(w, 0), isInvulnerable(s, 0), isInvulnerable(s, 1), roundPhase(s)]).toEqual([false, true, true, RoundPhase.intro]);
    const go = step(w, IDLE);
    expect(of(go, SimEventKind.fight)).toEqual([expect.objectContaining({ tick: ROUND_INTRO_TICKS })]);
    expect([inFight(s), canAct(w, 0), isInvulnerable(s, 1)]).toEqual([true, true, false]);
    expect(tickOf(w)).toBe(FIRST_FIGHT_TICK);
    step(w, [Cmd.right, 0]);
    expect(s.x[0]).toBeGreaterThan(ARCADE_P1_START_X);
  });

  it('a press in the last 8 game ticks of the intro is buffered into the first fight tick (FUN-DESIGN 2.12); an older one is not', () => {
    for (const [at, casts] of [[FIRST_FIGHT_TICK - 8, true], [FIRST_FIGHT_TICK - 9, false]] as const) {
      const w = duel();
      run(w, at);
      step(w, [Cmd.primary, 0]);
      run(w, FIRST_FIGHT_TICK - at - 1);
      expect(w.state.abil[cooldownIdx(0, 0)]).toBe(0);
      step(w, IDLE);
      expect((w.state.abil[cooldownIdx(0, 0)] ?? 0) > 0).toBe(casts);
    }
  });

  it('blocks a manual swap until the fight', () => {
    const w = duel(['sindarosa', 'lavax']);
    expect(of(run(w, ROUND_INTRO_TICKS + 1, [Cmd.swap1, 0]), SimEventKind.swapped)).toEqual([]);
    expect(of(step(w, [Cmd.swap1, 0]), SimEventKind.swapped)).toHaveLength(1);
  });
});

describe('KO', () => {
  it('a hit KO: `ko` after the death, the 30-tick KO stop, then 60 ticks of half-speed game time, then the KO phase ends 120 ticks after the stop', () => {
    const w = duel();
    const s = w.state;
    toFight(w);
    s.x[0] = 400; s.x[1] = 480; s.y[1] = s.y[0] ?? 0; s.dir[0] = 0;
    s.hp[1] = 1;
    let ev: readonly SimEvent[] = [];
    for (let i = 0; i < 60 && of(ev, SimEventKind.ko).length === 0; i++) ev = step(w, [Cmd.primary, 0]);
    const t = tickOf(w) - 1;
    const tail = ev.slice(ev.findIndex((e) => e.kind === SimEventKind.hitConfirmed)).map((e) => e.kind);
    expect(tail.filter((k) => k !== SimEventKind.meterLevel && k !== SimEventKind.damage)).toEqual([
      SimEventKind.hitConfirmed, SimEventKind.hitStop, SimEventKind.died, SimEventKind.ko,
    ]);
    // The hit path's KO stop is the one; the round adds none.
    expect(of(ev, SimEventKind.hitStop)).toEqual([expect.objectContaining({ ticks: KO_HIT_STOP_TICKS, cause: HitStopCause.ko })]);
    expect(of(ev, SimEventKind.ko)[0]).toMatchObject({ team: 1, perfect: 1 });
    expect(roundPhase(s)).toBe(RoundPhase.ko);
    const g = now(s);
    // The KO stop: 30 silent ticks, the game clock still.
    for (let i = 0; i < KO_HIT_STOP_TICKS; i++) {
      expect(isFrozen(s)).toBe(true);
      expect(step(w, IDLE)).toEqual([]);
    }
    expect(now(s)).toBe(g);
    // Slow motion: the clock runs on every second tick (the first of the window runs), 30 game ticks in 60.
    const held: boolean[] = [];
    for (let i = 0; i < KO_SLOWMO_TICKS; i++) {
      held.push(isSlowMoHold(s));
      expect(clockHeld(s)).toBe(held[i]);
      step(w, IDLE);
    }
    expect(held.slice(0, 4)).toEqual([false, true, false, true]);
    expect(now(s)).toBe(g + KO_SLOWMO_TICKS / 2);
    expect(isSlowMoHold(s)).toBe(false);
    // The rest of the KO phase runs at full speed; `roundEnded` on its last tick.
    const rest = run(w, KO_PHASE_TICKS - KO_SLOWMO_TICKS);
    expect(now(s)).toBe(g + KO_SLOWMO_TICKS / 2 + KO_PHASE_TICKS - KO_SLOWMO_TICKS);
    expect(of(rest, SimEventKind.roundEnded)).toEqual([
      expect.objectContaining({ winner: 0, won0: 1, won1: 0, tick: t + KO_HIT_STOP_TICKS + KO_PHASE_TICKS }),
    ]);
    expect(roundPhase(s)).toBe(RoundPhase.roundEnd);
  });

  it('a KO outside a hit gets the KO stop from the round; `ko.team` is the KO\'d team; damage taken means no perfect', () => {
    const w = duel();
    const s = w.state;
    toFight(w);
    s.hp[1] = (s.maxHp[1] ?? 0) - 1;
    const ev = koByHp(w, 0);
    expect(kindsOf(ev)).toEqual([SimEventKind.ko]);
    expect(of(ev, SimEventKind.hitStop)).toEqual([expect.objectContaining({ ticks: KO_HIT_STOP_TICKS, cause: HitStopCause.ko })]);
    expect(of(ev, SimEventKind.ko)[0]).toMatchObject({ team: 0, perfect: 0 });
    expect(s.arcade[AW(ArcadeW.freezeUntil)]).toBe(tickOf(w) + KO_HIT_STOP_TICKS);
    expect(of(until(w, SimEventKind.roundEnded), SimEventKind.roundEnded)[0]).toMatchObject({ winner: 1, won0: 0, won1: 1 });
  });

  it('a double KO is a draw round: both score, `ko.team` -1, no perfect', () => {
    const w = duel();
    const s = w.state;
    toFight(w);
    s.hp[0] = 0;
    const ev = koByHp(w, 1);
    expect(of(ev, SimEventKind.ko)[0]).toMatchObject({ team: -1, perfect: 0 });
    expect(of(until(w, SimEventKind.roundEnded), SimEventKind.roundEnded)[0]).toMatchObject({ winner: -1, won0: 1, won1: 1 });
    expect([roundsWon(s, 0), roundsWon(s, 1)]).toEqual([1, 1]);
  });

  it('a round ends only when the whole team is KO\'d: the partner comes in and the fight goes on', () => {
    const w = duel(['sindarosa'], ['pax', 'lavax']);
    toFight(w);
    const ev = koByHp(w, 1);
    expect(of(ev, SimEventKind.swapped)).toHaveLength(1);
    expect(kindsOf(ev)).toEqual([]);
    expect(roundPhase(w.state)).toBe(RoundPhase.fight);
    expect(kindsOf(koByHp(w, 1))).toEqual([SimEventKind.ko]);
  });

  it('nobody is hit outside the fight: a shot in flight at the KO passes through the winner', () => {
    const w = duel(['sindarosa'], ['pax']);
    const s = w.state;
    toFight(w);
    s.x[0] = 400; s.x[1] = 1000; s.y[1] = s.y[0] ?? 0; s.dir[1] = 4;
    run(w, 2, [0, Cmd.primary]); // Pax's shot flies west at Sindarosa
    s.hp[1] = 0;
    const ev = until(w, SimEventKind.roundEnded);
    expect(of(ev, SimEventKind.hitConfirmed)).toEqual([]);
    expect(s.hp[0]).toBe(s.maxHp[0]);
  });
});

describe('time over', () => {
  it('the timer counts fight game ticks (a freeze pauses it); the higher roster HP per mille wins', () => {
    const w = duel();
    const s = w.state;
    toFight(w);
    s.hp[0] = (s.maxHp[0] ?? 0) / 2;
    s.hp[1] = (s.maxHp[1] ?? 0) / 2 - 0.5;
    run(w, 100);
    expect(s.arcade[AW(ArcadeW.roundTimer)]).toBe(ROUND_TIMER_TICKS - 100);
    s.arcade[AW(ArcadeW.freezeUntil)] = tickOf(w) + 7;
    run(w, 7);
    expect(s.arcade[AW(ArcadeW.roundTimer)]).toBe(ROUND_TIMER_TICKS - 100);
    const before = run(w, ROUND_TIMER_TICKS - 101);
    expect(kindsOf(before)).toEqual([]);
    expect(teamHpPm(s, 0)).toEqual({ score: 500, full: 1000 });
    expect(teamHpPm(s, 1).score).toBeLessThan(500);
    const ev = step(w, IDLE);
    expect(kindsOf(ev)).toEqual([SimEventKind.timeOver, SimEventKind.roundEnded]);
    expect(of(ev, SimEventKind.roundEnded)[0]).toMatchObject({ winner: 0, won0: 1, won1: 0 });
    expect(tickOf(w) - 1).toBe(FIRST_FIGHT_TICK + 7 + ROUND_TIMER_TICKS - 1);
    expect([roundPhase(s), s.arcade[AW(ArcadeW.roundTimer)]]).toEqual([RoundPhase.roundEnd, 0]);
  });

  it('equal roster HP per mille is a draw round that scores for both; dead members count 0', () => {
    const w = duel(['sindarosa', 'lavax'], ['pax', 'curomo']);
    const s = w.state;
    toFight(w);
    s.y[2] = 0; // off Lavax's line, so its entrance attack (FUN-DESIGN 2.6) misses
    koByHp(w, 0); // Sindarosa down, Lavax in: team 0 is 0 + 1000
    s.hp[2] = (s.maxHp[2] ?? 0) / 2;
    s.hp[3] = (s.maxHp[3] ?? 0) / 2; // team 1 is 500 + 500
    expect([teamHpPm(s, 0), teamHpPm(s, 1)]).toEqual([{ score: 1000, full: 2000 }, { score: 1000, full: 2000 }]);
    const ev = until(w, SimEventKind.roundEnded);
    expect(of(ev, SimEventKind.timeOver)).toHaveLength(1);
    expect(of(ev, SimEventKind.roundEnded)[0]).toMatchObject({ winner: -1, won0: 1, won1: 1 });
  });
});
