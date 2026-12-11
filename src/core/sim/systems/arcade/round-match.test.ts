import { describe, expect, it } from 'vitest';
import {
  METER_BAR, ROUND_END_TICKS, SUDDEN_HP_PM, SUDDEN_TIMER_TICKS,
  ROUND_INTRO_TICKS, ROUND_TIMER_TICKS, RoundPhase, ARCADE_P1_START_X, ARCADE_P2_START_X, ARCADE_START_Y,
} from '../../../data/arcade';
import { inFight, isSlowMoHold, now, roundPhase } from '../../clock';
import { Cmd, type Command } from '../../commands';
import { SimEventKind } from '../../events';
import { hash } from '../../hash';
import { P1_START_X } from '../../match';
import { createSnapshotBuf, restore, snapshot } from '../../snapshot';
import {
  ARCADE_E, ARCADE_TEAM_BASE, ArcadeE, ArcadeT, ArcadeW, EntityFlag,
  MAX_ENTITIES, STATUS_STRIDE, TEAM_STRIDE, TeamField, cooldownIdx, countIdx,
} from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { hasEnded, matchWinner } from '../end';
import { StatusId } from '../status';
import { canAct } from './stun';
import { roundsWon } from './round';
import { skipIntro } from './round-testkit';
import { AW, METER, duel, koByHp, kindsOf, of, run, tickOf, toFight, until } from './round-helpers';

describe('between rounds', () => {
  it('after 60 ticks of round end the next round resets everyone to full HP and the start; meters carry over', () => {
    const w = duel(['sindarosa', 'lavax'], ['pax']);
    const s = w.state;
    toFight(w);
    // Mess everything up: positions, a swap, a live shot, cooldowns, a status, stun, a live combo, meter.
    run(w, 3, [Cmd.primary | Cmd.down, Cmd.secondary | Cmd.up]);
    step(w, [Cmd.swap1, 0]);
    s.hp[2] = (s.maxHp[2] ?? 0) / 3;
    s.speed[1] = 1;
    s.status[(0 * 8) * STATUS_STRIDE] = StatusId.tornado;
    s.status[(0 * 8) * STATUS_STRIDE + 3] = 1_000_000;
    s.arcade[METER(0)] = 1234;
    s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressTick] = now(s);
    s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] = 3;
    s.arcade[ARCADE_TEAM_BASE + ArcadeT.comboHits] = 2;
    s.arcade[2 * ARCADE_E + ArcadeE.stunUntil] = 1_000_000;
    s.arcade[2 * ARCADE_E + ArcadeE.comboStunTotal] = 20;
    s.hp[0] = 0; // the benched Sindarosa too: the whole team is KO'd
    koByHp(w, 0);
    const toEnd = until(w, SimEventKind.roundEnded);
    expect(of(toEnd, SimEventKind.roundEnded)[0]).toMatchObject({ winner: 1, won0: 0, won1: 1 });
    const endTick = tickOf(w) - 1;
    const ev = until(w, SimEventKind.roundStarted);
    expect(tickOf(w) - 1).toBe(endTick + ROUND_END_TICKS);
    // The live combo ends (exactly once) before the next round starts.
    expect(ev.filter((e) => e.kind === SimEventKind.comboEnded || e.kind === SimEventKind.roundStarted).map((e) => e.kind)).toEqual([
      SimEventKind.comboEnded, SimEventKind.roundStarted,
    ]);
    expect(of(ev, SimEventKind.roundStarted)[0]).toMatchObject({ round: 2 });
    expect([roundPhase(s), s.arcade[AW(ArcadeW.roundTimer)], s.arcade[METER(0)]]).toEqual([RoundPhase.intro, ROUND_TIMER_TICKS, 1234]);
    for (const id of [0, 1, 2]) {
      expect(s.hp[id]).toBe(s.maxHp[id]);
      expect(s.restCap[id]).toBe(s.maxHp[id]);
      expect(s.speed[id]).toBe(s.baseSpeed[id]);
      expect([s.x[id], s.px[id], s.y[id], s.w[id], s.h[id]]).toEqual([
        id === 2 ? ARCADE_P2_START_X : ARCADE_P1_START_X, id === 2 ? ARCADE_P2_START_X : ARCADE_P1_START_X, ARCADE_START_Y, 80, 80,
      ]);
      expect(s.dir[id]).toBe(id === 2 ? 4 : 0);
      for (let k = 0; k < 4; k++) expect([s.abil[cooldownIdx(id, k)], s.abil[countIdx(id, k)]]).toEqual([0, 0]);
    }
    // Sindarosa (roster first) is active again, Lavax benched with a fresh rest timer; the KO kept the multiplier.
    expect([s.flags[0], s.flags[1], s.flags[2]]).toEqual([EntityFlag.alive, EntityFlag.alive | EntityFlag.benched, EntityFlag.alive]);
    expect(s.expireTick[1]).toBeGreaterThan(now(s));
    expect(s.dmgMult[0]).toBeGreaterThan(0);
    expect(s.teams[TeamField.activeSlot]).toBe(0);
    expect(s.teams[TeamField.swapCooldownUntil]).toBe(0);
    expect(s.teams[TEAM_STRIDE + TeamField.activeSlot]).toBe(0);
    for (let id = 3; id < MAX_ENTITIES; id++) expect(s.flags[id]).toBe(0);
    expect(s.status.every((v) => v === 0)).toBe(true);
    expect(s.arcade.subarray(0, ARCADE_TEAM_BASE).every((v) => v === 0)).toBe(true);
    expect(s.arcade[ARCADE_TEAM_BASE + ArcadeT.comboHits]).toBe(0);
    // The input buffer forgets the old round's presses.
    expect(Array.from(s.arcade.subarray(ARCADE_TEAM_BASE + ArcadeT.pressTick, ARCADE_TEAM_BASE + ArcadeT.dirRise + 1))).toEqual(new Array<number>(14).fill(0));
    expect(s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed]).toBe(0);
    // Round 2 plays like round 1: a full intro first.
    const intro = toFight(w);
    expect(intro.filter((e) => e.kind === SimEventKind.fight)).toEqual([expect.objectContaining({ tick: endTick + ROUND_END_TICKS + ROUND_INTRO_TICKS })]);
  });

  it('a live super ends with `superEnded` before the next round', () => {
    const w = duel();
    const s = w.state;
    toFight(w);
    s.arcade[METER(0)] = METER_BAR;
    s.y[1] = 600; // out of the band
    step(w, [Cmd.super, 0]);
    expect(s.arcade[ARCADE_TEAM_BASE + ArcadeT.superState]).not.toBe(0);
    // Time over during the super's freeze would be odd; jump the timer instead and let the round end now.
    s.arcade[AW(ArcadeW.roundTimer)] = 1;
    const ev = until(w, SimEventKind.roundStarted);
    expect(of(ev, SimEventKind.superEnded)).toHaveLength(1);
    expect(s.arcade[ARCADE_TEAM_BASE + ArcadeT.superState]).toBe(0);
  });
});

