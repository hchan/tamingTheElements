import { describe, expect, it } from 'vitest';
import { SimEventKind, type SimEvent } from '@core/index';
import { GEM_POWERUPS } from '../app/gem-powerups';
import { gemBuffView } from './gem-buff-model';
import { gemElementOfStage, gemTakenBuff, gemTakenView } from './gem-taken-view';

const ev = (o: Record<string, number>, kind: number = SimEventKind.gemTaken): SimEvent =>
  ({ tick: 5, sourceId: 0, kind, seq: 0, team: 0, gem: 0, element: 1, power: 0, x: 100, y: 200, ...o }) as SimEvent;

describe('gemTakenView', () => {
  it('maps every element kind and power to the GEM_POWERUPS id', () => {
    const names = ['fire', 'water', 'earth', 'air'] as const;
    names.forEach((el, i) => {
      for (let p = 0; p < 3; p++) {
        const v = gemTakenView(ev({ element: i + 1, power: p }));
        expect(v?.element).toBe(el);
        expect(v?.powerUpId).toBe(GEM_POWERUPS[el]?.[p]?.id);
        expect(v?.burst).toBe('pickup');
      }
    });
  });
  it('reads a fizzle (power -1) as a fizzle burst with its own aria line', () => {
    const v = gemTakenView(ev({ element: 3, power: -1 }));
    expect(v).toMatchObject({ burst: 'fizzle', powerUpId: null, element: 'earth', aria: 'Earth gem fizzled' });
  });
  it('carries team and position, and names the power in the aria line', () => {
    expect(gemTakenView(ev({ team: 1, x: 7, y: 9, power: 2 }))).toMatchObject({ team: 1, x: 7, y: 9, aria: 'Giant gained' });
  });
  it('ignores other events, void and out-of-range values', () => {
    expect(gemTakenView(ev({}, SimEventKind.gemTaken + 1))).toBeNull();
    expect(gemTakenView(ev({ element: 5 }))).toBeNull();
    expect(gemTakenView(ev({ element: 0 }))).toBeNull();
    expect(gemTakenView(ev({ power: 3 }))).toBeNull();
  });
  it('feeds the HUD buff model, and gives no buff on a fizzle', () => {
    const v = gemTakenView(ev({ power: 2 }));
    expect(v).not.toBeNull();
    const reading = v === null ? null : gemTakenBuff(v, 600, 0, true);
    expect(reading === null ? null : gemBuffView(reading)).toMatchObject({ name: 'Giant', shape: 'fire', steady: true });
    const f = gemTakenView(ev({ power: -1 }));
    expect(f === null ? 'x' : gemTakenBuff(f, 600, 0, false)).toBeNull();
  });

  it('gemElementOfStage maps 1-4 to fire, water, earth, air and anything else to undefined', () => {
    expect([1, 2, 3, 4].map(gemElementOfStage)).toEqual(['fire', 'water', 'earth', 'air']);
    for (const k of [0, 5, -1]) expect(gemElementOfStage(k), String(k)).toBeUndefined();
  });
});
