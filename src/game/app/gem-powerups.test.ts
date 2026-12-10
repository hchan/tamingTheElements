import { describe, expect, it } from 'vitest';
import { ELEMENTS } from '@core/index';
import { GEMS_ON, GEM_BUFF_TICKS, GEM_POWERUPS, buffRemaining, canPickGem, pickKind, unusedKinds } from './gem-powerups';

describe('gem power-ups', () => {
  it('lands dark with three unique power-ups per non-void element', () => {
    expect(GEMS_ON).toBe(false);
    const ids = new Set<string>();
    for (const e of ELEMENTS) {
      const list = GEM_POWERUPS[e];
      if (e === 'void') { expect(list).toBeUndefined(); continue; }
      expect(list).toHaveLength(3);
      for (const p of list ?? []) { expect(ids.has(p.id)).toBe(false); ids.add(p.id); }
    }
  });
  it('only a matching element picks up', () => {
    expect(canPickGem('fire', 'fire')).toBe(true);
    expect(canPickGem('water', 'fire')).toBe(false);
    expect(canPickGem('void', 'void')).toBe(false);
  });
  it('never repeats a kind and fizzles after three', () => {
    let used = 0;
    const got: number[] = [];
    for (let i = 0; i < 3; i++) {
      const k = pickKind('earth', used, () => 0);
      expect(typeof k).toBe('number');
      got.push(k as number);
      used |= 1 << (k as number);
    }
    expect([...got].sort()).toEqual([0, 1, 2]);
    expect(pickKind('earth', used, () => 0)).toBeUndefined();
    expect(unusedKinds(0b101)).toEqual([1]);
    expect(pickKind('void', 0, () => 0)).toBeUndefined();
  });
  it('drains the buff timer', () => {
    expect(buffRemaining(GEM_BUFF_TICKS, 0)).toBe(1);
    expect(buffRemaining(GEM_BUFF_TICKS, GEM_BUFF_TICKS / 2)).toBe(0.5);
    expect(buffRemaining(10, 20)).toBe(0);
  });
});
