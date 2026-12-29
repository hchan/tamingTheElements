import { EntityFlag, SimEventKind, type RenderCharacter, type SimEvent } from '@core/index';
import { describe, expect, it } from 'vitest';
import { BenchSupportFeed } from './bench-support-feed';
import { BenchSupportStep, benchSlotResolver, feedBenchSupport } from './bench-support-wiring';

const ch = (id: number, team: number, flags: number): RenderCharacter => ({ id, team, flags }) as RenderCharacter;
// Team 0: active 1, benched 2, knocked-out 3, benched 4. Team 1: benched 7, active 8.
const CHARS = [ch(1, 0, 0), ch(2, 0, EntityFlag.benched), ch(3, 0, EntityFlag.dead), ch(4, 0, EntityFlag.benched), ch(7, 1, EntityFlag.benched), ch(8, 1, 0)];
const view = { forEachCharacter: (visit: (c: RenderCharacter) => void): void => { for (const c of CHARS) visit(c); } };
const ev = (e: Record<string, unknown>): SimEvent => e as unknown as SimEvent;

describe('benchSlotResolver', () => {
  it('numbers each team bench in walk order, knocked-out heroes included', () => {
    const r = benchSlotResolver(view);
    expect(r(2)).toEqual({ team: 0, benchSlot: 0 });
    expect(r(3)).toEqual({ team: 0, benchSlot: 1 });
    expect(r(4)).toEqual({ team: 0, benchSlot: 2 });
    expect(r(7)).toEqual({ team: 1, benchSlot: 0 });
  });

  it('gives nothing for the active hero or an unknown id', () => {
    const r = benchSlotResolver(view);
    expect(r(1)).toBeUndefined();
    expect(r(8)).toBeUndefined();
    expect(r(99)).toBeUndefined();
  });
});

describe('feedBenchSupport', () => {
  const heal = ev({ kind: SimEventKind.otPulse, tick: 100, id: 4, heal: 1, amount: 12 });

  it('turns a bench heal pulse into a heart marker on that chip', () => {
    const feed = new BenchSupportFeed();
    feedBenchSupport(feed, view, [heal]);
    const grid = feed.markers(101, false);
    expect(grid[0]?.[2]?.map((m) => [m.shape, m.label])).toEqual([['heart', '12']]);
    expect(grid[0]?.[0]).toEqual([]);
  });

  it('ignores a pulse on the active hero and does nothing without a feed or view', () => {
    const feed = new BenchSupportFeed();
    feedBenchSupport(feed, view, [ev({ kind: SimEventKind.otPulse, tick: 100, id: 1, heal: 1, amount: 12 })]);
    expect(feed.size).toBe(0);
    expect(() => { feedBenchSupport(undefined, view, [heal]); feedBenchSupport(feed, undefined, [heal]); }).not.toThrow();
  });
});

describe('BenchSupportStep (same-tick tag swap)', () => {
  const walk = (chars: RenderCharacter[]) => ({ forEachCharacter: (visit: (c: RenderCharacter) => void): void => { for (const c of chars) visit(c); } });
  // Before: 1 active, 2 and 4 benched. After a swap in the same tick: 2 active, 1 and 4 benched (1 now holds slot 0).
  const before = walk([ch(1, 0, 0), ch(2, 0, EntityFlag.benched), ch(4, 0, EntityFlag.benched)]);
  const after = walk([ch(1, 0, EntityFlag.benched), ch(2, 0, 0), ch(4, 0, EntityFlag.benched)]);
  const heal = ev({ kind: SimEventKind.otPulse, tick: 100, id: 2, heal: 1, amount: 9 });

  it('resolves a heal on hero 2 to its pre-swap bench slot, not nothing', () => {
    const feed = new BenchSupportFeed();
    const step = new BenchSupportStep();
    step.feed(feed, before, []);
    step.feed(feed, after, [heal]);
    expect(feed.markers(101, false)[0]?.[0]?.map((m) => m.label)).toEqual(['9']);
  });

  it('moves a number with its hero to another chip on a later tag, and drops it when that hero goes in', () => {
    const feed = new BenchSupportFeed();
    const step = new BenchSupportStep();
    const on4 = ev({ kind: SimEventKind.otPulse, tick: 100, id: 4, heal: 1, amount: 7 });
    step.feed(feed, before, [on4]); // 4 is on slot 1
    const onChips = (): string[][] => (feed.markers(101, false)[0] ?? []).map((row) => row.map((m) => m.label));
    expect(onChips()).toEqual([[], ['7'], [], []]);
    step.feed(feed, walk([ch(1, 0, EntityFlag.benched), ch(2, 0, EntityFlag.benched), ch(4, 0, 0)]), []); // 4 goes in
    expect(onChips()).toEqual([[], [], [], []]);
    step.feed(feed, before, []);
    step.feed(feed, before, [on4]);
    step.feed(feed, walk([ch(1, 0, 0), ch(2, 0, 0), ch(4, 0, EntityFlag.benched)]), []); // 4 is now the only one on the bench
    expect(onChips()).toEqual([['7'], [], [], []]);
  });

  it('the stateless feed misses it (post-step view shows hero 2 active)', () => {
    const feed = new BenchSupportFeed();
    feedBenchSupport(feed, after, [heal]);
    expect(feed.size).toBe(0);
  });
});
