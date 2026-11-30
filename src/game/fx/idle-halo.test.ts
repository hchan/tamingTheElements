import { describe, expect, it } from 'vitest';
import { ELEMENT_IDLE_DEFAULTS } from '../platform/idle-look';
import type { Box } from '../views/hero-scale';
import { PARTS, idleParts, makeCtx } from './idle-aura';
import { haloStyle } from './idle-halo';

const BOX: Box = { x: 100, y: 200, w: 60, h: 100 };
const lum = (c: number): number => ((c >> 16) & 255) + ((c >> 8) & 255) + (c & 255);

describe('idle halo style (IA9)', () => {
  it('fire glows additively in the upper body', () => {
    const f = haloStyle('fire');
    expect(f.add).toBe(true);
    expect(f.cy).toBeLessThan(0.7);
  });

  it('earth is a dimmer normal-blend pall, wide and flat, in the bottom 15 percent', () => {
    const e = haloStyle('earth');
    expect(e.add).toBe(false);
    expect(e.cy).toBeGreaterThanOrEqual(0.85);
    expect(e.w).toBeGreaterThan(e.h);
    expect(lum(e.color)).toBeLessThan(lum(haloStyle('fire').color) * 0.9);
  });

  it('unknown elements fall back to a glow', () => {
    expect(haloStyle('nope').add).toBe(true);
  });

  it('earth emits no additive parts; fire parts are all additive', () => {
    for (let age = 0; age < 300; age += 17) {
      const c = { ...makeCtx(), age, salt: age };
      let n = idleParts(ELEMENT_IDLE_DEFAULTS.earth, BOX, c, PARTS, 0);
      for (let i = 0; i < n; i++) expect(PARTS[i]?.add, 'earth part ' + String(i)).toBe(false);
      n = idleParts(ELEMENT_IDLE_DEFAULTS.fire, BOX, c, PARTS, 0);
      for (let i = 0; i < n; i++) {
        const p = PARTS[i];
        if (p && ['flame', 'ember'].includes(p.frame)) expect(p.add, p.frame).toBe(true);
      }
    }
  });
});
