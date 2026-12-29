import { describe, expect, it, vi } from 'vitest';
import type { OnlineClient } from '../net/ws/online-client';
import { encodeFrame } from '../net/ws/wire';
import { REMATCH_CAP_BIT, REMATCH_NO_REMATCH } from '../net/ws/rematch-protocol';
import { REMATCH_TEXT } from './online-rematch';
import { createQuickRematch } from './online-quick-rematch';

/** Fake client plus a manual timer queue; no sockets, no real clock. */
function kit(caps: number) {
  let frameCb: ((b: Uint8Array) => void) | undefined;
  const sent: Uint8Array[] = [];
  const offFrame = vi.fn(() => { frameCb = undefined; });
  const client = {
    relayCaps: () => caps,
    sendFrame: (f: Uint8Array) => { sent.push(f); return true; },
    sendFrameAfterResult: (f: Uint8Array) => { sent.push(f); return true; },
    onFrame: (cb: (b: Uint8Array) => void) => { frameCb = cb; return offFrame; },
  } as unknown as OnlineClient;
  let clock = 0;
  const timers: Array<{ fn: () => void; live: boolean }> = [];
  const say = vi.fn();
  const requeue = vi.fn();
  const q = createQuickRematch({
    now: () => clock,
    after: (_ms, fn) => { const t = { fn, live: true }; timers.push(t); return () => { t.live = false; }; },
    say,
    requeue,
  });
  const fire = (): void => { for (const t of timers.splice(0)) if (t.live) t.fn(); };
  return {
    q, client, sent, say, requeue, offFrame, fire,
    serve: (b: Uint8Array) => frameCb?.(b),
    setNow: (n: number) => { clock = n; },
    pending: () => timers.filter((t) => t.live).length,
  };
}

const errorOf = (code: number): Uint8Array => encodeFrame({ t: 'error', code, retryAfterSec: 0, detail: 0 });

describe('createQuickRematch', () => {
  it('again() is true with the caps bit and sends one offer', () => {
    const k = kit(REMATCH_CAP_BIT);
    k.q.arm(k.client);
    expect(k.q.again()).toBe(true);
    expect(k.sent.map((f) => [...f])).toEqual([[0x28, 1]]);
    expect(k.say).toHaveBeenLastCalledWith(REMATCH_TEXT.waiting);
  });

  it('again() is false when not armed or the caps bit is clear', () => {
    const k = kit(0);
    expect(k.q.again()).toBe(false);
    k.q.arm(k.client);
    expect(k.q.again()).toBe(false);
    expect(k.sent).toHaveLength(0);
  });

  it('the requeue phase calls requeue once and disarms', () => {
    const k = kit(REMATCH_CAP_BIT);
    k.q.arm(k.client);
    k.q.again();
    k.setNow(1_000_000);
    k.fire();
    expect(k.requeue).toHaveBeenCalledTimes(1);
    expect(k.offFrame).toHaveBeenCalled();
    expect(k.pending()).toBe(0);
    expect(k.q.again()).toBe(false);
  });

  it('a no-rematch error frame ends the offer through onError and requeues', () => {
    const k = kit(REMATCH_CAP_BIT);
    k.q.arm(k.client);
    k.q.again();
    k.serve(errorOf(REMATCH_NO_REMATCH));
    expect(k.requeue).toHaveBeenCalledTimes(1);
  });

  it('an unrelated error code does not requeue', () => {
    const k = kit(REMATCH_CAP_BIT);
    k.q.arm(k.client);
    k.q.again();
    k.serve(errorOf(0x0003));
    expect(k.requeue).not.toHaveBeenCalled();
  });

  it('disarm stops the tick and the frame listener', () => {
    const k = kit(REMATCH_CAP_BIT);
    k.q.arm(k.client);
    expect(k.pending()).toBe(1);
    k.q.disarm();
    expect(k.pending()).toBe(0);
    expect(k.offFrame).toHaveBeenCalledTimes(1);
    k.setNow(1_000_000);
    k.fire();
    expect(k.requeue).not.toHaveBeenCalled();
  });

  it('the tick re-arms itself while armed', () => {
    const k = kit(REMATCH_CAP_BIT);
    k.q.arm(k.client);
    k.fire();
    expect(k.pending()).toBe(1);
  });
});
