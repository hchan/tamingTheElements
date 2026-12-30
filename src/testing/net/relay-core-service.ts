export type { RelayEvent } from '../../core/relay';
import { RelayCore, decodeText, encodeText, type RelayEvent } from '../../core/relay';
import { InMemoryStore } from '../../core/relay/testing';
import type { FakeService, TestWs } from './fake-online-service';

/** Puts the real RelayCore behind the in-memory sockets of a FakeService (HTTP and tickets stay the fake's). Frames are handled as they arrive. */
export function attachRelayCore(svc: FakeService, clock: { ms: number }, opts: { chat?: boolean; rematch?: boolean } = {}): { events: RelayEvent[]; acks: Array<{ conn: number; status: number }>; drop: (conn: number) => Promise<void>; sweep: () => Promise<void> } {
  svc.relay = undefined;
  const events: RelayEvent[] = [];
  const acks: Array<{ conn: number; status: number }> = [];
  const core = new RelayCore(new InMemoryStore(() => clock.ms), {
    send: (id, text) => {
      const i = Number(id.slice(1));
      const b = decodeText(text);
      if (b?.[0] === 0x51) acks.push({ conn: i, status: b[2] ?? -1 });
      (svc.sockets[i] as TestWs).emit('message', { data: text });
    },
    close: () => undefined,
  }, { ...(opts.chat === undefined ? {} : { chat: opts.chat }), ...(opts.rematch === undefined ? {} : { rematch: opts.rematch }), onEvent: (e) => { events.push(e); } });
  let lcg = 7;
  const ctx = { now: () => clock.ms, randomInt: (n: number) => { lcg = (Math.imul(lcg, 1103515245) + 12345) >>> 0; return lcg % n; } };
  svc.onFrame = (ws, b) => { void core.handle(`c${String(svc.sockets.indexOf(ws as TestWs))}`, encodeText(b), ctx); };
  // A dead link as the service sees it (the fake sockets do not report their close), and its housekeeping timer.
  return { events, acks, drop: (i) => core.handleClose(`c${String(i)}`, ctx), sweep: () => core.sweep(ctx) };
}
