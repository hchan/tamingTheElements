import { describe, expect, it } from 'vitest';
import { ROUND_INTRO_TICKS, SimEventKind, type SimEvent } from '@core/index';
import { HOLD, RoundAnnouncer, TICK_MS, type RoundSink } from './round-announcer';

// Moved from tests/e2e/round-gap.spec.ts (round 1 KO -> result card -> ROUND 2 -> FIGHT!: the banners appear in that order, one
// view tick = 20 ms). The spec only measured and asserted the order; the sim timing is pinned in core (round.test.ts "a hit KO",
// round-match.test.ts "after 60 ticks of round end the next round resets"), so this test drives the announcer with those events.
let seq = 0;
const ev = (tick: number, kind: number, payload: Record<string, number> = {}): SimEvent => ({ ...payload, tick, sourceId: 0, kind, seq: seq++ }) as SimEvent;

describe('round gap order', () => {
  it('shows K.O., then the PERFECT result card, then ROUND 2, then FIGHT!, each from a later tick', () => {
    const shown: [string, string, number][] = [];
    const sink: RoundSink = { banner: (main, sub, from) => { shown.push([main, sub, from]); }, say: () => {} };
    const a = new RoundAnnouncer(sink);
    const ko = 500;
    const result = ko + 150;
    const round2 = result + 1 + 60;
    const fight = round2 + 90;
    a.consume([ev(1, SimEventKind.roundStarted, { round: 1 }), ev(91, SimEventKind.fight)]);
    a.consume([ev(ko, SimEventKind.ko, { team: 1, perfect: 1 })]);
    a.consume([ev(result, SimEventKind.roundEnded, { winner: 0, won0: 1, won1: 0 })]);
    a.consume([ev(round2, SimEventKind.roundStarted, { round: 2 })]);
    a.consume([ev(fight, SimEventKind.fight)]);
    expect(shown.map(([m, s]) => `${m}|${s}`)).toEqual([
      'ROUND 1|', 'FIGHT!|', 'K.O.|PERFECT', 'PERFECT|YOU WIN ROUND 1', 'ROUND 2|', 'FIGHT!|',
    ]);
    const froms = shown.map(([, , f]) => f);
    expect(froms).toEqual([1, 91, 500, 650, 711, 801]);
    expect(froms.every((f, i) => i === 0 || f > (froms[i - 1] ?? 0))).toBe(true);
  });

  it('pins the presentation spans in ms: result card 60 ticks (1200 ms), KO phase 120 ticks (2400 ms), intro 70 ticks (1400 ms)', () => {
    expect(TICK_MS).toBe(20);
    // ROUND_END_TICKS (60) and KO_PHASE_TICKS (120) are not exported to the game layer: literals, pinned in core (round.test.ts:16 "has the design numbers").
    expect([60 * TICK_MS, 120 * TICK_MS, ROUND_INTRO_TICKS * TICK_MS]).toEqual([1200, 2400, 1400]);
  });

  it('the result card and the K.O. banner hold until the next round replaces them', () => {
    const until: number[] = [];
    const a = new RoundAnnouncer({ banner: (_m, _s, _f, u) => { until.push(u); }, say: () => {} });
    a.consume([ev(10, SimEventKind.ko, { team: 1, perfect: 1 }), ev(160, SimEventKind.roundEnded, { winner: 0, won0: 1, won1: 0 })]);
    expect(until).toEqual([HOLD, HOLD]);
  });
});
