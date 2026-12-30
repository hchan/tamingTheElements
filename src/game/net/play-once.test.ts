import { describe, expect, it } from 'vitest';
import { ROLLBACK_WINDOW, SimEventKind, type SimEvent } from '@core/index';
import { PlayOnce } from './play-once';

/** `hitStop.cause` values (src/core/data/arcade.ts HitStopCause). */
const CAUSE = { hit: 0, parry: 1, super: 2, ko: 3 } as const;

const ev = (tick: number, seq: number, extra = 0): SimEvent => ({ tick, sourceId: 1, kind: 22, seq, amount: extra });

describe('PlayOnce', () => {
  it('passes new events through unchanged', () => {
    const p = new PlayOnce();
    const a = [ev(1, 0), ev(1, 1)];
    expect(p.fresh(a)).toBe(a);
  });
  it('drops a correction with the same id but keeps genuinely new events', () => {
    const p = new PlayOnce();
    p.fresh([ev(5, 0, 10)]);
    const out = p.fresh([ev(5, 0, 12), ev(5, 1)]);
    expect(out.map((e) => e.seq)).toEqual([1]);
  });
  it('forgets old ticks', () => {
    const p = new PlayOnce(4);
    p.fresh([ev(1, 0)]);
    p.fresh([ev(30, 0)]);
    expect(p.fresh([ev(1, 0)]).length).toBe(1);
  });
  it('default keep still drops a correction that arrives a full rollback window late', () => {
    const p = new PlayOnce();
    p.fresh([ev(10, 0, 1)]);
    p.fresh([ev(10 + ROLLBACK_WINDOW, 0)]);
    expect(p.fresh([ev(10, 0, 2)]).length).toBe(0);
  });
  it('keeps the id at exactly newest - keep and forgets newest - keep - 1', () => {
    const p = new PlayOnce(4);
    p.fresh([ev(6, 0), ev(5, 0)]);
    p.fresh([ev(10, 0)]);
    expect(p.fresh([ev(6, 0)]).length).toBe(0);
    expect(p.fresh([ev(5, 0)]).length).toBe(1);
  });
  it('does not replay an event a rollback only renumbered (the old id is retracted, a new one surfaces)', () => {
    const p = new PlayOnce();
    p.fresh([ev(5, 1)]);
    expect(p.fresh([ev(5, 2)], [ev(5, 1)])).toEqual([]);
  });
  it('shows the extra one when a rollback leaves more events of that source and kind than were shown', () => {
    const p = new PlayOnce();
    p.fresh([ev(5, 1)]);
    expect(p.fresh([ev(5, 2), ev(5, 3)], [ev(5, 1)]).map((e) => e.seq)).toEqual([3]);
  });
  it('does not replay an event that is withdrawn and comes back', () => {
    const p = new PlayOnce();
    p.fresh([ev(5, 1)]);
    p.fresh([], [ev(5, 1)]);
    expect(p.fresh([ev(5, 1)])).toEqual([]);
  });
});

