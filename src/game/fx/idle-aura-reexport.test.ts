import { describe, expect, it } from 'vitest';
import * as aura from './idle-aura';
import * as look from './idle-aura-look';

describe('idle-aura re-exports', () => {
  it('every public look helper is the same binding from idle-aura', () => {
    const names = [
      'IDLE_SHAPES', 'IDLE_LINE_SHAPES', 'IDLE_FRAMES', 'LineKind', 'LINE_STRIDE', 'TIER_CAPS', 'MAX_PARTS_TOTAL', 'MAX_SEGS_TOTAL',
      'HIGH_CONTRAST_PARTS', 'INNER_ALPHA_MAX', 'CROWN_ALPHA_MAX', 'BOX_MARGIN', 'makeParts', 'PARTS', 'LINES', 'makeCtx', 'wallFade',
    ] as const;
    for (const n of names) {
      expect(look[n], n).not.toBeUndefined();
      expect(aura[n], n).toBe(look[n]);
    }
  });

  it('re-exports carry the real values, not undefined twins', () => {
    expect(aura.LINE_STRIDE).toBe(6);
    expect(aura.LineKind).toEqual({ arc: 1, crack: 2, sheen: 3, sonar: 4 });
    expect(Object.keys(aura.IDLE_SHAPES)).toEqual(['fire', 'air', 'earth', 'water', 'void']);
    expect(aura.IDLE_SHAPES.void).toEqual(['diamond', 'glint']);
    expect(aura.IDLE_LINE_SHAPES).toEqual(['arc', 'sonar', 'crack', 'sheen']);
    expect(aura.IDLE_FRAMES).not.toContain('arc');
    expect(aura.IDLE_FRAMES).toContain('flame');
    expect(typeof aura.makeParts).toBe('function');
    expect(typeof aura.wallFade).toBe('function');
  });
});
