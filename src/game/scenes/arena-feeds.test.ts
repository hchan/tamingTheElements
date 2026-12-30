import { Cmd, EntityFlag, SimEventKind, StatusId, World, flagBit, type RenderView, type SimEvent, type SimWorld } from '@core/index';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Announcer } from '../a11y/announcer';

vi.mock('./Hud', () => ({ HUD_SCENE: 'Hud' }));
vi.mock('phaser', () => ({ default: {} }));
const playSfx = vi.fn();
vi.mock('../audio/sfx', () => ({ playSfx: (...a: unknown[]): void => { playSfx(...a); } }));
const consume = vi.fn();
const collectSide = vi.fn();
vi.mock('../hud/bars', () => ({ collectSide: (...a: unknown[]): unknown => collectSide(...a) }));
vi.mock('../hud/cleanse-clock', () => ({ cleanseClockOf: () => ({ consume }) }));

import { LOW_HEALTH, LowHealthWatch, lowHealthOf } from '../a11y/announcer';
import { LOCAL_TWO_KEY } from '../platform/local-side';
import { announceEarlyTag, announceEvents, feedCleanse, feedMotion, playCasts, pollLowHealth } from './arena-feeds';

// Test doubles are partial shapes; one cast site instead of repeated double casts.
const asView = (v: unknown): RenderView => v as RenderView;
const asEvent = (v: unknown): SimEvent => v as SimEvent;
const asAnnouncer = (v: unknown): Announcer => v as Announcer;

const say = vi.fn();
const announcer = { say } as never;
const viewWith = (swapReadyTick: number, tick: number, swaps: number[]) => ({ actionBar: () => ({ swapReadyTick, tick, swaps }) }) as never;

describe('announceEarlyTag', () => {
  it('ignores commands without a Tag bit', () => {
    say.mockClear();
    announceEarlyTag(announcer, viewWith(200, 0, [1]), Cmd.cleanse);
    expect(say).not.toHaveBeenCalled();
  });

  it('says the rounded-up seconds left while the bench cooldown runs', () => {
    say.mockClear();
    announceEarlyTag(announcer, viewWith(101, 0, [1]), Cmd.swap1);
    expect(say).toHaveBeenCalledTimes(1);
    expect(say.mock.calls[0]?.[0]).toMatchObject({ text: 'Tag ready in 3 seconds.' });
  });

  it('is silent when the cooldown is over, there is no bench, or no view', () => {
    say.mockClear();
    announceEarlyTag(announcer, viewWith(10, 10, [1]), Cmd.swap2);
    announceEarlyTag(announcer, viewWith(200, 0, []), Cmd.swap2);
    announceEarlyTag(announcer, undefined, Cmd.swap1);
    announceEarlyTag(undefined, viewWith(200, 0, [1]), Cmd.swap1);
    expect(say).not.toHaveBeenCalled();
  });
});

describe('feedMotion', () => {
  const smoother = () => ({ clear: vi.fn(), consume: vi.fn() });
  const ev = (kind: number) => asEvent({ kind });

  it('does nothing without a smoother or events', () => {
    const m = smoother();
    feedMotion(undefined, [ev(SimEventKind.roundStarted)]);
    feedMotion(m as never, []);
    expect(m.clear).not.toHaveBeenCalled();
    expect(m.consume).not.toHaveBeenCalled();
  });

  it('clears the ramps before consuming when a round starts', () => {
    const m = smoother();
    const events = [ev(SimEventKind.roundStarted)];
    feedMotion(m as never, events);
    expect(m.clear).toHaveBeenCalledTimes(1);
    expect(m.consume).toHaveBeenCalledWith(events);
    expect(m.clear.mock.invocationCallOrder[0]).toBeLessThan(m.consume.mock.invocationCallOrder[0] ?? 0);
  });
});

