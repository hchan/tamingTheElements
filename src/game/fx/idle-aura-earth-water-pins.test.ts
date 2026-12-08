import { describe, expect, it } from 'vitest';
import { ELEMENT_IDLE_DEFAULTS } from '../platform/idle-look';
import type { Box } from '../views/hero-scale';
import { ELEMENT_COLORS } from './element-colors';
import { mute } from './grim-fx';
import {
  CROWN_ALPHA_MAX, IDLE_SHAPES, INNER_ALPHA_MAX, LINES, LINE_STRIDE, LineKind, PARTS, idleLines, idleParts, makeCtx, type IdleCtx, type IdlePart,
} from './idle-aura';
import { HALO_SCALE, PART_LIFT, haloAlpha } from './idle-aura-view';

/**
 * Pins the earth and water idle-aura look constants (idea earth-water-aura-owner-look-review). A failure here means the look
 * changed: update the pin on purpose, after the owner or art-director verdict recorded in that idea, never to get green.
 */
const BOX: Box = { x: 100, y: 200, w: 60, h: 100 };
/** The view's size scale for this box: clamp(h / 90, 0.5, 1.6). */
const SC = BOX.h / 90;
const ctx = (over: Partial<IdleCtx> = {}): IdleCtx => ({ ...makeCtx(), ...over });

/** Every part of `el` over a sweep of ages, frozen as copies. */
function sweep(el: 'earth' | 'water', over: Partial<IdleCtx> = {}): IdlePart[] {
  const out: IdlePart[] = [];
  for (let age = 0; age < 600; age += 3) {
    const n = idleParts(ELEMENT_IDLE_DEFAULTS[el], BOX, ctx({ age, salt: 7, ...over }), PARTS, 0);
    for (let i = 0; i < n; i++) out.push({ ...(PARTS[i] as IdlePart) });
  }
  return out;
}
const of = (ps: IdlePart[], frame: string): IdlePart[] => ps.filter((p) => p.frame === frame);
const maxOf = (ps: IdlePart[], k: 'alpha' | 'size'): number => Math.max(0, ...ps.map((p) => p[k]));

