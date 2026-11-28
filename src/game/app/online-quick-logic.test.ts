import { describe, expect, it, vi } from 'vitest';
import { errorShown, peerAction, reconnectAction, startLinkRefresh, LINK_MS, type MatchEvent } from './online-quick-logic';

const match = { t: 'match', matchId: 7 } as unknown as MatchEvent;
const peer = (status: string, matchId = 7) => ({ t: 'peer', matchId, status }) as never;

describe('peerAction', () => {
  it('ignores frames for another match or no match', () => {
    expect(peerAction(peer('disconnected', 8), match, 'playing', -1)).toBe('ignore');
    expect(peerAction(peer('disconnected'), undefined, 'playing', -1)).toBe('ignore');
  });
  it('ignores after the end or a stopped match', () => {
    expect(peerAction(peer('gone'), match, 'ended', -1)).toBe('ignore');
    expect(peerAction(peer('gone'), match, 'playing', 7)).toBe('ignore');
  });
  it('maps statuses', () => {
    expect(peerAction(peer('disconnected'), match, 'playing', -1)).toBe('away');
    expect(peerAction(peer('back'), match, 'playing', -1)).toBe('back');
    expect(peerAction(peer('gone'), match, 'playing', -1)).toBe('left');
  });
});

describe('reconnectAction', () => {
  const ev = (resumed: boolean) => ({ t: 'reconnected', resumed }) as never;
  it('decides', () => {
    expect(reconnectAction(ev(true), 'playing', true)).toBe('note');
    expect(reconnectAction(ev(false), 'queued', false)).toBe('rejoin');
    expect(reconnectAction(ev(false), 'connecting', false)).toBe('rejoin');
    expect(reconnectAction(ev(false), 'playing', true)).toBe('lost');
    expect(reconnectAction(ev(false), 'idle', false)).toBe('none');
  });
});

describe('errorShown', () => {
  const err = (code: number) => ({ t: 'error', failure: { kind: 'server', code } }) as never;
  it('hides duplicate-queue after confirmation and errors mid-match', () => {
    expect(errorShown(err(5), 'queued', true)).toBe(false);
    expect(errorShown(err(5), 'queued', false)).toBe(true);
    expect(errorShown(err(3), 'playing', false)).toBe(false);
  });
});

describe('startLinkRefresh', () => {
  it('repaints and reschedules while alive', () => {
    const paint = vi.fn();
    const timers: Array<() => void> = [];
    let alive = true;
    startLinkRefresh({
      after: (ms, fn) => { expect(ms).toBe(LINK_MS); timers.push(fn); return () => undefined; },
      alive: () => alive,
      paint,
      keep: () => undefined,
    });
    expect(paint).toHaveBeenCalledTimes(1);
    timers[0]?.();
    expect(paint).toHaveBeenCalledTimes(2);
    alive = false;
    timers[1]?.();
    expect(paint).toHaveBeenCalledTimes(2);
    expect(timers).toHaveLength(2);
  });
});
