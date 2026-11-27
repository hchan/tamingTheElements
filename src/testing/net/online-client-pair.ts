import { FakeRelay } from './fake-relay';
import { Harness, type TestWs } from './fake-online-service';
import type { WebSocketTransport } from '../../game/net/ws/transport';

/** Two clients connected, wired through the FakeRelay and matched through the queue (match 1). */
/** Two clients connected, wired through the FakeRelay and matched through the queue (match 1). */
export async function pair(): Promise<{ h: Harness; a: ReturnType<Harness['client']>; b: ReturnType<Harness['client']>; ta: WebSocketTransport; tb: WebSocketTransport; wa: TestWs; wb: TestWs }> {
  const h = new Harness();
  h.svc.relay = new FakeRelay(h.clock, 1);
  const a = h.client();
  const b = h.client();
  const ra = a.c.connect();
  await h.flush();
  const rb = b.c.connect();
  await h.flush();
  const [okA, okB] = [await ra, await rb];
  if (!okA.ok || !okB.ok) throw new Error('connect failed');
  const [wa, wb] = [h.svc.sockets[0] as TestWs, h.svc.sockets[1] as TestWs];
  h.svc.wire(wa, wb);
  a.c.joinQueue();
  b.c.joinQueue();
  await h.flush();
  return { h, a, b, ta: okA.value, tb: okB.value, wa, wb };
}
export const drain = (t: WebSocketTransport): Uint8Array[] => {
  const out: Uint8Array[] = [];
  for (let p = t.receive(); p; p = t.receive()) out.push(p);
  return out;
};
export const batchSeqs = (w: TestWs): number[] => w.sent.filter((m) => m[0] === 0x40).map((m) => new DataView(m.buffer).getUint32(1));