describe('earth and water idle aura constants', () => {
  it('base element colours and their muted particle tints', () => {
    expect(ELEMENT_COLORS.earth).toBe(0xc89650);
    expect(ELEMENT_COLORS.water).toBe(0x3aa0ff);
    expect(mute(ELEMENT_COLORS.water)).toBe(PIN_WATER_MUTED);
    expect(mute(ELEMENT_COLORS.earth)).toBe(PIN_EARTH_MUTED);
  });
  it('shape vocabularies', () => {
    expect(IDLE_SHAPES.earth).toEqual(['crack', 'grit', 'pebble', 'dust', 'leaf']);
    expect(IDLE_SHAPES.water).toEqual(['sheen', 'drop', 'puddle', 'ripple', 'bubble', 'mist']);
  });
  it('global alpha caps', () => {
    expect(INNER_ALPHA_MAX).toBe(0.35);
    expect(CROWN_ALPHA_MAX).toBe(0.3);
  });
  it('halo alpha: water 1.19, fire 0.65, earth a faint 0.4 ground shadow (the dust and stone motes carry the cue)', () => {
    expect(HALO_SCALE).toEqual({ earth: 0.4 / 0.7, fire: 0.93, water: 1.7 });
    expect(haloAlpha('water', 1, 1, 1, false)).toBeCloseTo(1.19, 9);
    expect(haloAlpha('fire', 1, 1, 1, false)).toBeCloseTo(0.651, 9);
    expect(haloAlpha('earth', 1, 1, 1, false)).toBeCloseTo(0.4, 9);
  });
  it('earth part colours and size caps', () => {
    const ps = sweep('earth');
    for (const f of ['grit', 'pebble']) {
      expect(of(ps, f).length, f).toBeGreaterThan(0);
      expect(new Set(of(ps, f).map((p) => p.color)), f).toEqual(new Set([PIN_EARTH_MUTED]));
    }
    expect(maxOf(of(ps, 'grit'), 'size')).toBeCloseTo(2 * SC + 1, 9);
    expect(maxOf(of(ps, 'pebble'), 'size')).toBeCloseTo(3 * SC + 2, 9);
  });
  it('earth part alpha peaks (the head-zone and inner caps can only shrink them)', () => {
    const ps = sweep('earth');
    expect(maxOf(of(ps, 'grit'), 'alpha')).toBeLessThanOrEqual(0.5 + 1e-6);
    expect(maxOf(of(ps, 'pebble'), 'alpha')).toBeLessThanOrEqual(0.55 + 1e-6);
    expect(maxOf(of(ps, 'dust'), 'alpha')).toBeLessThanOrEqual(0.3 + 1e-6);
  });
  it('water parts use the muted water tint and size caps', () => {
    const ps = sweep('water');
    const w = mute(ELEMENT_COLORS.water);
    for (const f of ['drop', 'puddle']) {
      expect(of(ps, f).length, f).toBeGreaterThan(0);
      expect(new Set(of(ps, f).map((p) => p.color)), f).toEqual(new Set([w]));
    }
    expect(maxOf(of(ps, 'drop'), 'size')).toBeCloseTo(2 * SC + 1, 9);
    expect(maxOf(of(ps, 'puddle'), 'size')).toBeCloseTo(BOX.w * 0.9, 9);
    expect(maxOf(of(ps, 'drop'), 'alpha')).toBeLessThanOrEqual(0.5 + 1e-6);
    expect(maxOf(of(ps, 'puddle'), 'alpha')).toBeLessThanOrEqual(0.18 + 1e-6);
    expect(maxOf(of(ps, 'ripple'), 'alpha')).toBeLessThanOrEqual(0.3 + 1e-6);
  });
  it('earth crack (with forks) line alpha cap, no water sheen streak', () => {
    let crack = 0;
    let sheen = 0;
    let forks = 0;
    for (let age = 0; age < 600; age += 3) {
      for (const el of ['earth', 'water'] as const) {
        const n = idleLines(ELEMENT_IDLE_DEFAULTS[el], BOX, ctx({ age, salt: 7 }), LINES, 0);
        for (let i = 0; i < n; i++) {
          const a = LINES[i * LINE_STRIDE + 4] as number;
          const kind = LINES[i * LINE_STRIDE + 5];
          if (kind === LineKind.crack) {
            crack = Math.max(crack, a);
            if (age === 60) forks++;
          }
          if (kind === LineKind.sheen) sheen = Math.max(sheen, a);
        }
      }
    }
    expect(crack).toBeGreaterThan(0);
    expect(crack).toBeLessThanOrEqual(0.38 * ELEMENT_IDLE_DEFAULTS.earth.amount + 1e-6);
    // Water no longer draws the vertical sheen streak; earth cracks have 6 trunk segments plus 3 forks.
    expect(sheen).toBe(0);
    expect(forks).toBe(9);
  });
});

describe('part lift (idle-aura-readable)', () => {
  it('lifts the small earth, water and fire parts, only for frames that exist', () => {
    const all = new Set(Object.values(IDLE_SHAPES).flat());
    for (const [f, l] of Object.entries(PART_LIFT)) {
      expect(all.has(f), f).toBe(true);
      expect(l.size).toBeGreaterThanOrEqual(1);
      expect(l.alpha).toBeGreaterThanOrEqual(1);
    }
    expect(Object.keys(PART_LIFT)).toEqual(expect.arrayContaining(['grit', 'pebble', 'dust', 'drop', 'bubble', 'ember', 'flame']));
  });
});

const PIN_WATER_MUTED = 0x5089be;
const PIN_EARTH_MUTED = 0xa58962;
