import { describe, expect, it } from 'vitest';
import { SnagEvent, SimEventKind, TrapReason, type SimEvent } from '@core/index';
import { HealthLedger, ResultTally, emptyTally, healthPct, resultCard, toneOf, type ResultInput } from './round-result';

const ev = (kind: SimEvent['kind'], extra: Record<string, number> = {}, tick = 10): SimEvent => ({ ...extra, tick, sourceId: 0, kind, seq: 0 });
/** Entities 0 and 1 are team 0 (you), 2 and 3 team 1. */
const teamOf = (id: number): number => (id < 0 ? -1 : id < 2 ? 0 : 1);
const loss = (target: number, amount: number): SimEvent => ev(SimEventKind.damage, { target, amount });

describe('ResultTally', () => {
  it('counts damage, hits, longest combo, snags, traps and supers per side, and resets the round at a round start', () => {
    const t = new ResultTally();
    const feed = (...es: SimEvent[]): void => { es.forEach((e) => { t.consume(e, teamOf); }); };
    feed(
      ev(SimEventKind.roundStarted, { round: 1 }),
      ev(SimEventKind.hitConfirmed, { target: 2, attacker: 0, amount: 30, combo: 1 }),
      ev(SimEventKind.hitConfirmed, { target: 2, attacker: 0, amount: 20, combo: 2 }),
      ev(SimEventKind.hitConfirmed, { target: 0, attacker: 2, amount: 15, combo: 1 }),
      loss(2, 30), loss(2, 20), loss(0, 15),
      ev(SimEventKind.snag, { id: 2, reason: SnagEvent.rooted }),
      ev(SimEventKind.snag, { id: 2, reason: SnagEvent.expired }),
      ev(SimEventKind.snag, { id: 0, reason: SnagEvent.rooted }),
      ev(SimEventKind.trapTriggered, { team: 0, reason: TrapReason.overlap }),
      ev(SimEventKind.trapTriggered, { team: 0, reason: TrapReason.timeout }),
      ev(SimEventKind.trapTriggered, { team: 1, reason: TrapReason.overlap }),
      ev(SimEventKind.superStarted, { caster: 1 }),
      ev(SimEventKind.superStarted, { caster: 3 }),
      ev(SimEventKind.ko, { team: 1, perfect: 0 }),
    );
    expect(t.round).toEqual({ dealt: 50, taken: 15, hits: 2, combo: 2, snags: 1, traps: 1, supers: 1 });
    expect(t.how).toBe('ko');
    feed(ev(SimEventKind.roundStarted, { round: 2 }), ev(SimEventKind.hitConfirmed, { target: 3, attacker: 1, amount: 5, combo: 1 }), loss(3, 5));
    expect(t.round).toEqual({ ...emptyTally(), dealt: 5, hits: 1, combo: 1 });
    expect(t.match).toMatchObject({ dealt: 55, taken: 15, hits: 3, combo: 2 });
    expect(t.how).toBe('');
  });

  it('reads how a round ended: knockout, perfect, double knockout, time', () => {
    const t = new ResultTally();
    t.consume(ev(SimEventKind.ko, { team: 1, perfect: 1 }), teamOf);
    expect([t.how, t.perfect]).toEqual(['ko', true]);
    t.consume(ev(SimEventKind.roundStarted), teamOf);
    t.consume(ev(SimEventKind.ko, { team: -1, perfect: 0 }), teamOf);
    expect(t.how).toBe('double');
    t.consume(ev(SimEventKind.roundStarted), teamOf);
    t.consume(ev(SimEventKind.timeOver), teamOf);
    expect([t.how, t.perfect]).toEqual(['time', false]);
  });
});

