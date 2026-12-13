import { describe, expect, it } from 'vitest';
import { ELEMENTAL_READY_TICKS, ReloadChime } from './arcade-cues';

const ready = (e: number): number => ELEMENTAL_READY_TICKS[e] ?? 0;

describe('ReloadChime', () => {
  it('is not due before it is armed', () => {
    expect(new ReloadChime().due(1e9)).toBe(false);
  });

  it('is due once the element cooldown has passed, and only once', () => {
    const c = new ReloadChime();
    c.arm(1, 1000);
    const at = 1000 + ready(1);
    expect(c.due(at - 1)).toBe(false);
    expect(c.due(at)).toBe(true);
    expect(c.due(at + 1)).toBe(false);
  });

  it('arms nothing for an unknown element or element 0', () => {
    const c = new ReloadChime();
    c.arm(99, 0);
    expect(c.due(1e9)).toBe(false);
    c.arm(0, 0);
    expect(c.due(1e9)).toBe(false);
  });

  it('reset forgets a pending chime', () => {
    const c = new ReloadChime();
    c.arm(2, 0);
    c.reset();
    expect(c.due(1e9)).toBe(false);
  });

  it('re-arming replaces the previous time', () => {
    const c = new ReloadChime();
    c.arm(1, 50000);
    c.arm(2, 100);
    expect(c.due(100 + ready(2) - 1)).toBe(false);
    expect(c.due(100 + ready(2))).toBe(true);
  });

  it('is due exactly 1750 ticks after an element 1 cast', () => {
    const r = new ReloadChime();
    r.arm(1, 100);
    expect(r.due(100 + 1749)).toBe(false);
    expect(r.due(100 + 1750)).toBe(true);
  });

  it('has a cooldown for every element 1-4 and none for 0', () => {
    expect(ELEMENTAL_READY_TICKS[0]).toBe(0);
    for (const ticks of [...ELEMENTAL_READY_TICKS].slice(1)) expect(ticks).toBeGreaterThan(0);
  });
});
