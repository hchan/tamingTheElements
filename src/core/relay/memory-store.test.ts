import { describe, expect, it } from 'vitest';
import { InMemoryStore } from './memory-store';

describe('InMemoryStore (beyond seq.test.ts)', () => {
  it('stores copies: mutating a read value or the written source does not change the store', async () => {
    const s = new InMemoryStore(() => 0);
    const src = { a: [1] };
    await s.put('k', src);
    src.a.push(2);
    const got = (await s.get('k'))?.value as { a: number[] };
    expect(got.a).toEqual([1]);
    got.a.push(3);
    expect((await s.get('k'))?.value).toEqual({ a: [1] });
  });

  it('keys filters by prefix and hides expired entries', async () => {
    let t = 0;
    const s = new InMemoryStore(() => t);
    await s.put('conn:1', 1);
    await s.put('conn:2', 2, { expiresAtMs: 5 });
    await s.put('match:1', 3);
    expect([...(await s.keys('conn:'))].sort((a, b) => (a < b ? -1 : 1))).toEqual(['conn:1', 'conn:2']);
    t = 5;
    expect(await s.keys('conn:')).toEqual(['conn:1']);
    expect(await s.keys('nope')).toEqual([]);
  });

  it('an expired key counts as absent for ifVersion absent and restarts at version 1', async () => {
    let t = 0;
    const s = new InMemoryStore(() => t);
    await s.put('k', 'a', { expiresAtMs: 5 });
    t = 6;
    expect(await s.put('k', 'b', { ifVersion: 'absent' })).toBe(true);
    expect(await s.get('k')).toEqual({ value: 'b', version: 1 });
  });

  it('a conditional write against the wrong version leaves value and version untouched', async () => {
    const s = new InMemoryStore(() => 0);
    await s.put('k', 1);
    expect(await s.put('k', 2, { ifVersion: 2 })).toBe(false);
    expect(await s.get('k')).toEqual({ value: 1, version: 1 });
  });

  it('an overwrite without expiresAtMs clears the previous TTL', async () => {
    let t = 0;
    const s = new InMemoryStore(() => t);
    await s.put('k', 1, { expiresAtMs: 5 });
    await s.put('k', 2);
    t = 100;
    expect((await s.get('k'))?.value).toBe(2);
  });

  it('delete of a missing key is a no-op and a re-created key restarts at version 1', async () => {
    const s = new InMemoryStore(() => 0);
    await expect(s.delete('none')).resolves.toBeUndefined();
    await s.put('k', 1);
    await s.put('k', 2);
    await s.delete('k');
    await s.put('k', 3);
    expect((await s.get('k'))?.version).toBe(1);
  });
});
