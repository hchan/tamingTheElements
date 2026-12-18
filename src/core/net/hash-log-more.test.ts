import { describe, expect, it } from 'vitest';
import { HashLog } from './hash-log';
import { MAX_HASHES_PER_PACKET } from './packet';

describe('HashLog', () => {
  it('add records once per tick', () => {
    const h = new HashLog();
    expect(h.add(5, 111)).toBe(true);
    expect(h.add(5, 222)).toBe(false);
    expect(h.local.get(5)).toBe(111);
    expect(h.all()).toEqual([{ tick: 5, hash: 111 }]);
    expect(h.checkpoints()).toEqual([[5, 111]]);
  });

  it('starts empty with floor 0', () => {
    const h = new HashLog();
    expect(h.floor).toBe(0);
    expect(h.all()).toEqual([]);
    expect(h.recent()).toEqual([]);
    expect(h.checkpoints()).toEqual([]);
  });

  it('trim keeps exactly 64 and drops the 65th oldest', () => {
    const h = new HashLog();
    for (let i = 0; i < 64; i++) h.add(i + 10, i);
    h.trim();
    expect(h.all().length).toBe(64);
    expect(h.floor).toBe(0);
    h.add(74, 64);
    h.trim();
    expect(h.all().length).toBe(64);
    expect(h.local.has(10)).toBe(false);
    expect(h.local.has(11)).toBe(true);
    expect(h.floor).toBe(11);
  });

  it('trim drops only one entry per call', () => {
    const h = new HashLog();
    for (let i = 0; i < 67; i++) h.add(i, i);
    h.trim();
    expect(h.all().length).toBe(66);
    expect(h.floor).toBe(1);
  });

  it('dropping prunes remote hashes below the new floor only', () => {
    const h = new HashLog();
    for (let i = 0; i < 65; i++) h.add(i, i);
    h.remote.set(0, 1);
    h.remote.set(1, 2);
    h.remote.set(2, 3);
    h.trim();
    expect(h.floor).toBe(1);
    expect(h.remote.has(0)).toBe(false);
    expect(h.remote.get(1)).toBe(2);
    expect(h.remote.get(2)).toBe(3);
  });

  it('recent returns the newest packet-sized slice in order', () => {
    const h = new HashLog();
    for (let i = 0; i < MAX_HASHES_PER_PACKET + 3; i++) h.add(i * 2, i + 100);
    const r = h.recent();
    expect(r.length).toBe(MAX_HASHES_PER_PACKET);
    expect(r[0]).toEqual({ tick: 6, hash: 103 });
    expect(r[r.length - 1]).toEqual({ tick: 12, hash: 106 });
  });

  it('recent returns everything when fewer than a packet are held', () => {
    const h = new HashLog();
    h.add(1, 9);
    h.add(2, 8);
    expect(h.recent()).toEqual([
      { tick: 1, hash: 9 },
      { tick: 2, hash: 8 },
    ]);
  });

  it('checkpoints survive trimming and pair tick with hash', () => {
    const h = new HashLog();
    for (let i = 0; i < 100; i++) {
      h.add(i, i * 3);
      h.trim();
    }
    const cp = h.checkpoints();
    expect(cp.length).toBe(100);
    expect(cp[0]).toEqual([0, 0]);
    expect(cp[99]).toEqual([99, 297]);
    expect(h.all().length).toBe(64);
  });

  it('checkpoints cap at 4096 keeping the first ones', () => {
    const h = new HashLog();
    for (let i = 0; i < 4100; i++) {
      h.add(i, i + 1);
      h.trim();
    }
    const cp = h.checkpoints();
    expect(cp.length).toBe(4096);
    expect(cp[4095]).toEqual([4095, 4096]);
  });
});
