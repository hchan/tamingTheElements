import { describe, expect, it } from 'vitest';
import { HashLog } from './hash-log';

describe('HashLog audit 1218w', () => {
  it('add rejects duplicates and recent returns the newest 4 in order', () => {
    const h = new HashLog();
    for (let i = 0; i < 6; i++) expect(h.add(i * 10, i + 100)).toBe(true);
    expect(h.add(10, 1)).toBe(false);
    expect(h.local.get(10)).toBe(101);
    expect(h.recent()).toEqual([20, 30, 40, 50].map((t) => ({ tick: t, hash: t / 10 + 100 })));
    expect(h.all().length).toBe(6);
    expect(h.checkpoints().length).toBe(6);
    expect(h.checkpoints()[1]).toEqual([10, 101]);
  });
  it('trim keeps 64 and drops the 65th, raising floor and pruning remote', () => {
    const h = new HashLog();
    for (let i = 0; i < 64; i++) h.add(i, i);
    h.remote.set(0, 1);
    h.remote.set(1, 1);
    h.trim();
    expect(h.local.size).toBe(64);
    expect(h.floor).toBe(0);
    h.add(64, 64);
    h.trim();
    expect(h.local.size).toBe(64);
    expect(h.local.has(0)).toBe(false);
    expect(h.floor).toBe(1);
    expect(h.remote.has(0)).toBe(false);
    expect(h.remote.has(1)).toBe(true);
    expect(h.checkpoints().length).toBe(65);
  });
  it('checkpoint log caps at 4096 entries, keeping the first', () => {
    const h = new HashLog();
    for (let i = 0; i < 4100; i++) {
      h.add(i, i);
      h.trim();
    }
    const c = h.checkpoints();
    expect(c.length).toBe(4096);
    expect(c[4095]).toEqual([4095, 4095]);
  });
});
