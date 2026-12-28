import { describe, expect, it, vi } from 'vitest';
import { HELLO_TIMEOUT_MS, handshake, type HandshakeHost } from './online-client-handshake';
import type { OnlineDeps, WsLike } from './online-types';

type Listeners = Record<string, ((ev?: never) => void)[]>;

function setup(opts: { throwCtor?: boolean } = {}) {
  const listeners: Listeners = {};
  const closed = vi.fn();
  let timer: (() => void) | undefined;
  const ws = {
    binaryType: '',
    readyState: 0,
    send: vi.fn(),
    close: closed,
    addEventListener: (t: string, fn: (ev?: never) => void) => { (listeners[t] ??= []).push(fn); },
  } as unknown as WsLike;
  const d = {
    WebSocket: function () { if (opts.throwCtor) throw new Error('no'); return ws; },
    simVersion: 1,
    after: (_ms: number, fn: () => void) => { timer = fn; return () => { timer = undefined; }; },
  } as unknown as OnlineDeps;
  const accepted = vi.fn();
  const host: HandshakeHost = {
    current: () => undefined, reconnecting: () => false, countRedialAbnormal: vi.fn(), event: vi.fn(),
    welcomeBytes: vi.fn(), errorFailure: () => ({ kind: 'update-needed' }), accepted, closed: vi.fn(), message: vi.fn(), resumeAbandoned: vi.fn(),
  };
  return { d, host, accepted, closed, listeners, fire: () => timer?.() };
}

describe('handshake', () => {
  it('a constructor that throws is a network failure', async () => {
    const s = setup({ throwCtor: true });
    expect(await handshake(s.d, s.host, 'x', 0)).toEqual({ ok: false, failure: { kind: 'network' } });
  });

  it('a socket error before WELCOME fails and closes the socket', async () => {
    const s = setup();
    const p = handshake(s.d, s.host, 'x', 0);
    s.listeners.error?.[0]?.();
    const r = await p;
    expect(r.ok).toBe(false);
    expect(s.closed).toHaveBeenCalledOnce();
    expect(s.accepted).not.toHaveBeenCalled();
  });

  it('the WELCOME timeout fails the attempt', async () => {
    expect(HELLO_TIMEOUT_MS).toBe(10_000);
    const s = setup();
    const p = handshake(s.d, s.host, 'x', 0);
    s.fire();
    expect((await p).ok).toBe(false);
  });
});
