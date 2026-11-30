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
      expect(look[n], n).toBeDefined();
      expect(aura[n], n).toBe(look[n]);
    }
  });
});
