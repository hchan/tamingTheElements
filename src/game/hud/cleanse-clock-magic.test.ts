import {
  characterId, Cmd, createMatch, createRenderView, DEFAULT_SIM_FLAGS, ROUND_INTRO_TICKS, SIM_VERSION, SimEventKind, step,
  type RenderView, type SimEvent, type SimWorld,
} from '@core/index';
import { describe, expect, it } from 'vitest';
import { arcadeBarOf, buildSlots } from './action-bar';
import { CLEANSE_COOLDOWN, cleanseClockOf } from './cleanse-clock';

/** A real 1v1 match, stepped through the round intro, with a full magic pool to pay for the spell. */
function fight(withMagic: boolean): { world: SimWorld; view: RenderView } {
  const world = createMatch({
    simVersion: SIM_VERSION, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('pax'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  });
  for (let i = 0; i <= ROUND_INTRO_TICKS; i++) step(world, [0, 0]);
  return { world, view: createRenderView(world) };
}

/** Casts Cleanse once, feeding the clock as the arena tick pipeline does, then runs `ticks` more game ticks. */
function leftAfterCast(withMagic: boolean, ticks: number): number {
  const { world, view } = fight(withMagic);
  const clock = cleanseClockOf(view);
  const events = step(world, [Cmd.cleanse, 0]);
  expect(events.filter((e) => e.kind === SimEventKind.cleanse)).toHaveLength(1);
  clock.consume(events, view.tick);
  const castAt = view.actionBar(0)?.tick ?? 0;
  for (let i = 0; i < ticks; i++) step(world, [0, 0]);
  const tick = view.actionBar(0)?.tick ?? 0;
  expect(tick - castAt).toBe(ticks); // nothing held the game clock
  return clock.leftIn(events.find((e) => e.kind === SimEventKind.cleanse)?.sourceId ?? -1, tick);
}

const cast = (sourceId: number, extra: Record<string, number> = {}): SimEvent =>
  ({ tick: 1, sourceId, kind: SimEventKind.cleanse, seq: 0, element: 3, team: 0, cleared: 0, ...extra });
const stub = (magicCleanse?: { lockTicks: number; gameTick: number }): RenderView => ({ magicCleanse }) as unknown as RenderView;

describe('CleanseClock with magic on', () => {
  // The cast tick is the first tick of the lock, so `n` game ticks after its step there are `lock - 1 - n` left.
  it('reads ready after the 100-tick magic lock, and not before', () => {
    expect(leftAfterCast(true, 50)).toBe(49);
    expect(leftAfterCast(true, 98)).toBe(1);
    expect(leftAfterCast(true, 99)).toBe(0);
  });

  it('keeps the 500-tick cooldown with magic off', () => {
    expect(leftAfterCast(false, 100)).toBe(CLEANSE_COOLDOWN - 101);
    expect(leftAfterCast(false, CLEANSE_COOLDOWN - 2)).toBe(1);
    expect(leftAfterCast(false, CLEANSE_COOLDOWN - 1)).toBe(0);
  });

  it('counts on the game clock with magic on, so frozen ticks do not stretch the lock', () => {
    const clock = cleanseClockOf(stub({ lockTicks: 100, gameTick: 140 }));
    clock.consume([cast(3)], 400); // the view tick runs ahead of the game clock by every hit-stop so far
    expect(clock.leftIn(3, 140)).toBe(100);
    expect(clock.leftIn(3, 240)).toBe(0);
  });

  it('keeps the full cooldown for a partner Cleanse, which the sim does not shorten', () => {
    const clock = cleanseClockOf(stub({ lockTicks: 100, gameTick: 10 }));
    clock.consume([cast(3, { target: 1, boost: 1 })], 10);
    expect(clock.leftIn(3, 10)).toBe(CLEANSE_COOLDOWN);
    expect(clock.totalOf(3)).toBe(CLEANSE_COOLDOWN);
  });
});

describe('Cleanse box sweep', () => {
  const sweep = (magicCleanse: { lockTicks: number; gameTick: number } | undefined, later: number): { progress?: number; note?: string } => {
    const view = fight(false).view;
    const clock = cleanseClockOf(stub(magicCleanse));
    clock.consume([cast(0)], 0);
    const ar = view.arcade();
    const bar = view.actionBar(0);
    if (!ar || !bar) throw new Error('no bar');
    const extras = arcadeBarOf(ar, 0, false, (id) => clock.leftIn(id, later), false, (id) => clock.totalOf(id));
    const box = buildSlots(bar, undefined, extras).find((s) => s.kind === 'cleanse');
    return { progress: box?.progress, note: box?.note };
  };

  it('fills over the magic lock with magic on', () => {
    expect(sweep({ lockTicks: 100, gameTick: 0 }, 0)).toEqual({ progress: 0, note: 'Cleanse 2s' });
    expect(sweep({ lockTicks: 100, gameTick: 0 }, 50).progress).toBe(0.5);
    expect(sweep({ lockTicks: 100, gameTick: 0 }, 100)).toEqual({ progress: 1, note: 'Cleanse' });
  });

  it('fills over the 500-tick cooldown with magic off', () => {
    expect(sweep(undefined, 0)).toEqual({ progress: 0, note: 'Cleanse 10s' });
    expect(sweep(undefined, 100).progress).toBeCloseTo(0.2);
  });
});
