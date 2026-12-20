import { describe, expect, it } from 'vitest';
import { SimEventKind, type SimEvent } from '@core/index';
import { HyperCounterView, hyperLabel } from './hyper-counter-view';

const ev = (caster: number, chained?: number): SimEvent =>
  ({ tick: 1, sourceId: caster, kind: SimEventKind.superStarted, seq: 1, caster, superId: 1, ...(chained === undefined ? {} : { chained }) });

describe('HyperCounterView', () => {
  it('x2, x3 and TEAM HYPER are three distinct labels', () => {
    expect(new Set([hyperLabel([1, 2]), hyperLabel([1, 2, 1]), hyperLabel([1, 2, 3])]).size).toBe(3);
    expect(hyperLabel([1, 2, 3])).toBe('TEAM HYPER');
  });
  it('counts a chain and resets on an unchained start', () => {
    const c = new HyperCounterView();
    expect([c.onSuperStarted(ev(1), 0), c.onSuperStarted(ev(2, 1), 0), c.onSuperStarted(ev(1, 1), 0)]).toEqual([undefined, 'HYPER x2', 'HYPER x3']);
    expect(c.onSuperStarted(ev(1), 0)).toBeUndefined();
    expect(c.onSuperStarted(ev(2, 1), 0)).toBe('HYPER x2');
  });
  it('resets on round start and keeps teams apart', () => {
    const c = new HyperCounterView();
    c.onSuperStarted(ev(1), 0);
    c.onSuperStarted(ev(11), 1);
    expect(c.onSuperStarted(ev(12, 1), 1)).toBe('HYPER x2');
    c.reset();
    expect(c.onSuperStarted(ev(2, 1), 0)).toBe('HYPER x1');
  });
  it('is silent when no chained events ever arrive', () => {
    const c = new HyperCounterView();
    expect([1, 2, 3, 1].map((id) => c.onSuperStarted(ev(id), 0))).toEqual([undefined, undefined, undefined, undefined]);
  });
});
