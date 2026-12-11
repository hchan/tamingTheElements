import { describe, expect, it } from 'vitest';
import { TICK_MS } from '@core/menu-index';
import { GEM_BUFF_TICKS } from '../app/gem-powerups';
import { gemBuffView, type GemBuffReading } from './gem-buff-model';

const secs = (ticksLeft: number): string => String(Math.ceil((ticksLeft * TICK_MS) / 1000));
const r = (o: Partial<GemBuffReading>): GemBuffReading => ({ powerUpId: 'fire-giant', untilTick: GEM_BUFF_TICKS, nowTick: 0, reducedMotion: false, ...o });

describe('gemBuffView', () => {
  it('drains from full at 0, half at 300, null at 600 ticks', () => {
    expect(gemBuffView(r({ nowTick: 0 }))?.fill).toBe(1);
    expect(gemBuffView(r({ nowTick: 300 }))?.fill).toBe(0.5);
    expect(gemBuffView(r({ nowTick: 600 }))).toBeNull();
  });
  it('reads the shape key from the element prefix', () => {
    expect(gemBuffView(r({}))?.shape).toBe('fire');
    expect(gemBuffView(r({ powerUpId: 'water-bubble' }))?.shape).toBe('water');
    expect(gemBuffView(r({ powerUpId: 'earth-skin' }))?.shape).toBe('earth');
    expect(gemBuffView(r({ powerUpId: 'air-gust' }))?.shape).toBe('air');
  });
  it('builds the screen-reader line with seconds rounded up', () => {
    expect(gemBuffView(r({ nowTick: 0 }))?.aria).toBe(`Giant, ${secs(GEM_BUFF_TICKS)} s left`);
    expect(gemBuffView(r({ nowTick: 250 }))?.aria).toBe(`Giant, ${secs(GEM_BUFF_TICKS - 250)} s left`);
    expect(gemBuffView(r({ nowTick: 599 }))?.aria).toBe(`Giant, ${secs(GEM_BUFF_TICKS - 599)} s left`);
  });
  it('flags a steady glow under reduced motion', () => {
    expect(gemBuffView(r({ reducedMotion: true }))?.steady).toBe(true);
    expect(gemBuffView(r({}))?.steady).toBe(false);
  });
  it('returns null for unknown or void kinds', () => {
    expect(gemBuffView(r({ powerUpId: 'void-x' }))).toBeNull();
    expect(gemBuffView(r({ powerUpId: 'fire-nope' }))).toBeNull();
    expect(gemBuffView(r({ powerUpId: '' }))).toBeNull();
  });
});