describe('best of 3', () => {
  it('`matchEnded` once a team has 2 round wins, after that round end; won0/won1 ride on it', () => {
    const w = duel();
    const s = w.state;
    const rounds: number[] = [];
    for (const loser of [1, 0, 1]) {
      toFight(w);
      koByHp(w, loser);
      const ev = until(w, SimEventKind.roundEnded);
      rounds.push(of(ev, SimEventKind.roundEnded)[0]?.['winner'] ?? -9);
      if (rounds.length < 3) expect(hasEnded(s)).toBe(false);
    }
    expect(rounds).toEqual([0, 1, 0]);
    expect(matchWinner(s)).toBeNull();
    const endTick = tickOf(w) - 1;
    const ev = until(w, SimEventKind.matchEnded);
    expect(tickOf(w) - 1).toBe(endTick + ROUND_END_TICKS);
    expect(of(ev, SimEventKind.roundStarted)).toEqual([]);
    expect(of(ev, SimEventKind.matchEnded)).toEqual([expect.objectContaining({ winner: 0, won0: 2, won1: 1, captured: 0, survivors: 1 })]);
    expect([roundPhase(s), matchWinner(s), hasEnded(s)]).toEqual([RoundPhase.over, 0, true]);
    // After the end: no more rounds or match ends, and nobody acts.
    expect(kindsOf(run(w, 300, [Cmd.right | Cmd.primary, Cmd.left]))).toEqual([]);
    expect(canAct(w, 0)).toBe(false);
  });

  it('2-0 ends after round 2; two draws are a 2-2 draw match (winner -1)', () => {
    const w = duel();
    for (let r = 0; r < 2; r++) {
      toFight(w);
      koByHp(w, 1);
    }
    expect(of(until(w, SimEventKind.matchEnded), SimEventKind.matchEnded)[0]).toMatchObject({ winner: 0, won0: 2, won1: 0 });
    const d = duel();
    for (let r = 0; r < 2; r++) {
      toFight(d);
      d.state.hp[0] = 0;
      koByHp(d, 1);
    }
    // 2-2 does not end the match: a sudden-death round (3rd) is played; a double KO there leaves the draw standing.
    toFight(d);
    expect(d.state.arcade[AW(ArcadeW.sudden)]).toBe(1);
    d.state.hp[0] = 0;
    koByHp(d, 1);
    expect(of(until(d, SimEventKind.matchEnded), SimEventKind.matchEnded)[0]).toMatchObject({ winner: -1, won0: 3, won1: 3, survivors: 0 });
    expect(roundsWon(d.state, 0)).toBe(3);
  });

  it('a draw that levels the score starts a sudden-death round (10% life, 1500-tick timer); its winner takes the match', () => {
    const w = duel();
    const s = w.state;
    toFight(w);
    koByHp(w, 1); // 1-0
    toFight(w);
    s.hp[0] = (s.maxHp[0] ?? 0) / 2;
    s.hp[1] = (s.maxHp[1] ?? 0) / 2;
    s.arcade[AW(ArcadeW.roundTimer)] = 1;
    expect(of(until(w, SimEventKind.roundEnded), SimEventKind.roundEnded)[0]).toMatchObject({ winner: -1, won0: 2, won1: 1 });
    // 2-1 after a draw: team 0 already won, no sudden death.
    expect(of(until(w, SimEventKind.matchEnded), SimEventKind.matchEnded)[0]).toMatchObject({ winner: 0, won0: 2, won1: 1 });

    const d = duel();
    const t = d.state;
    toFight(d);
    t.arcade[AW(ArcadeW.roundTimer)] = 1;
    until(d, SimEventKind.roundEnded); // draw 1-1
    toFight(d);
    t.arcade[AW(ArcadeW.roundTimer)] = 1;
    until(d, SimEventKind.roundEnded); // draw 2-2
    expect(t.arcade[AW(ArcadeW.sudden)]).toBe(0);
    const ev = until(d, SimEventKind.roundStarted);
    expect(of(ev, SimEventKind.roundStarted)[0]).toMatchObject({ round: 3 });
    expect([t.arcade[AW(ArcadeW.sudden)], t.arcade[AW(ArcadeW.roundTimer)], t.hp[0], t.hp[1]]).toEqual([
      1, SUDDEN_TIMER_TICKS, Math.floor(((t.maxHp[0] ?? 0) * SUDDEN_HP_PM) / 1000), Math.floor(((t.maxHp[1] ?? 0) * SUDDEN_HP_PM) / 1000),
    ]);
    toFight(d);
    koByHp(d, 1);
    expect(of(until(d, SimEventKind.matchEnded), SimEventKind.matchEnded)[0]).toMatchObject({ winner: 0, won0: 3, won1: 2 });
    expect(matchWinner(t)).toBe(0);
  });
});

