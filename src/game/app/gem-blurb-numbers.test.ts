import { describe, expect, it } from 'vitest';
import { DOUBLE_PM, GEM_POWERUPS, GIANT_HURTBOX_CAP_PM, GIANT_SCALE_PM, SKIN_PM, TAILWIND_PM } from './gem-powerups';
import { GEM_POWERUPS as GUIDE_POWERUPS } from '../platform/gem-guide-info';

const pct = (pm: number): string => String(Math.abs(pm - 1000) / 10);

function blurbOf(table: Readonly<Record<string, readonly { id: string; blurb: string }[] | undefined>>, id: string): string {
  for (const list of Object.values(table)) {
    const hit = list?.find((p) => p.id === id);
    if (hit !== undefined) return hit.blurb;
  }
  throw new Error(`no power-up ${id}`);
}

const tables = { app: GEM_POWERUPS as Readonly<Record<string, readonly { id: string; blurb: string }[] | undefined>>, guide: GUIDE_POWERUPS };

describe.each(Object.entries(tables))('gem blurb numbers (%s copy) match the sim', (_name, table) => {
  it('Stone skin states the real damage cut', () => {
    expect(blurbOf(table, 'earth-skin')).toContain(`${pct(SKIN_PM)} percent less damage`);
  });
  it('Tailwind states the real speed gain', () => {
    expect(blurbOf(table, 'air-tailwind')).toContain(`${pct(TAILWIND_PM)} percent faster`);
  });
  it('Giant states the real strength and size', () => {
    const b = blurbOf(table, 'fire-giant');
    expect(b).toContain(`${pct(GIANT_SCALE_PM)} percent harder`);
    expect(b).toContain(`${pct(GIANT_HURTBOX_CAP_PM)} percent bigger`);
  });
  it('Double missile states the real boost', () => {
    expect(blurbOf(table, 'fire-double')).toContain(`${pct(DOUBLE_PM)} percent bigger`);
  });
  it('no blurb says twice or double', () => {
    for (const list of Object.values(table)) for (const p of list ?? []) expect(p.blurb).not.toMatch(/twice|double/i);
  });
});
