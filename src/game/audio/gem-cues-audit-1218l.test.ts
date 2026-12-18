import { describe, expect, it } from 'vitest';
import { FIZZLE, PICKUP, gemCue } from './gem-cues';
import { NOISE } from './white-noise';

describe('gem-cues audit 1218l', () => {
  it('picks the table by kind and element, none for void', () => {
    for (const el of ['fire', 'water', 'earth', 'air'] as const) {
      expect(gemCue(el, 'pickup')).toBe(PICKUP[el]);
      expect(gemCue(el, 'fizzle')).toBe(FIZZLE[el]);
      expect(PICKUP[el]).not.toBe(FIZZLE[el]);
    }
    expect(gemCue('void' as never, 'pickup')).toBeUndefined();
    expect(gemCue('void' as never, 'fizzle')).toBeUndefined();
  });
  it('pins every pickup and fizzle layer', () => {
    expect(PICKUP).toEqual({
      fire: { layers: [[NOISE, 600, 2400, 180, 0.3], [3, 330, 660, 200, 0.14, 40]] },
      water: { layers: [[0, 1320, 1760, 150, 0.2], [0, 1760, 2349, 200, 0.14, 80]] },
      earth: { layers: [[0, 130, 98, 200, 0.5], [2, 196, 392, 160, 0.14, 50]] },
      air: { layers: [[NOISE, 1400, 3600, 180, 0.26], [1, 988, 1480, 160, 0.12, 60]] },
    });
    expect(FIZZLE).toEqual({
      fire: { layers: [[NOISE, 2400, 400, 260, 0.26], [3, 440, 110, 240, 0.1]] },
      water: { layers: [[0, 1760, 660, 280, 0.18], [0, 1320, 440, 260, 0.12, 90]] },
      earth: { layers: [[0, 98, 49, 300, 0.45], [NOISE, 700, 150, 180, 0.2, 30]] },
      air: { layers: [[NOISE, 3200, 800, 300, 0.22], [1, 1480, 520, 220, 0.1, 40]] },
    });
  });
});