describe('announceEvents', () => {
  it('is a no-op without an announcer and tolerates a missing world', () => {
    say.mockClear();
    expect(() => { announceEvents(undefined, undefined, []); }).not.toThrow();
    expect(() => { announceEvents(announcer, undefined, []); }).not.toThrow();
    expect(say).not.toHaveBeenCalled();
  });

  it('reads the withMagic flag from the world, so a water cast is a Freeze only when the match runs it', () => {
    const line = (flags: number): unknown => {
      say.mockClear();
      const state: number[] = [];
      state[World.flags] = flags;
      const world = { state: { world: state, team: [0, 1], defId: [] } } as unknown as SimWorld;
      announceEvents(announcer, world, [asEvent({ kind: SimEventKind.elementalCast, team: 0, element: 2, cleared: 0 })]);
      return say.mock.calls[0]?.[0];
    };
    expect(line(flagBit('withMagic'))).toMatchObject({ text: 'Your Freeze: foe rooted.' });
    expect(line(0)).toMatchObject({ text: 'Your Tidecall: nothing to clear.' });
  });

  it('says a burn only about the hero in play, not about a partner who tagged out still burning', () => {
    const burn = (flags: number[]): unknown[] => {
      say.mockClear();
      const world = { state: { world: [], team: [0, 0], defId: [], flags } } as unknown as SimWorld;
      announceEvents(announcer, world, [asEvent({ kind: SimEventKind.otPulse, id: 1, status: StatusId.burning, heal: 0, amount: 1, source: 2 })]);
      return say.mock.calls.map((c) => (c[0] as { text: string }).text);
    };
    expect(burn([0, 0])).toEqual(['You are burning.']);
    expect(burn([0, EntityFlag.benched])).toEqual([]);
  });

  it('remembers the meter across ticks, so Super ready is not repeated while a bar is held', () => {
    say.mockClear();
    const kept = { say, meterBars: [0, 0] } as never;
    for (const bars of [1, 2, 1]) announceEvents(kept, undefined, [asEvent({ kind: SimEventKind.meterLevel, team: 0, bars })]);
    expect(say.mock.calls.map((c) => (c[0] as { text: string }).text)).toEqual(['Super ready.']);
  });
});

function fakeAnnouncer(): { say: ReturnType<typeof vi.fn>; a: Announcer } {
  const say = vi.fn();
  return { say, a: asAnnouncer({ say }) };
}

function fakeView(swaps: number[], swapReadyTick: number, tick: number): RenderView {
  return asView({ actionBar: () => ({ swaps, swapReadyTick, tick }) });
}

describe('announceEarlyTag side', () => {
  it('reads the local side action bar (guest = team 1)', () => {
    const { say, a } = fakeAnnouncer();
    const view = asView({ actionBar: (t: number) => (t === 1 ? { swaps: [1], swapReadyTick: 100, tick: 0 } : { swaps: [1], swapReadyTick: 0, tick: 0 }) });
    announceEarlyTag(a, view, Cmd.swap1, 1);
    expect(say).toHaveBeenCalledWith(expect.objectContaining({ text: 'Tag ready in 2 seconds.' }));
    say.mockClear();
    announceEarlyTag(a, view, Cmd.swap1);
    expect(say).not.toHaveBeenCalled();
  });
});

describe('announceEarlyTag (announcer fake)', () => {
  it('says nothing when no Tag bit is pressed', () => {
    const { say, a } = fakeAnnouncer();
    announceEarlyTag(a, fakeView([1], 200, 0), 0);
    expect(say).not.toHaveBeenCalled();
  });

  it('announces the remaining seconds, rounded up, on a Tag press during cooldown', () => {
    const { say, a } = fakeAnnouncer();
    announceEarlyTag(a, fakeView([1], 175, 0), Cmd.swap1);
    expect(say).toHaveBeenCalledWith(expect.objectContaining({ key: 'tagNotReady', text: 'Tag ready in 4 seconds.' }));
  });

  it('uses the singular for one second and reacts to swap2 too', () => {
    const { say, a } = fakeAnnouncer();
    announceEarlyTag(a, fakeView([1], 50, 0), Cmd.swap2);
    expect(say).toHaveBeenCalledWith(expect.objectContaining({ text: 'Tag ready in 1 second.' }));
  });

  it('stays quiet when the bench is ready, has no swaps (1v1) or there is no view', () => {
    const { say, a } = fakeAnnouncer();
    announceEarlyTag(a, fakeView([1], 100, 100), Cmd.swap1);
    announceEarlyTag(a, fakeView([], 500, 0), Cmd.swap1);
    announceEarlyTag(a, undefined, Cmd.swap1);
    expect(say).not.toHaveBeenCalled();
  });

  it('tolerates a missing announcer', () => {
    expect(() => {
      announceEarlyTag(undefined, fakeView([1], 200, 0), Cmd.swap1);
    }).not.toThrow();
  });
});

type Ch = { id: number; team: number; element: string; flags: number };
const viewOf = (chars: Ch[]): RenderView =>
  asView({ tick: 7, arcade: () => undefined, forEachCharacter: (fn: (c: Ch) => void): void => { chars.forEach(fn); } });
const ev = (kind: number, extra: Record<string, number> = {}): SimEvent => asEvent({ kind, ...extra });

beforeEach(() => { playSfx.mockClear(); consume.mockClear(); });