describe('Classic is untouched', () => {
  it('no round events, no phase gate: acts on tick 0 and a wipe ends the match at once', () => {
    const w = duel(['sindarosa'], ['pax'], false);
    const s = w.state;
    expect(s.arcade.length).toBe(0);
    step(w, [Cmd.right, 0]);
    expect(s.x[0]).toBeGreaterThan(P1_START_X);
    expect([roundPhase(s), inFight(s), roundsWon(s, 0), isSlowMoHold(s)]).toEqual([RoundPhase.fight, true, 0, false]);
    const ev = koByHp(w, 1);
    expect(ev.filter((e) => e.kind >= 40)).toEqual([]);
    expect(of(ev, SimEventKind.matchEnded)).toEqual([{ winner: 0, captured: 0, survivors: 1, tick: 1, sourceId: 0, kind: 30, seq: 1 }]);
    expect(s.dmgMult[1]).toBe(0);
  });
});

describe('round determinism', () => {
  const script = (i: number): readonly [Command, Command] => [
    i % 9 === 0 ? Cmd.primary | Cmd.right : i % 4 === 0 ? Cmd.secondary : Cmd.down, i % 7 === 0 ? Cmd.primary | Cmd.left : Cmd.up,
  ];
  /** Steps the script; KOs a side every 400 ticks so the run crosses KOs, slow motion and resets. */
  const play = (w: SimWorld, from: number, to: number, hashes: number[]): void => {
    for (let i = from; i < to; i++) {
      if (i % 400 === 399 && inFight(w.state)) koByHp(w, (i / 400) & 1);
      else step(w, script(i));
      hashes.push(hash(w.state));
    }
  };

  it('replays to the same hashes across rounds, and a snapshot taken in the KO slow motion restores to the same future', () => {
    const a = duel(['fiara'], ['wispera']);
    const b = duel(['fiara'], ['wispera']);
    const ha: number[] = [];
    const hb: number[] = [];
    play(a, 0, 1600, ha);
    play(b, 0, 1600, hb);
    expect(ha).toEqual(hb);
    expect(roundsWon(a.state, 0) + roundsWon(a.state, 1)).toBeGreaterThanOrEqual(2);

    const c = duel(['fiara'], ['wispera']);
    const hc: number[] = [];
    let i = 0;
    for (; i < 1600 && !isSlowMoHold(c.state); i++) play(c, i, i + 1, hc);
    expect(i).toBeLessThan(1600);
    const buf = createSnapshotBuf(c.state);
    snapshot(c.state, buf);
    const first: number[] = [];
    play(c, i, i + 400, first);
    restore(c.state, buf);
    const again: number[] = [];
    play(c, i, i + 400, again);
    expect(again).toEqual(first);
    expect(first).toEqual(ha.slice(i, i + 400));
  });

  it('skipIntro (test support) only edits the round fields of an Arcade world', () => {
    const w = skipIntro(duel());
    expect([roundPhase(w.state), w.state.arcade[AW(ArcadeW.round)], canAct(w, 0)]).toEqual([RoundPhase.fight, 1, true]);
    expect(skipIntro(duel(['sindarosa'], ['pax'], false)).state.arcade.length).toBe(0);
  });
});
