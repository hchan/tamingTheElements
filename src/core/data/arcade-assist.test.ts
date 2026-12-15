import { describe, expect, it } from 'vitest';
import { ALL_ABILITIES } from './abilities-all';
import {
  ASSIST_AI_RANGE_PX,
  ASSIST_COOLDOWN_TICKS,
  ASSIST_DAMAGE_TAKEN_PM,
  ASSIST_ENABLED,
  ASSIST_ENTRY_TICKS,
  ASSIST_OFFSET_PX,
  ASSIST_TABLE,
  ASSIST_VARIANTS,
  assistRowFor,
} from './arcade-assist';
import { CHARACTERS } from './characters';

describe('assist table (dark data)', () => {
  it('is off by default', () => {
    expect(ASSIST_ENABLED).toBe(false);
  });

  it('has exactly one row for each of the 24 playable heroes', () => {
    const playable = CHARACTERS.filter((c) => c.element !== 'void').map((c) => c.id as string);
    expect(playable).toHaveLength(24);
    expect(ASSIST_TABLE.map((r) => r.hero)).toEqual(playable);
  });

  it('keeps sane integer values', () => {
    expect(Number.isInteger(ASSIST_COOLDOWN_TICKS)).toBe(true);
    expect(ASSIST_DAMAGE_TAKEN_PM).toBeGreaterThan(1000);
    for (const r of ASSIST_TABLE) {
      expect(Number.isInteger(r.stayTicks) && r.stayTicks > 0).toBe(true);
      const hero = CHARACTERS.find((c) => (c.id as string) === r.hero);
      expect(hero?.abilities.length).toBeGreaterThan(r.ability);
    }
  });
});

describe('assist variants (dark data)', () => {
  const def = (hero: string, slot: number) => {
    const id = CHARACTERS.find((c) => (c.id as string) === hero)?.abilities[slot];
    return ALL_ABILITIES.find((a) => a.id === id);
  };

  it('alpha is the old ASSIST_TABLE row', () => {
    for (const r of ASSIST_TABLE) expect(assistRowFor(r.hero)).toBe(r);
  });

  it('gives each hero 2 or 3 variants with integer fields', () => {
    expect(ASSIST_VARIANTS.size).toBe(24);
    for (const [hero, rows] of ASSIST_VARIANTS) {
      expect(rows.length === 2 || rows.length === 3).toBe(true);
      expect(rows[1]?.ability).toBe(rows[0]?.ability === 0 ? 1 : 0);
      for (const r of rows) {
        expect(r.hero).toBe(hero);
        expect(Number.isInteger(r.stayTicks) && r.stayTicks > 0).toBe(true);
      }
    }
    expect(assistRowFor('pax', 3)).toBeUndefined();
    expect(assistRowFor('nobody')).toBeUndefined();
  });

  it('derives beta and gamma kinds from the cast path; gamma needs a projectile slot', () => {
    for (const [hero, rows] of ASSIST_VARIANTS) {
      rows.slice(1).forEach((r, i) => {
        const d = def(hero, r.ability);
        const projectile = d !== undefined && (d.kind === 'range' || d.kind === 'omni') && (d.speed ?? 0) > 0;
        if (i === 1) {
          expect(r.kind).toBe('antiAir');
          expect(projectile).toBe(true);
          expect(rows[0]?.kind).not.toBe('antiAir');
        } else {
          expect(r.kind).toBe(d?.kind === 'heal' ? 'heal' : projectile ? 'projectile' : 'pressure');
        }
      });
    }
  });

  it('has integer timing constants', () => {
    expect([ASSIST_ENTRY_TICKS, ASSIST_OFFSET_PX, ASSIST_AI_RANGE_PX].every(Number.isInteger)).toBe(true);
    expect(ASSIST_ENTRY_TICKS).toBe(12);
    expect(ASSIST_OFFSET_PX).toBe(96);
  });
});
