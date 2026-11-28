import { describe, expect, it } from 'vitest';
import { BEATS } from '@core/menu-index';
import { WHEEL_ORDER, wheelArrows } from './guide-data';
import { slotRole } from './team-stack';

describe('slotRole', () => {
  it('names slot 0 the Starter and every later slot a Tag', () => {
    expect(slotRole(0)).toBe('Starter');
    expect(slotRole(1)).toBe('Tag');
    expect(slotRole(2)).toBe('Tag');
  });
});

describe('WHEEL_ORDER', () => {
  it('lists each of the four wheel elements once', () => {
    expect(new Set(WHEEL_ORDER).size).toBe(4);
    expect([...WHEEL_ORDER].sort()).toEqual(['air', 'earth', 'fire', 'water']);
  });

  it('drives wheelArrows: arrows follow WHEEL_ORDER and BEATS', () => {
    const arrows = wheelArrows();
    expect(arrows.map((a) => a.from)).toEqual(WHEEL_ORDER.filter((e) => BEATS[e] !== undefined));
    for (const a of arrows) expect(BEATS[a.from]).toBe(a.to);
  });
});
