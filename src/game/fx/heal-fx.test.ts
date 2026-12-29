import { describe, expect, it, vi } from 'vitest';
import { SimEventKind, type SimEvent } from '@core/index';
import { rollbackPlayOnce } from '../net/withdrawn';
import { mount, state } from './defence-view-rig';
import { HEALED, HEAL_MOTES, HEAL_TICKS, HealWatch, announceHeal, drawFrozenRim, drawHeal, type HealDrawn } from './heal-fx';

const box = { cx: 100, by: 50, w: 40, h: 80 };
const fresh = (): HealDrawn => ({ pulses: 0, motes: 0, rims: 0 });
const gfx = (): never => {
  const g = { lineStyle: () => g, strokeEllipse: () => g, fillStyle: () => g, fillRect: () => g };
  return g as never;
};

describe('HealWatch', () => {
  it('a hp rise with no hit triggers exactly one cue', () => {
    const w = new HealWatch();
    expect(w.observe(1, 50, false, 1)).toBe(0); // first sight
    expect(w.observe(1, 60, false, 2)).toBe(10);
    expect(w.observe(1, 60, false, 3)).toBe(0);
  });
  it('unchanged fractional hp never reads as a heal, however often it is drawn', () => {
    const w = new HealWatch();
    for (let frame = 0; frame < 5; frame++) expect(w.observe(0, 215.37088, false, 7)).toBe(0);
    expect(w.observe(0, 215.87088, false, 8)).toBeCloseTo(0.5); // a small real heal still counts
  });
  it('a fall, or a rise on a tick with a hit, is not a heal', () => {
    const w = new HealWatch();
    w.observe(1, 50, false, 1);
    expect(w.observe(1, 40, false, 2)).toBe(0);
    expect(w.observe(1, 45, true, 3)).toBe(0);
  });
  it('forget makes the next reading a first sight', () => {
    const w = new HealWatch();
    w.observe(1, 10, false, 1);
    w.forget(1);
    expect(w.observe(1, 100, false, 2)).toBe(0);
  });
  it('the pulse runs HEAL_TICKS then ends', () => {
    const w = new HealWatch();
    w.observe(2, 10, false, 1);
    w.observe(2, 20, false, 10);
    expect(w.progress(2, 10)).toBe(0);
    expect(w.progress(2, 10 + HEAL_TICKS / 2)).toBeCloseTo(0.5);
    expect(w.progress(2, 10 + HEAL_TICKS)).toBe(-1);
  });
});

describe('HealWatch.consume', () => {
  const ev = (kind: number, target = 0): SimEvent => ({ tick: 1, seq: 0, sourceId: 0, kind: kind as SimEvent['kind'], target });
  it('a hit event on the fighter this tick blocks the heal cue; the next tick clears it', () => {
    const w = new HealWatch();
    w.read(1, 50, 1);
    w.consume([ev(SimEventKind.hitConfirmed, 1)]);
    expect(w.read(1, 60, 2)).toBe(0);
    w.consume([]);
    expect(w.read(1, 70, 3)).toBe(10);
  });
  it('a round start forgets the refill', () => {
    const w = new HealWatch();
    w.read(1, 10, 1);
    w.consume([ev(SimEventKind.roundStarted)]);
    expect(w.read(1, 100, 2)).toBe(0);
  });
});

describe('drawHeal', () => {
  it('draws motes with normal motion', () => {
    const d = fresh();
    drawHeal(gfx(), 0.5, box, false, false, d);
    expect(d.pulses).toBe(1);
    expect(d.motes).toBe(HEAL_MOTES);
  });
  it('reduced motion draws no particles, only the static ring', () => {
    const d = fresh();
    drawHeal(gfx(), 0.5, box, true, false, d);
    expect(d.pulses).toBe(1);
    expect(d.motes).toBe(0);
  });
  it('draws nothing when no pulse runs', () => {
    const d = fresh();
    drawHeal(gfx(), -1, box, false, false, d);
    expect(d.pulses).toBe(0);
  });
});

describe('drawFrozenRim', () => {
  it('draws only while held', () => {
    const d = fresh();
    drawFrozenRim(gfx(), false, box, false, d);
    drawFrozenRim(gfx(), true, box, false, d);
    expect(d.rims).toBe(1);
  });
});

describe('announceHeal', () => {
  it('says HEALED once and chimes for each team', () => {
    for (const mine of [true, false]) {
      const say = vi.fn();
      const healed = vi.fn();
      announceHeal({ audio: { audio: { healed } } }, mine, say);
      expect(say).toHaveBeenCalledTimes(1);
      expect(say).toHaveBeenCalledWith(HEALED);
      expect(healed).toHaveBeenCalledTimes(1);
      expect(healed).toHaveBeenCalledWith(mine);
    }
  });
  it('does not throw without audio or without a healed chime', () => {
    const say = vi.fn();
    expect(() => { announceHeal({}, true, say); }).not.toThrow();
    expect(() => { announceHeal({ audio: {} }, false, say); }).not.toThrow();
    expect(() => { announceHeal({ audio: { audio: {} } }, false, say); }).not.toThrow();
    expect(say).toHaveBeenCalledTimes(3);
  });
});

describe('a hit taken back by an online rollback', () => {
  it('is not called a heal, and the next real heal still is', () => {
    const m = mount();
    const target = m.chars[1] as { hp: number };
    const once = rollbackPlayOnce(m.scene, () => undefined);
    m.frame();
    const hit = { tick: 101, seq: 0, sourceId: 0, kind: SimEventKind.damage as SimEvent['kind'], target: 1 };
    m.feed(101, [...once.fresh([hit])]);
    target.hp = 80;
    m.frame();
    // The correction: no hit after all, so the health comes back.
    m.feed(102, [...once.fresh([], [hit])]);
    target.hp = 100;
    m.frame();
    expect(m.lines).toEqual([]);
    expect(state(m.scene).heals).toBe(0);
    m.feed(103);
    target.hp = 90;
    m.frame();
    m.feed(104);
    target.hp = 95;
    m.frame();
    expect(m.lines.map((l) => l.text)).toEqual(['Healed.']);
  });
});
