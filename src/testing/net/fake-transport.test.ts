import { describe, expect, it } from 'vitest';
import { createFakePair, FakeNetwork, PERFECT_NET, type NetConditions } from './fake-transport';

const drain = (t: { receive(): Uint8Array | undefined }): number[] => {
  const out: number[] = [];
  for (let p = t.receive(); p !== undefined; p = t.receive()) out.push(p[0] as number);
  return out;
};

describe('FakeNetwork', () => {
  it('delivers nothing before now >= latency', () => {
    const net = new FakeNetwork(1, { ...PERFECT_NET, latency: 3 });
    net.a.send(Uint8Array.of(1));
    for (let i = 0; i < 3; i++) {
      expect(net.b.receive()).toBeUndefined();
      net.advance();
    }
    expect(Array.from(net.b.receive() ?? [])).toEqual([1]);
    expect(net.b.receive()).toBeUndefined();
  });

  it('delivers by arrival time first, then by send order', () => {
    const net = createFakePair(1, { ...PERFECT_NET, latency: 5 });
    net.a.send(Uint8Array.of(1));
    net.setConditions(PERFECT_NET);
    net.a.send(Uint8Array.of(2));
    net.a.send(Uint8Array.of(3));
    for (let i = 0; i < 5; i++) net.advance();
    // 2 and 3 arrive at t=0, 1 at t=5; equal arrival keeps send order
    expect(drain(net.b)).toEqual([2, 3, 1]);
  });

  it('keeps send order for packets with equal arrival time', () => {
    const net = createFakePair(1);
    for (let i = 0; i < 10; i++) net.a.send(Uint8Array.of(i));
    expect(drain(net.b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('gives the same drop and duplicate pattern for the same seed and sends', () => {
    const cond: NetConditions = { latency: 1, jitter: 3, loss: 0.3, duplicate: 0.3, reorder: 0.2, reorderDelay: 4 };
    const run = (seed: number): { got: number[]; dropped: number; delivered: number } => {
      const net = new FakeNetwork(seed, cond);
      for (let i = 0; i < 60; i++) net.a.send(Uint8Array.of(i));
      for (let i = 0; i < 20; i++) net.advance();
      return { got: drain(net.b), dropped: net.dropped, delivered: net.delivered };
    };
    const first = run(7);
    expect(run(7)).toEqual(first);
    expect(first.dropped).toBeGreaterThan(0);
    expect(first.got.length).toBe(first.delivered);
    expect(run(8)).not.toEqual(first);
  });

  it('cut() drops everything sent afterwards and counts it', () => {
    const net = createFakePair(1);
    net.a.send(Uint8Array.of(1));
    net.cut();
    net.a.send(Uint8Array.of(2));
    net.b.send(Uint8Array.of(3));
    expect(net.sent).toBe(3);
    expect(net.dropped).toBe(2);
    expect(drain(net.b)).toEqual([1]);
    expect(drain(net.a)).toEqual([]);
  });

  it('delivers twice with duplicate: 1', () => {
    const net = createFakePair(1, { ...PERFECT_NET, duplicate: 1 });
    net.a.send(Uint8Array.of(9));
    expect(net.delivered).toBe(2);
    expect(drain(net.b)).toEqual([9, 9]);
  });

  it('copies the data on send', () => {
    const net = createFakePair(1);
    const buf = Uint8Array.of(5, 6);
    net.a.send(buf);
    buf[0] = 99;
    expect(Array.from(net.b.receive() ?? [])).toEqual([5, 6]);
  });
});
