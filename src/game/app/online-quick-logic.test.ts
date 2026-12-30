import { describe, expect, it, vi } from 'vitest';
import { applyArenaStatus, arenaOptions, errorShown, peerAction, reconnectAction, startLinkRefresh, LINK_MS, type MatchEvent } from './online-quick-logic';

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
  it('maps disconnected, back and gone peer statuses to away, back and left', () => {
    expect(peerAction(peer('disconnected'), match, 'playing', -1)).toBe('away');
    expect(peerAction(peer('back'), match, 'playing', -1)).toBe('back');
    expect(peerAction(peer('gone'), match, 'playing', -1)).toBe('left');
  });
});

describe('reconnectAction', () => {
  const ev = (resumed: boolean) => ({ t: 'reconnected', resumed }) as never;
  it('picks note, rejoin, lost or none from the reconnect state', () => {
    expect(reconnectAction(ev(true), 'playing', true, true)).toBe('note');
    expect(reconnectAction(ev(true), 'queued', false, false)).toBe('rejoin'); // the join was never confirmed
    expect(reconnectAction(ev(true), 'queued', false, true)).toBe('note');
    expect(reconnectAction(ev(false), 'queued', false, true)).toBe('rejoin');
    expect(reconnectAction(ev(false), 'connecting', false, true)).toBe('rejoin');
    expect(reconnectAction(ev(false), 'playing', true, true)).toBe('lost');
    expect(reconnectAction(ev(false), 'idle', false, true)).toBe('none');
    expect(reconnectAction(ev(false), 'ended', true, true)).toBe('none'); // the result screen stands
  });
});

describe('errorShown', () => {
  const err = (code: number) => ({ t: 'error', failure: { kind: 'server', code } }) as never;
  it('hides duplicate-queue after confirmation and errors mid-match', () => {
    expect(errorShown(err(5), 'queued', true)).toBe(false);
    expect(errorShown(err(5), 'queued', false)).toBe(true);
    expect(errorShown(err(3), 'playing', false)).toBe(false);
  });

  it.each(['matched', 'waiting-pick', 'checking'] as const)('a late busy leaves a paired player on the pick (%s), other errors do not', (state) => {
    expect(errorShown(err(5), state, false)).toBe(false);
    expect(errorShown(err(8), state, false)).toBe(true);
  });
});

describe('applyArenaStatus', () => {
  const run = (st: string, withView = true) => {
    const rep = { finishForfeit: vi.fn() };
    const view = { say: vi.fn(), reportButton: vi.fn() };
    const set = vi.fn();
    const sess = { forfeitReason: undefined } as never;
    const out = applyArenaStatus({ st: st as never, sess, rep: rep as never, matchId: 7, view: withView ? (view as never) : undefined, set });
    return { rep, view, set, sess, out };
  };
  it('forfeit finishes the report and ends the screen', () => {
    const r = run('forfeit');
    expect(r.rep.finishForfeit).toHaveBeenCalledWith(r.sess);
    expect(r.set).toHaveBeenCalledWith('ended', 'The match ended: a player left.');
    expect(r.view.say).not.toHaveBeenCalled();
    expect(r.out.stopped).toBe(true);
  });
  it('desync ends the screen and shows the report button', () => {
    const r = run('desync');
    expect(r.set).toHaveBeenCalledWith('ended', expect.stringContaining('disagreed'));
    expect(r.view.reportButton).toHaveBeenCalledWith(true);
    expect(r.rep.finishForfeit).not.toHaveBeenCalled();
    expect(r.out.stopped).toBe(true);
  });
  it('a non-stopping status only says its line', () => {
    const r = run('remote-paused');
    expect(r.view.say).toHaveBeenCalledWith(expect.stringContaining('switched tabs'));
    expect(r.set).not.toHaveBeenCalled();
    expect(r.out.stopped).toBe(false);
  });
  it('does not throw without a view', () => {
    expect(() => run('remote-paused', false)).not.toThrow();
    expect(run('desync', false).out.stopped).toBe(true);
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

describe('arenaOptions', () => {
  const base = () => ({
    node: {} as HTMLElement,
    setup: {} as Parameters<typeof arenaOptions>[0]['setup'],
    slot: 0 as 0 | 1,
    matchId: 42,
    input: {} as Parameters<typeof arenaOptions>[0]['input'],
    inputDelay: 3,
    batchEvery: 2,
    onDecided: vi.fn(),
    onEnd: vi.fn(),
    onStatus: vi.fn(),
  });
  it('renames slot to side and matchId to match', () => {
    for (const slot of [0, 1] as const) {
      const o = arenaOptions({ ...base(), slot });
      expect(o.side).toBe(slot);
      expect(o.match).toBe(42);
    }
  });
  it('passes the rest through by reference, with exactly the 10 keys', () => {
    const p = base();
    const o = arenaOptions(p);
    expect(o.node).toBe(p.node);
    expect(o.setup).toBe(p.setup);
    expect(o.input).toBe(p.input);
    expect(o.inputDelay).toBe(3);
    expect(o.batchEvery).toBe(2);
    expect(o.onDecided).toBe(p.onDecided);
    expect(o.onEnd).toBe(p.onEnd);
    expect(o.onStatus).toBe(p.onStatus);
    expect(Object.keys(o).sort()).toEqual(['batchEvery', 'input', 'inputDelay', 'match', 'node', 'onDecided', 'onEnd', 'onStatus', 'setup', 'side']);
  });
});
