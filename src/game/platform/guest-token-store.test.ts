import { describe, expect, it } from 'vitest';
import { clearGuestToken, GUEST_TOKEN_KEY, guestTokenStore, MAX_GUEST_TOKEN_MS } from './guest-token-store';

function mem(): { m: Map<string, string>; s: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> } {
  const m = new Map<string, string>();
  return { m, s: { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) } };
}

describe('guestTokenStore', () => {
  it('pins the 24 h cap and does not touch storage when nothing is stored', () => {
    expect(MAX_GUEST_TOKEN_MS).toBe(86_400_000);
    const removed: string[] = [];
    const st = guestTokenStore({ getItem: () => null, setItem: () => undefined, removeItem: (k) => void removed.push(k) }, () => 0);
    expect(st.load()).toBeUndefined();
    expect(removed).toEqual([]);
  });

  it('round-trips a token until it expires', () => {
    const { s } = mem();
    let now = 1000;
    const st = guestTokenStore(s, () => now);
    st.save('abc', 5000);
    expect(st.load()).toBe('abc');
    now = 5999;
    expect(st.load()).toBe('abc');
    now = 6000;
    expect(st.load()).toBeUndefined();
  });

  it('reads a token back through a second store instance on the same storage', () => {
    const { s } = mem();
    const now = 1000;
    guestTokenStore(s, () => now).save('abc', 5000);
    expect(guestTokenStore(s, () => now).load()).toBe('abc');
  });

  it('removes an expired entry on load', () => {
    const { m, s } = mem();
    let now = 0;
    const st = guestTokenStore(s, () => now);
    st.save('abc', 10);
    now = 20;
    st.load();
    expect(m.has(GUEST_TOKEN_KEY)).toBe(false);
  });

  it('an empty value clears the older token and never reaches storage', () => {
    const { m, s } = mem();
    const sets: string[] = [];
    const spy = { ...s, setItem: (k: string, v: string): void => { sets.push(v); s.setItem(k, v); } };
    const st = guestTokenStore(spy, () => 1000);
    st.save('ok', 1000);
    st.save('', 1000);
    expect(m.has(GUEST_TOKEN_KEY)).toBe(false);
    expect(st.load()).toBeUndefined();
    expect(sets).toHaveLength(1);
    expect(sets.some((v) => v.includes('"v":""'))).toBe(false);
  });

  it('caps the ttl at 24 h', () => {
    const { m, s } = mem();
    guestTokenStore(s, () => 100).save('abc', 10 * MAX_GUEST_TOKEN_MS);
    expect((JSON.parse(m.get(GUEST_TOKEN_KEY) ?? '{}') as { until: number }).until).toBe(100 + MAX_GUEST_TOKEN_MS);
  });

  it('stores nothing for a NaN or non-positive ttl, and caps Infinity', () => {
    for (const ttl of [Number.NaN, -1, 0]) {
      const { m, s } = mem();
      const st = guestTokenStore(s, () => 100);
      st.save('old', 5000);
      st.save('t', ttl);
      expect(m.has(GUEST_TOKEN_KEY)).toBe(false);
    }
    const { m, s } = mem();
    guestTokenStore(s, () => 100).save('t', Infinity);
    expect((JSON.parse(m.get(GUEST_TOKEN_KEY) ?? '{}') as { until: number }).until).toBe(100 + MAX_GUEST_TOKEN_MS);
  });

  it('rejects a stored expiry beyond the cap, corrupt JSON and empty tokens, clearing them', () => {
    for (const raw of [JSON.stringify({ v: 'x', until: 10 + MAX_GUEST_TOKEN_MS + 1 }), '{not json', JSON.stringify({ v: '', until: 50 }), JSON.stringify({ v: 3, until: 50 })]) {
      const { m, s } = mem();
      m.set(GUEST_TOKEN_KEY, raw);
      expect(guestTokenStore(s, () => 10).load()).toBeUndefined();
      expect(m.has(GUEST_TOKEN_KEY)).toBe(false);
    }
  });

  it('never throws without storage or with a throwing storage', () => {
    const none = guestTokenStore(undefined, () => 0);
    none.save('a', 1);
    expect(none.load()).toBeUndefined();
    none.clear();
    const boom = (): never => { throw new Error('denied'); };
    const bad = guestTokenStore({ getItem: boom, setItem: boom, removeItem: boom }, () => 0);
    bad.save('a', 1);
    expect(bad.load()).toBeUndefined();
    bad.clear();
  });

  it('clearGuestToken removes the key', () => {
    const { m, s } = mem();
    m.set(GUEST_TOKEN_KEY, '{}');
    clearGuestToken(s);
    expect(m.size).toBe(0);
    expect(() => { clearGuestToken(undefined); }).not.toThrow();
    expect(clearGuestToken(undefined)).toBe(false);
    expect(clearGuestToken({ removeItem: () => { throw new Error('denied'); } })).toBe(false);
  });
});
