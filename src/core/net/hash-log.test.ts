import { describe, expect, it } from 'vitest';
import { HashLog } from './hash-log';
import { MAX_HASHES_PER_PACKET } from './packet';

describe('HashLog', () => {
  it('add records a checkpoint once and refuses a duplicate tick', () => {
    const h = new HashLog();
    expect(h.add(10, 111)).toBe(true);
    expect(h.add(10, 222)).toBe(false);
    expect(h.local.get(10)).toBe(111);
    expect(h.all()).toEqual([{ tick: 10, hash: 111 }]);
    expect(h.checkpoints()).toEqual([[10, 111]]);
  });

  it('recent returns only the newest MAX_HASHES_PER_PACKET in order', () => {
    const h = new HashLog();
    for (let i = 0; i < MAX_HASHES_PER_PACKET + 3; i++) h.add(i * 10, i);
    const r = h.recent();
    expect(r).toHaveLength(MAX_HASHES_PER_PACKET);
    expect(r[0]).toEqual({ tick: 30, hash: 3 });
    expect(r[r.length - 1]).toEqual({ tick: (MAX_HASHES_PER_PACKET + 2) * 10, hash: MAX_HASHES_PER_PACKET + 2 });
  });

  it('trim keeps 64 local hashes, raises the floor and drops stale remote hashes', () => {
    const h = new HashLog();
    for (let i = 0; i < 65; i++) h.add(i, i + 1000);
    h.remote.set(0, 5);
    h.remote.set(1, 6);
    h.trim();
    expect(h.local.size).toBe(64);
    expect(h.local.has(0)).toBe(false);
    expect(h.floor).toBe(1);
    expect(h.remote.has(0)).toBe(false);
    expect(h.remote.get(1)).toBe(6);
    h.trim(); // exactly 64 held: nothing more is dropped
    expect(h.local.size).toBe(64);
    expect(h.floor).toBe(1);
  });

  it('checkpoints outlive trim (the full run stays readable)', () => {
    const h = new HashLog();
    for (let i = 0; i < 70; i++) {
      h.add(i, i);
      h.trim();
    }
    expect(h.all()).toHaveLength(64);
    expect(h.checkpoints()).toHaveLength(70);
    expect(h.checkpoints()[0]).toEqual([0, 0]);
  });

  it('checkpoints stop growing at 4096 entries', () => {
    const h = new HashLog();
    for (let i = 0; i < 4100; i++) {
      h.add(i, i);
      h.trim();
    }
    expect(h.checkpoints()).toHaveLength(4096);
    expect(h.checkpoints()[4095]).toEqual([4095, 4095]);
  });
});