describe('HealthLedger', () => {
  const amounts = (l: HealthLedger, ...es: SimEvent[]): number[] => l.capped(es).map((e) => e['amount'] ?? 0);
  const heal = (id: number, amount: number): SimEvent => ev(SimEventKind.otPulse, { id, amount, heal: 1 });

  it('counts only what was left, over several blows in one tick and whatever dealt them', () => {
    const l = new HealthLedger();
    l.note(2, 50);
    const hazard: SimEvent = { ...ev(SimEventKind.hazardHit, { amount: 30 }), sourceId: 2 };
    expect(amounts(l, loss(2, 40), hazard, loss(2, 40))).toEqual([40, 10, 0]);
  });

  it('adds a heal between two blows back, and takes the next tick from the health noted', () => {
    const l = new HealthLedger();
    l.note(2, 50);
    expect(amounts(l, loss(2, 45), heal(2, 30), loss(2, 100))).toEqual([45, 30, 35]);
    l.note(2, 60); // a heal that raised no event
    expect(amounts(l, loss(2, 55))).toEqual([55]);
  });

  it('leaves a fighter it never noted at the event\'s word', () => {
    expect(amounts(new HealthLedger(), loss(3, 12))).toEqual([12]);
  });
});

describe('healthPct', () => {
  it('is the mean of each hero\'s hp over their max, whole percent, never negative', () => {
    expect(healthPct([{ hp: 50, maxHp: 100 }, { hp: 0, maxHp: 100 }, { hp: -5, maxHp: 100 }])).toBeCloseTo(50 / 3, 1);
    expect(healthPct([])).toBe(0);
  });

  it('rounds a team once, as the sim does, so a drawn team reads one number', () => {
    const uneven = [{ hp: 505.9, maxHp: 1000 }, { hp: 504.9, maxHp: 1000 }];
    const even = [{ hp: 505, maxHp: 1000 }, { hp: 505, maxHp: 1000 }];
    expect(healthPct(uneven)).toBe(healthPct(even));
  });

  it('measures sudden death against the life each hero started it with', () => {
    // 259 max life starts on 25, 200 on 20: the first hero lost 1 of 25, the second 1 of 20.
    const winner = healthPct([{ hp: 24, maxHp: 259 }], true);
    const loser = healthPct([{ hp: 19, maxHp: 200 }], true);
    expect([winner, loser]).toEqual([9.6, 9.5]);
    expect([healthPct([{ hp: 25, maxHp: 259 }], true), healthPct([{ hp: 20, maxHp: 200 }], true)]).toEqual([10, 10]);
  });

  it('gives teams that tie on time over the same number, as the sim scores them (a share per hero)', () => {
    // Each side has one full hero and one out: the sim calls this a draw, whatever the two heroes' maximums are.
    const bigLeft = [{ hp: 150, maxHp: 150 }, { hp: 0, maxHp: 60 }];
    const smallLeft = [{ hp: 0, maxHp: 150 }, { hp: 60, maxHp: 60 }];
    expect([healthPct(bigLeft), healthPct(smallLeft)]).toEqual([50, 50]);
  });

  it('never shows the side that won on time with less health than the side that lost', () => {
    const winner = [{ hp: 15, maxHp: 150 }, { hp: 54, maxHp: 60 }]; // shares 10% and 90%: 50%
    const loser = [{ hp: 135, maxHp: 150 }, { hp: 0, maxHp: 60 }]; // shares 90% and 0%: 45%
    expect([healthPct(winner), healthPct(loser)]).toEqual([50, 45]);
  });
});

