import { describe, expect, it } from 'vitest';
import { guestTokenStore } from '../../game/platform/guest-token-store';
import { Harness } from './fake-online-service';
import { OnlineClient } from '../../game/net/ws/online-client';

function mem(): Storage {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as Storage;
}

describe('OnlineClient with a guest store', () => {
  it('a second client (a reload) reuses the stored session instead of asking /session again', async () => {
    const st = mem();
    const h = new Harness();
    const store = guestTokenStore(st, () => h.clock.ms);
    const a = new OnlineClient(h.deps(true, { guestStore: store }));
    const ra = a.connect();
    await h.flush();
    expect((await ra).ok).toBe(true);
    expect(h.svc.fetched.filter((p) => p === '/session')).toHaveLength(1);
    const b = new OnlineClient(h.deps(true, { guestStore: store }));
    const rb = b.connect();
    await h.flush();
    expect((await rb).ok).toBe(true);
    expect(h.svc.fetched.filter((p) => p === '/session')).toHaveLength(1);
  });
});