describe('PlayOnce: an event that leaves something on screen, taken back by a rollback', () => {
  const of = (kind: number, seq: number, extra: Record<string, number> = {}): SimEvent => ({ tick: 10, sourceId: 1, kind, seq, ...extra }) as SimEvent;
  const lasting = [
    of(SimEventKind.ko, 1),
    of(SimEventKind.died, 2),
    of(SimEventKind.superStarted, 3),
    of(SimEventKind.hitStop, 4, { cause: CAUSE.super }),
    of(SimEventKind.hitStop, 5, { cause: CAUSE.ko }),
  ];
  const harness = () => {
    const gone: number[] = [];
    return { gone, p: new PlayOnce(16, (list) => gone.push(...list.map((e) => e.seq))) };
  };

  it('reports it once, and shows it again if it comes back', () => {
    const { gone, p } = harness();
    p.fresh(lasting);
    p.fresh([], lasting);
    expect(gone).toEqual([1, 2, 3, 4, 5]);
    p.fresh([], lasting);
    expect(gone).toHaveLength(5);
    expect(p.fresh(lasting)).toEqual(lasting);
  });

  it('says nothing about a short effect, which still plays only once', () => {
    const { gone, p } = harness();
    const short = [of(SimEventKind.hitConfirmed, 1), of(SimEventKind.hitStop, 2, { cause: CAUSE.hit }), of(SimEventKind.hitStop, 3, { cause: CAUSE.parry })];
    p.fresh(short);
    p.fresh([], short);
    expect(gone).toEqual([]);
    expect(p.fresh(short)).toEqual([]);
  });

  it('says nothing when a rollback only renumbers it', () => {
    const { gone, p } = harness();
    p.fresh([of(SimEventKind.ko, 1)]);
    expect(p.fresh([of(SimEventKind.ko, 4)], [of(SimEventKind.ko, 1)])).toEqual([]);
    expect(gone).toEqual([]);
  });

  it('says nothing about an event that was never shown', () => {
    const { gone, p } = harness();
    p.fresh([], [of(SimEventKind.ko, 1)]);
    expect(gone).toEqual([]);
  });
});

describe('PlayOnce: a one-off that a rollback moves to another tick', () => {
  const hit = (tick: number, extra: Record<string, number> = {}, kind: number = SimEventKind.hitConfirmed): SimEvent =>
    ({ tick, sourceId: 1, kind, seq: 1, attacker: 1, target: 2, amount: 10, ...extra }) as SimEvent;
  const harness = () => {
    const gone: SimEvent[] = [];
    return { gone, p: new PlayOnce(16, (list) => gone.push(...list)) };
  };

  it.each([['later', 12], ['earlier', 8]])('shows it once when it moves %s, even with another amount', (_how, tick) => {
    const { p } = harness();
    p.fresh([hit(10)]);
    expect(p.fresh([hit(tick, { amount: 12 })], [hit(10)])).toEqual([]);
  });

  it.each(['snag', 'hazardWarn', 'hazardStrike', 'trapPlaced', 'trapArmed'] as const)('sounds a moved %s once', (name) => {
    const { p } = harness();
    p.fresh([hit(10, {}, SimEventKind[name])]);
    expect(p.fresh([hit(12, {}, SimEventKind[name])], [hit(10, {}, SimEventKind[name])])).toEqual([]);
  });

  it('shows the rope that roots after all when the predicted one was guarded', () => {
    const { p } = harness();
    const snag = (tick: number, reason: number): SimEvent => hit(tick, { id: 2, reason }, SimEventKind.snag);
    p.fresh([snag(10, 1)]);
    expect(p.fresh([snag(12, 0)], [snag(10, 1)])).toHaveLength(1);
  });

  it('shows it once when it comes back on a later update', () => {
    const { p } = harness();
    p.fresh([hit(10, {}, SimEventKind.tagIn)]);
    p.fresh([], [hit(10, {}, SimEventKind.tagIn)]);
    expect(p.fresh([hit(10 + ROLLBACK_WINDOW, {}, SimEventKind.tagIn)])).toEqual([]);
  });

  it('keeps the count: two taken back and three returned shows one more', () => {
    const { p } = harness();
    p.fresh([hit(10), hit(14)]);
    expect(p.fresh([hit(11), hit(15), hit(17)], [hit(10), hit(14)]).map((e) => e.tick)).toEqual([17]);
  });

  it('shows one on another target or beyond the rollback window', () => {
    const { p } = harness();
    p.fresh([hit(10)]);
    expect(p.fresh([hit(12, { target: 3 })], [hit(10)])).toHaveLength(1);
    expect(p.fresh([hit(10 + ROLLBACK_WINDOW + 1)])).toHaveLength(1);
  });

  it('shows a second one a few ticks on when the first was not taken back', () => {
    const { p } = harness();
    p.fresh([hit(10)]);
    expect(p.fresh([hit(12)])).toHaveLength(1);
  });

  // Seen on a real session: a trade on one tick, one source holding both sides of it.
  it('shows the other side of a trade that takes the place a withdrawn hit held under the same source', () => {
    const { p } = harness();
    const mine = hit(10, { seq: 2, attacker: 1, target: 5 });
    p.fresh([mine]);
    const theirs = hit(10, { seq: 5, attacker: 5, target: 1 });
    expect(p.fresh([hit(10, { seq: 1, sourceId: 12, attacker: 1, target: 5 }), theirs], [mine])).toContainEqual(theirs);
  });

  it('leaves round events alone: they steer the match flow', () => {
    const { p } = harness();
    p.fresh([hit(10, {}, SimEventKind.matchEnded)]);
    expect(p.fresh([hit(12, {}, SimEventKind.matchEnded)], [hit(10, {}, SimEventKind.matchEnded)])).toHaveLength(1);
  });

  it('keeps what is on screen for a moved K.O., and takes it down when the moved one is taken back too', () => {
    const { gone, p } = harness();
    const ko = (tick: number): SimEvent => hit(tick, { team: 1 }, SimEventKind.ko);
    p.fresh([ko(10)]);
    expect(p.fresh([ko(12)], [ko(10)])).toEqual([]);
    expect(gone).toEqual([]);
    p.fresh([], [ko(12)]);
    expect(gone).toEqual([ko(12)]);
  });

  it('a K.O. that stays away for an update is taken down and plays again on return', () => {
    const { gone, p } = harness();
    const ko = hit(10, { team: 1 }, SimEventKind.ko);
    p.fresh([ko]);
    p.fresh([], [ko]);
    expect(gone).toEqual([ko]);
    expect(p.fresh([{ ...ko, tick: 12 }])).toHaveLength(1);
  });
});

