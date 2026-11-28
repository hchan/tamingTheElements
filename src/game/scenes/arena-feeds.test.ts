import { Cmd, SimEventKind, type RenderView, type SimEvent } from '@core/index';
import { describe, expect, it, vi } from 'vitest';
import type { Announcer } from '../a11y/announcer';

vi.mock('./Hud', () => ({ HUD_SCENE: 'Hud' }));

import { announceEarlyTag, announceEvents, feedMotion } from './arena-feeds';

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
  const ev = (kind: number) => ({ kind }) as unknown as SimEvent;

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
});

function fakeAnnouncer(): { say: ReturnType<typeof vi.fn>; a: Announcer } {
  const say = vi.fn();
  return { say, a: { say } as unknown as Announcer };
}

function fakeView(swaps: number[], swapReadyTick: number, tick: number): RenderView {
  return { actionBar: () => ({ swaps, swapReadyTick, tick }) } as unknown as RenderView;
}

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