describe('feedCleanse', () => {
  it('does nothing without a view or without events', () => {
    const fx = vi.fn();
    feedCleanse(undefined, [ev(SimEventKind.cleanse)], true, fx, undefined);
    feedCleanse(viewOf([]), [], true, fx, undefined);
    expect(consume).not.toHaveBeenCalled();
    expect(fx).not.toHaveBeenCalled();
  });

  it('feeds the clock and fx, and clears the swap notice on a team-0 tag-in only', () => {
    const fx = vi.fn();
    const notice = { clearOnTagIn: vi.fn() };
    const view = viewOf([]);
    feedCleanse(view, [ev(SimEventKind.tagIn, { team: 1 })], false, fx, notice as never);
    expect(notice.clearOnTagIn).not.toHaveBeenCalled();
    feedCleanse(view, [ev(SimEventKind.tagIn, { team: 0 })], false, fx, notice as never);
    expect(notice.clearOnTagIn).toHaveBeenCalledTimes(1);
    expect(consume).toHaveBeenCalledWith(expect.any(Array), 7);
    expect(fx).toHaveBeenCalledTimes(2);
  });

  it('side 1 (online guest): a team-1 tag-in clears the notice and a team-0 one does not', () => {
    const notice = { clearOnTagIn: vi.fn() };
    const view = viewOf([]);
    feedCleanse(view, [ev(SimEventKind.tagIn, { team: 0 })], false, undefined, notice as never, 1);
    expect(notice.clearOnTagIn).not.toHaveBeenCalled();
    feedCleanse(view, [ev(SimEventKind.tagIn, { team: 1 })], false, undefined, notice as never, 1);
    expect(notice.clearOnTagIn).toHaveBeenCalledTimes(1);
  });

  it('plays the cleanse cue with the source element only when sound is on', () => {
    const view = viewOf([{ id: 3, team: 0, element: 'water', flags: 0 }]);
    const events = [ev(SimEventKind.cleanse, { sourceId: 3 })];
    feedCleanse(view, events, false, undefined, undefined);
    expect(playSfx).not.toHaveBeenCalled();
    feedCleanse(view, events, true, undefined, undefined);
    expect(playSfx).toHaveBeenCalledWith('cleanse', 'water');
  });
});

describe('playCasts', () => {
  const casts = (list: { id: string; team: number }[], ready: number[] = []) =>
    ({ detectCasts: () => list, ready: { detect: () => ready } }) as never;

  it('is a no-op without audio or a view', () => {
    playCasts(casts([{ id: 'a', team: 0 }]), undefined, viewOf([]));
    playCasts(casts([{ id: 'a', team: 0 }]), { audio: { playSfx: vi.fn() } } as never, undefined);
    expect(playSfx).not.toHaveBeenCalled();
  });

  it('plays the ability cue and a cast cue tinted by the first live hero of the casting team', () => {
    const audio = { playSfx: vi.fn(), abilityReady: vi.fn() };
    const view = viewOf([
      { id: 1, team: 0, element: 'fire', flags: EntityFlag.dead },
      { id: 2, team: 0, element: 'air', flags: 0 },
      { id: 3, team: 0, element: 'earth', flags: 0 },
    ]);
    playCasts(casts([{ id: 'burst', team: 0 }], [1]), { audio } as never, view);
    expect(audio.playSfx).toHaveBeenCalledWith('burst');
    expect(playSfx).toHaveBeenCalledWith('cast', 'air');
    expect(audio.abilityReady).toHaveBeenCalledWith(1);
  });

  it('falls back to the void element when the team has no live hero', () => {
    const audio = { playSfx: vi.fn() };
    const view = viewOf([{ id: 1, team: 0, element: 'fire', flags: EntityFlag.benched }]);
    playCasts(casts([{ id: 'x', team: 0 }], [0]), { audio } as never, view);
    expect(playSfx).toHaveBeenCalledWith('cast', 'void');
  });
});