describe('resultCard', () => {
  const base: ResultInput = {
    round: 2, winner: 0, won: [1, 1], how: 'ko', perfect: false, healthPct: 62,
    tally: { dealt: 140.4, taken: 38, hits: 6, combo: 4, snags: 0, traps: 0, supers: 0 },
  };

  it('maps the winner to a tone and title', () => {
    expect([0, 1, -1].map(toneOf)).toEqual(['win', 'lose', 'draw']);
    expect([0, 1, -1].map((winner) => resultCard({ ...base, winner }).title)).toEqual(['ROUND 2 WON', 'ROUND 2 LOST', 'ROUND 2 DRAW']);
    expect([0, 1, -1].map((winner) => resultCard({ ...base, round: 0, winner }).title)).toEqual(['YOU WIN', 'YOU LOSE', 'DRAW']);
  });

  it('shows the round, how it ended with the score, and the stat lines', () => {
    const c = resultCard(base);
    expect(c).toMatchObject({ tone: 'win', kicker: 'ROUNDS 1 - 1', title: 'ROUND 2 WON', headline: 'K.O.' });
    expect(c.lines).toEqual(['HEALTH LEFT 62%', 'DAMAGE 140 DEALT  /  38 TAKEN', 'LONGEST COMBO 4  /  6 HITS']);
    expect(c.detail).toBe('Knockout. Health left 62 percent. Dealt 140 damage, took 38. Longest combo 4.');
  });

  it('adds snags, traps and supers only when there were some', () => {
    const c = resultCard({ ...base, tally: { ...base.tally, snags: 1, traps: 2, supers: 1 }, how: 'time' });
    expect(c.lines[3]).toBe('SNAGS 1  /  TRAPS 2  /  SUPERS 1');
    expect(c.headline).toBe('TIME OVER');
    expect(c.detail).toContain('1 snag. 2 traps sprung. 1 super.');
  });

  it('says perfect, double knockout and the match card', () => {
    expect(resultCard({ ...base, perfect: true }).headline).toBe('PERFECT K.O.');
    const lost = resultCard({ ...base, perfect: true, winner: 1 });
    expect(lost.headline).toBe('K.O.');
    expect(lost.detail).not.toMatch(/perfect/i);
    expect(resultCard({ ...base, how: 'double', winner: -1 }).headline).toBe('DOUBLE K.O.');
    const m = resultCard({ ...base, round: 0, won: [2, 1] });
    expect(m).toMatchObject({ kicker: 'MATCH', title: 'YOU WIN', headline: 'FINAL ROUNDS 2 - 1' });
  });

  it('adds a decimal only where two different scores would read the same', () => {
    const line = (p1: number, p2: number): string | undefined =>
      resultCard({ ...base, healthPct: p1, player2: { healthPct: p2, tally: base.tally } }).lines[0];
    expect(line(10, 9.78)).toBe('HEALTH LEFT  P1 10%  /  P2 9.8%');
    expect(line(99.96, 100)).toBe('HEALTH LEFT  P1 99.96%  /  P2 100%');
    expect(line(50.5, 50.5)).toBe('HEALTH LEFT  P1 51%  /  P2 51%');
    expect(line(62.4, 30)).toBe('HEALTH LEFT  P1 62%  /  P2 30%');
    expect(resultCard({ ...base, healthPct: 16.6 }).lines[0]).toBe('HEALTH LEFT 17%');
  });

  it('names the winning player in a local two-player match and gives the numbers of both', () => {
    const two = { ...base, player2: { healthPct: 0, tally: base.tally } };
    const round = resultCard({ ...two, winner: 1 });
    expect(round).toMatchObject({ title: 'PLAYER 2 WINS', kicker: `ROUND ${String(base.round)}  -  ROUNDS ${String(base.won[0])} - ${String(base.won[1])}` });
    expect(round.lines[0]).toBe(`HEALTH LEFT  P1 ${String(base.healthPct)}%  /  P2 0%`);
    expect(round.detail).toContain(`Health left: Player 1 ${String(base.healthPct)} percent, Player 2 0 percent.`);
    expect(resultCard({ ...two, round: 0, winner: 0 })).toMatchObject({ kicker: 'MATCH', title: 'PLAYER 1 WINS' });
    expect(resultCard({ ...two, winner: -1 }).title).toBe('DRAW');
  });

  it('never uses the words players must not see', () => {
    const all = JSON.stringify([0, 1, -1].map((winner) => [resultCard({ ...base, winner }), resultCard({ ...base, winner, round: 0 })]));
    expect(all).not.toMatch(/classic|arcade|ruleset|capture/i);
  });
});
