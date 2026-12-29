import { describe, expect, it, vi } from 'vitest';
import type { OnlineClient, OnlineEvent } from '../net/ws/online-client';
import { ACK_STATUS } from '../net/ws/match-report';
import { GATEWAY_NOTICE_TEXT, OPPONENT_AWAY_TEXT, RESULT_DISAGREE_TEXT, type QuickState } from './online-quick-model';
import { GATEWAY_NOTICE_MS, handleQuickEvent, type QuickHost } from './online-quick-flow';

/** A fake host: only the members handleQuickEvent touches for these events are real. */
function kit(state: QuickState) {
  const c = { joinQueue: vi.fn() } as unknown as OnlineClient;
  const say = vi.fn();
  const unsay = vi.fn();
  const timers: { ms: number; fn: () => void }[] = [];
  const reportButton = vi.fn();
  const set = vi.fn();
  const failWith = vi.fn();
  const setPeerAway = vi.fn();
  const h = {
    gen: 1, state, base: 'base', stoppedMatch: -1, client: c, connected: true, queueConfirmed: false, queueNote: '',
    dropPending: false, restAfter: false, peerAway: false, current: { matchId: 7 }, session: { setPeerAway, status: 'live' },
    view: { say, unsay, reportButton }, chat: undefined, set, failWith, dropMatch: vi.fn(), showRest: vi.fn(),
    store: { rest: vi.fn() }, deps: { wallNow: () => 0, after: (ms: number, fn: () => void) => { timers.push({ ms, fn }); return () => undefined; } },
  } as unknown as QuickHost;
  return { h, c, say, unsay, timers, reportButton, set, failWith, setPeerAway };
}
const ev = (e: unknown): OnlineEvent => e as OnlineEvent;