describe('pollLowHealth', () => {
  const stubs = (fire: boolean) => ({ set: vi.fn(), update: vi.fn(() => fire) });
  const poll = (a: Announcer | undefined, watch: { update: unknown }, vignette: { set: unknown } | undefined) =>
    pollLowHealth({} as never, a, {} as RenderView, watch as never, vignette as never);

  it('returns the passed vignette untouched without an announcer', () => {
    const v = stubs(false);
    const w = stubs(true);
    expect(poll(undefined, w, v)).toBe(v);
    expect(v.set).not.toHaveBeenCalled();
    expect(w.update).not.toHaveBeenCalled();
  });

  it('sets the hp fraction and announces only when the watch fires', () => {
    collectSide.mockReturnValue({ active: { hp: 25, maxHp: 100 } });
    const { say, a } = fakeAnnouncer();
    const v = stubs(false);
    const w = stubs(false);
    expect(poll(a, w, v)).toBe(v);
    expect(v.set).toHaveBeenCalledWith(0.25);
    expect(w.update).toHaveBeenCalledWith(0.25, undefined);
    expect(say).not.toHaveBeenCalled();
    w.update.mockReturnValue(true);
    poll(a, w, v);
    expect(say).toHaveBeenCalledWith(LOW_HEALTH);
  });

  it('side 1 reads team 1 active hp', () => {
    collectSide.mockImplementation((_v: unknown, side: number) => ({ active: side === 1 ? { hp: 50, maxHp: 100 } : { hp: 10, maxHp: 100 } }));
    const { a } = fakeAnnouncer();
    const v = stubs(false);
    pollLowHealth({} as never, a, {} as RenderView, stubs(false) as never, v as never, 1);
    expect(v.set).toHaveBeenCalledWith(0.5);
    collectSide.mockReset();
  });

  it('local two-player leaves the screen-edge darkening out and says whose health is low', () => {
    collectSide.mockImplementation((_v: unknown, side: number) => ({ active: { hp: side === 1 ? 20 : 90, maxHp: 100 } }));
    const { say, a } = fakeAnnouncer();
    const v = stubs(false);
    const watch = { update: vi.fn(() => false), playerTwo: { update: vi.fn(() => true) } };
    const scene = { registry: { get: (k: string) => k === LOCAL_TWO_KEY }, cameras: { main: {} } };
    expect(pollLowHealth(scene as never, a, {} as RenderView, watch as never, undefined)).toBeUndefined();
    pollLowHealth(scene as never, a, {} as RenderView, watch as never, v as never);
    expect(v.set).not.toHaveBeenCalled();
    expect(say).toHaveBeenCalledWith(lowHealthOf(1));
    collectSide.mockReset();
  });

  it('passes an undefined fraction when there is no active hero', () => {
    collectSide.mockReturnValue({ active: undefined });
    const { a } = fakeAnnouncer();
    const v = stubs(false);
    poll(a, stubs(false), v);
    expect(v.set).toHaveBeenCalledWith(undefined);
  });
});

describe('pollLowHealth after a tag', () => {
  /** Polls the real watch over a run of heroes in play; returns how often "Low health." was said after each. */
  const saidAfterEach = (heroes: readonly (readonly [id: number, hp: number])[]): number[] => {
    const { say, a } = fakeAnnouncer();
    const watch = new LowHealthWatch();
    return heroes.map(([id, hp]) => {
      collectSide.mockReturnValue({ active: { id, hp, maxHp: 100 } });
      pollLowHealth({} as never, a, {} as RenderView, watch, { set: vi.fn() } as never);
      return say.mock.calls.length;
    });
  };

  it('warns for the hero who comes in, though the one who left was already warned about', () => {
    // Between the warning line (25) and the re-arm line (40), then below it.
    expect(saidAfterEach([[0, 20], [1, 30], [1, 20], [1, 10]])).toEqual([1, 1, 2, 2]);
    expect(saidAfterEach([[0, 20], [1, 15]])).toEqual([1, 2]);
  });

  it('still says it once for one hero, through a moment with nobody in play', () => {
    const { say, a } = fakeAnnouncer();
    const watch = new LowHealthWatch();
    for (const active of [{ id: 0, hp: 20, maxHp: 100 }, undefined, { id: 0, hp: 30, maxHp: 100 }, { id: 0, hp: 20, maxHp: 100 }]) {
      collectSide.mockReturnValue({ active });
      pollLowHealth({} as never, a, {} as RenderView, watch, { set: vi.fn() } as never);
    }
    expect(say).toHaveBeenCalledTimes(1);
  });
});

describe('feedCcDr', () => {
  it('feeds cc events to the tracker and a new round resets it', async () => {
    const { CcDrTracker, CC_STARTED_KIND } = await import('../hud/cc-dr-tracker');
    const { feedCcDr } = await import('./arena-feeds');
    const t = new CcDrTracker();
    feedCcDr(t, [asEvent({ kind: CC_STARTED_KIND, tick: 5, sourceId: 1, seq: 1, id: 0, cc: 3, ticks: 40, level: 1 })]);
    expect(t.state(0, 2, 10).level).toBe(2);
    feedCcDr(t, [{ kind: SimEventKind.roundStarted, tick: 11, sourceId: -1, seq: 2 }]);
    expect(t.state(0, 2, 12).level).toBe(0);
    expect(() => { feedCcDr(undefined, []); }).not.toThrow();
  });
});
