import { Cmd, SimEventKind, type SimEvent } from '@core/index';
import { describe, expect, it, vi } from 'vitest';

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