describe('handleQuickEvent', () => {
  it('ignores a stale generation or client', () => {
    const k = kit('queued');
    handleQuickEvent(k.h, ev({ t: 'queue', waitingSec: 3 }), k.c, 2);
    handleQuickEvent(k.h, ev({ t: 'queue', waitingSec: 3 }), {} as OnlineClient, 1);
    expect(k.h.queueConfirmed).toBe(false);
    expect(k.set).not.toHaveBeenCalled();
  });

  it('queue confirms and refreshes the wait text while queued', () => {
    const k = kit('queued');
    handleQuickEvent(k.h, ev({ t: 'queue', waitingSec: 3 }), k.c, 1);
    expect(k.h.queueConfirmed).toBe(true);
    expect(k.set).toHaveBeenCalledWith('queued', expect.any(String));
  });

  it('result-ack disagreed shows the disagree note and the report button; a stale match is ignored', () => {
    const k = kit('ended');
    handleQuickEvent(k.h, ev({ t: 'result-ack', matchId: 8, status: ACK_STATUS.disagreed }), k.c, 1);
    expect(k.say).not.toHaveBeenCalled();
    handleQuickEvent(k.h, ev({ t: 'result-ack', matchId: 7, status: ACK_STATUS.disagreed }), k.c, 1);
    expect(k.say).toHaveBeenCalledWith(RESULT_DISAGREE_TEXT);
    expect(k.reportButton).toHaveBeenCalledWith(true);
  });

  it('an opponent the service gave up on silences that match only, not the same match number with the next opponent', () => {
    const k = kit('ended');
    Object.assign(k.h, { onMatch: vi.fn(), rematch: { matchStart: vi.fn() } });
    handleQuickEvent(k.h, ev({ t: 'peer', matchId: 7, status: 'gone' }), k.c, 1);
    handleQuickEvent(k.h, ev({ t: 'result-ack', matchId: 7, status: ACK_STATUS.disagreed }), k.c, 1);
    expect(k.say).not.toHaveBeenCalledWith(RESULT_DISAGREE_TEXT);
    k.h.current = undefined; // dropped; the next pair's relay counts its matches from the start again
    handleQuickEvent(k.h, ev({ t: 'match', matchId: 7, resumed: false }), k.c, 1);
    k.h.current = { matchId: 7 } as QuickHost['current'];
    handleQuickEvent(k.h, ev({ t: 'result-ack', matchId: 7, status: ACK_STATUS.disagreed }), k.c, 1);
    expect(k.say).toHaveBeenCalledWith(RESULT_DISAGREE_TEXT);
  });

  it('gateway notice is shown unless the match has ended', () => {
    const a = kit('playing');
    handleQuickEvent(a.h, ev({ t: 'gateway-notice' }), a.c, 1);
    expect(a.say).toHaveBeenCalledWith(GATEWAY_NOTICE_TEXT);
    const b = kit('ended');
    handleQuickEvent(b.h, ev({ t: 'gateway-notice' }), b.c, 1);
    expect(b.say).not.toHaveBeenCalled();
  });

  it('a gateway notice goes away after a few seconds in a fight, and only there', () => {
    const a = kit('playing');
    handleQuickEvent(a.h, ev({ t: 'gateway-notice' }), a.c, 1);
    expect(a.timers.map((t) => t.ms)).toEqual([GATEWAY_NOTICE_MS]);
    expect(a.unsay).not.toHaveBeenCalled();
    a.timers[0]?.fn();
    expect(a.unsay).toHaveBeenCalledWith(GATEWAY_NOTICE_TEXT); // unsay leaves a newer message alone
    const over = kit('playing');
    handleQuickEvent(over.h, ev({ t: 'gateway-notice' }), over.c, 1);
    over.h.gen++;
    over.timers[0]?.fn();
    expect(over.unsay).not.toHaveBeenCalled();
    const queued = kit('queued');
    handleQuickEvent(queued.h, ev({ t: 'gateway-notice' }), queued.c, 1);
    expect(queued.timers).toEqual([]);
  });

  it('closed with no failure while queued fails as closed; while playing it does not fail', () => {
    const a = kit('queued');
    handleQuickEvent(a.h, ev({ t: 'closed' }), a.c, 1);
    expect(a.h.connected).toBe(false);
    expect(a.failWith).toHaveBeenCalledWith({ kind: 'closed' });
    const b = kit('playing');
    handleQuickEvent(b.h, ev({ t: 'closed' }), b.c, 1);
    expect(b.failWith).not.toHaveBeenCalled();
  });

  it('peer disconnected marks the session away and says so', () => {
    const k = kit('playing');
    handleQuickEvent(k.h, ev({ t: 'peer', matchId: 7, status: 'disconnected' }), k.c, 1);
    expect(k.h.peerAway).toBe(true);
    expect(k.setPeerAway).toHaveBeenCalledWith(true);
    expect(k.say).toHaveBeenCalledWith(OPPONENT_AWAY_TEXT);
  });
});

describe('startQuickArena', () => {
  it('shows a failure and leaves playing when the arena fails to launch', async () => {
    vi.resetModules();
    vi.doMock('./online-ladder', () => ({ showRankRow: vi.fn() }));
    vi.doMock('./online-arena', () => ({ launchOnlineArena: () => Promise.reject(new Error('chunk failed')) }));
    const { startQuickArena } = await import('./online-quick-flow');
    const { ARENA_START_FAIL_TEXT } = await import('./online-quick-model');
    const k = kit('playing'); // startQuickArena is at 'playing' by the time the launch fails
    const fail = vi.fn();
    const h = k.h as unknown as Record<string, unknown>;
    h.current = { matchId: 7, simVersion: 1, slot: 0, inputDelay: 2, batchEvery: 1, seed: 1 };
    h.client = { transport: { send: vi.fn(), sendPause: vi.fn() } };
    h.closeClient = vi.fn();
    h.session = undefined; // no arena yet, so no session
    h.deps = { simVersion: 1, now: () => 0, wallNow: () => 0 };
    h.view = { root: {}, fail, say: k.say };
    await expect(startQuickArena(k.h, 1, {} as never)).resolves.toBeUndefined();
    expect(fail).toHaveBeenLastCalledWith(ARENA_START_FAIL_TEXT);
    expect(k.set).toHaveBeenLastCalledWith('failed', ARENA_START_FAIL_TEXT);
    vi.doUnmock('./online-arena');
    vi.doUnmock('./online-ladder');
  });
});
