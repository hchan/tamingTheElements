import { describe, expect, it } from 'vitest';
import { ARCADE_SLOT_TABLE, type RenderActionBar } from '@core/index';
import viewSrc from './action-bar-view.ts?raw';
import { buildSlots, mirrorSlots } from './action-bar';
import { GROUP_ORDER, GROUP_TITLE, groupOf, groupSlots, readoutTop } from './bar-groups';

const slot = { sprite: 'x', readyTick: 0, cooldownTicks: 10 };
const bar: RenderActionBar = {
  tick: 5, abilities: [slot, slot], capture: undefined, swaps: [{ sprite: 'a', dead: false }, { sprite: 'b', dead: false }],
  swapReadyTick: 0, swapCooldownTicks: 50, trap: { readyTick: 0, cooldownTicks: 500, count: 0, max: 2 },
  elemental: { name: 'Ember', kind: 1, readyTick: 0, cooldownTicks: 1750, activeUntil: 0 },
};
const arcade = { meter: 0, weatherCharge: 0, guard: 1000, guarding: false, dashIn: 0, chargeIn: -1, cleanseIn: 0, keepCharge: false };

describe('grouped action bar prototype', () => {
  it('is the layout ActionBarView uses with no ff flag, and every flat-bar slot appears exactly once', () => {
    const src = viewSrc;
    expect(src).toContain("from './bar-groups'");
    expect(src).not.toMatch(/barGroups|arrange/);
    const flat = buildSlots(bar, undefined, arcade);
    const g = groupSlots(flat);
    const key = (s: { kind: string; cmd?: unknown; label: string }): string => `${s.kind}|${JSON.stringify(s.cmd)}|${s.label}`;
    expect(g.slots.map(key).sort()).toEqual(flat.map(key).sort());
    expect(new Set(g.slots.map(key)).size).toBe(flat.length);
  });

  it('puts hero slots first, then common, then team, keeping every box and its sim fields', () => {
    const flat = buildSlots(bar, undefined, arcade);
    const g = groupSlots(flat);
    expect(g.slots).toHaveLength(flat.length);
    const rank = (s: { kind: Parameters<typeof groupOf>[0] }): number => ['hero', 'common', 'team'].indexOf(groupOf(s.kind));
    const ranks = g.slots.map(rank);
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    expect(g.slots.slice(0, 3).map((s) => s.kind)).toEqual(['ability', 'ability', 'trap']);
    for (const s of g.slots) {
      const orig = flat.find((f) => f.kind === s.kind && f.cmd === s.cmd && f.label === s.label && f.icon === s.icon);
      expect(orig?.progress).toBe(s.progress);
      expect(orig?.touch).toBe(s.touch);
    }
    expect(g.headers.map((h) => h.text)).toEqual(['HERO', 'COMMON', 'TEAM']);
  });

  it('never overlaps boxes and stays inside the 1280 px width, wrapping upward', () => {
    for (const k of [undefined, 0.5, 0.3]) {
      const g = groupSlots(buildSlots(bar, undefined, arcade, k), k);
      for (const s of g.slots) {
        expect(s.x).toBeGreaterThanOrEqual(0);
        expect(s.x + s.size).toBeLessThanOrEqual(1280);
        expect(s.y + s.size).toBeLessThanOrEqual(720);
      }
      for (const a of g.slots) {
        for (const b of g.slots) {
          if (a === b) continue;
          expect(a.x + a.size <= b.x || b.x + b.size <= a.x || a.y + a.size <= b.y || b.y + b.size <= a.y).toBe(true);
        }
      }
      expect(g.top).toBeLessThan(640);
    }
  });
});

describe('local two-player readout row', () => {
  it('sits wholly above the group headers, with room for a ready Super glow, at any window scale', () => {
    for (const k of [undefined, 1.5, 1, 0.75, 0.47, 0.3]) {
      const flat = buildSlots(bar, undefined, arcade, k);
      const main = groupSlots(flat, k);
      const readout = mirrorSlots(flat, readoutTop(k));
      const bottom = Math.max(...readout.map((s) => s.y + s.size));
      expect(main.headers.length, String(k)).toBeGreaterThan(0);
      for (const h of main.headers) expect(h.y - bottom, `${String(k)} ${h.text}`).toBeGreaterThanOrEqual(8);
      for (const s of main.slots) expect(s.y, String(k)).toBeGreaterThan(bottom);
    }
  });

  it('is the row ActionBarView gives Player 2', () => {
    expect(viewSrc).toContain('mirrorSlots(built, readoutTop(');
    expect(readoutTop()).toBe(565);
  });
});

describe('bar slot table parity', () => {
  it('groupOf matches the frozen slot table for every kind', () => {
    for (const row of ARCADE_SLOT_TABLE) expect(groupOf(row.kind), row.kind).toBe(row.group);
  });
});

describe('bar groups read the slot table', () => {
  /** The literal grouping the bar carried before it read ARCADE_SLOT_TABLE (S3b). */
  const OLD_ORDER = ['hero', 'common', 'team'];
  const OLD_GROUP: Record<string, string> = {
    ability: 'hero', trap: 'hero', guard: 'common', elemental: 'common', cleanse: 'common', weather: 'common',
    capture: 'team', swap: 'team', charge: 'team', dash: 'team', super: 'team', run: 'team',
  };

  it('derives exactly the previous literal groups and order', () => {
    expect([...GROUP_ORDER]).toEqual(OLD_ORDER);
    expect(Object.fromEntries(ARCADE_SLOT_TABLE.map((r) => [r.kind, groupOf(r.kind)]))).toEqual(OLD_GROUP);
    expect(GROUP_TITLE).toEqual({ hero: 'HERO', common: 'COMMON', team: 'TEAM' });
  });

  it('lays out the same boxes as the previous literal grouping', () => {
    const flat = buildSlots(bar, undefined, arcade);
    const expected = OLD_ORDER.flatMap((g) => flat.map((s) => s.kind).filter((k) => OLD_GROUP[k] === g));
    expect(groupSlots(flat).slots.map((s) => s.kind)).toEqual(expected);
  });
});