describe('PlayOnce: a run start a rollback moved', () => {
  const run = (tick: number, broke: number): SimEvent => ({ tick, sourceId: 1, kind: SimEventKind.runStarted, seq: 0, away: 1, until: tick + 150, broke });
  it('is not heard again on its new tick', () => {
    const p = new PlayOnce();
    expect(p.fresh([run(10, 0)])).toHaveLength(1);
    expect(p.fresh([run(12, 0)], [run(10, 0)])).toEqual([]);
  });
  it('passes a start that turns out to break a stun for its call-out, marked as already heard', () => {
    const p = new PlayOnce();
    p.fresh([run(10, 0)]);
    expect(p.fresh([run(12, 1)], [run(10, 0)])).toEqual([{ ...run(12, 1), heard: 1 }]);
    const same = new PlayOnce();
    same.fresh([run(10, 0)]);
    expect(same.fresh([run(10, 1)])).toEqual([{ ...run(10, 1), heard: 1 }]);
  });
  it('leaves a later start of the same hero unmarked', () => {
    const p = new PlayOnce();
    p.fresh([run(10, 0)]);
    expect(p.fresh([run(14, 1)])).toEqual([run(14, 1)]);
  });
});

describe('PlayOnce: a result that a correction gives to the other side', () => {
  const ended = (kind: number, winner: number): SimEvent =>
    ({ tick: 500, sourceId: 0, kind: kind as SimEvent['kind'], seq: 2, winner, won0: winner === 0 ? 1 : 0, won1: winner === 1 ? 1 : 0 });
  it.each([SimEventKind.roundEnded, SimEventKind.matchEnded])('passes the corrected result on, once (kind %i)', (kind) => {
    const p = new PlayOnce();
    expect(p.fresh([ended(kind, 0)])).toHaveLength(1);
    expect(p.fresh([ended(kind, 1)])).toEqual([ended(kind, 1)]);
    expect(p.fresh([ended(kind, 1)])).toEqual([]);
  });
});
