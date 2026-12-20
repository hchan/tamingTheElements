import { describe, expect, it } from 'vitest';
import { HashLog } from './hash-log';
import { MAX_HASHES_PER_PACKET } from './packet';

describe('HashLog exact behaviour', () => {
  it('add records once per tick', () => {
    const h = new HashLog();
    expect(h.add(5, 111)).toBe(true);
    expect(h.add(5, 222)).toBe(false);
    expect(h.local.get(5)).toBe(111);
    expect(h.checkpoints()).toEqual([[5, 111]]);
    expect(h.all()).toEqual([{ tick: 5, hash: 111 }]);
  });
  it('trim keeps 64, drops the oldest at 65 and sets the floor', () => {
    const h = new HashLog();
    for (let i = 0; i < 64; i++) h.add(i, i + 1000);
    h.trim();
    expect(h.local.size).toBe(64);
    expect(h.floor).toBe(0);
    h.add(64, 1064);
    h.trim();
    expect(h.local.size).toBe(64);
    expect(h.local.has(0)).toBe(false);
    expect(h.local.has(1)).toBe(true);
    expect(h.floor).toBe(1);
    expect(h.all()[0]).toEqual({ tick: 1, hash: 1001 });
  });
  it('trim drops remote hashes below the floor only', () => {
    const h = new HashLog();
    for (let i = 0; i < 65; i++) h.add(i * 2, i);
    h.remote.set(0, 9);
    h.remote.set(1, 9);
    h.remote.set(2, 9);
    h.trim();
    expect(h.floor).toBe(1);
    expect([...h.remote.keys()]).toEqual([1, 2]);
    h.trim();
    expect(h.floor).toBe(1);
  });
  it('recent returns the newest MAX_HASHES_PER_PACKET in order', () => {
    const h = new HashLog();
    const n = MAX_HASHES_PER_PACKET + 3;
    for (let i = 0; i < n; i++) h.add(i, i * 7);
    const r = h.recent();
    expect(r.length).toBe(MAX_HASHES_PER_PACKET);
    expect(r[0]).toEqual({ tick: 3, hash: 21 });
    expect(r[r.length - 1]).toEqual({ tick: n - 1, hash: (n - 1) * 7 });
  });
  it('checkpoints survive trim and cap at 4096 entries (the first ones)', () => {
    const h = new HashLog();
    for (let i = 0; i < 4100; i++) {
      h.add(i, i + 1);
      h.trim();
    }
    const c = h.checkpoints();
    expect(c.length).toBe(4096);
    expect(c[0]).toEqual([0, 1]);
    expect(c[4095]).toEqual([4095, 4096]);
    expect(h.all().length).toBe(64);
  });
});
