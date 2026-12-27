import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { MagicOrbsView, ORB_Y, ORB_RADIUS, orbRect, orbY, orbX, orbsWord, ORB_GAP } from './magic-orbs-view';
import { CHIP_FONT, CHIP_GAP, CHIP_MAX, CHIP_Y, CHIP_W } from './status-icons';
import { slimBar } from './slim-hud';
import { magicSeen, needsOrbsNote } from './magic-orbs';
import { bar, arc } from './action-bar-testkit';
import { ORB_RECTS_KEY } from './orb-clear';
import { CUT_BAND_KEY } from './cut-numbers';
import { buildSlots, DEFAULT_KEY_LABELS } from './action-bar';

describe('action bar dims what the pool cannot pay', () => {
  const el = { name: 'Ember', kind: 1, readyTick: 0, cooldownTicks: 100, activeUntil: 0 };
  const pick = (magic: number | undefined, kind: string) =>
    buildSlots(bar({ elemental: el }), DEFAULT_KEY_LABELS, arc(magic === undefined ? {} : { magic })).find((s) => s.kind === kind);
  it('1 orb: Cleanse ready, Element dimmed with a Needs note', () => {
    expect(pick(1000, 'cleanse')?.disabled).toBe(false);
    expect(pick(1000, 'elemental')?.disabled).toBe(false); // Ember costs 1 orb since magic-ember-retune-1223
    expect(pick(999, 'elemental')).toMatchObject({ disabled: true, note: 'Needs 1 orb' });
  });
  it('0 orbs dims Cleanse; flag off (no magic field) dims nothing', () => {
    expect(pick(0, 'cleanse')).toMatchObject({ disabled: true, note: 'Needs 1 orb' });
    expect(pick(undefined, 'cleanse')?.disabled).toBe(false);
    expect(pick(undefined, 'elemental')?.disabled).toBe(false);
    expect(pick(2000, 'elemental')?.disabled).toBe(false);
  });
});

describe('a locked box counts down before it asks for orbs', () => {
  const el = { name: 'Ember', kind: 1, readyTick: 200, cooldownTicks: 100, activeUntil: 0 };
  const pick = (kind: string, e = el, cleanseIn = 100) =>
    buildSlots(bar({ elemental: e }), DEFAULT_KEY_LABELS, arc({ magic: 0, cleanseIn, cleanseTicks: 100 })).find((s) => s.kind === kind);
  it('shows the countdown while the spell is locked', () => {
    expect(pick('elemental')).toMatchObject({ disabled: false, note: 'Ember 2s' });
    expect(pick('elemental')?.progress).toBeLessThan(0.05); // the sweep is drawn
    expect(pick('cleanse')).toMatchObject({ disabled: false, note: 'Cleanse 2s', progress: 0 });
  });
  it('keeps the "on" word while the buff runs', () => {
    expect(pick('elemental', { ...el, activeUntil: 150 })).toMatchObject({ disabled: false, note: 'Ember on' });
  });
  it('asks for the orbs once the lock is over', () => {
    expect(pick('elemental', { ...el, readyTick: 100 })).toMatchObject({ disabled: true, note: 'Needs 1 orb' });
    expect(pick('cleanse', el, 0)).toMatchObject({ disabled: true, note: 'Needs 1 orb' });
  });
});

describe('magic orbs wiring', () => {
  it('needs note only when the pool cannot pay', () => {
    expect(needsOrbsNote(2, 1999)).toBe('Needs 2 orbs');
    expect(needsOrbsNote(2, 2000)).toBeUndefined();
    expect(needsOrbsNote(1, 0)).toBe('Needs 1 orb');
  });
  it('flag off (magic stays 0,0) is never shown; once seen it latches', () => {
    expect(magicSeen(false, [0, 0])).toBe(false);
    expect(magicSeen(false, [0, 5])).toBe(true);
    expect(magicSeen(true, [0, 0])).toBe(true);
  });
  it('orbs grow away from each bar end and have a count word', () => {
    expect(orbX(0, 1) - orbX(0, 0)).toBe(ORB_GAP);
    expect(orbX(1, 0) - orbX(1, 1)).toBe(ORB_GAP);
    expect(orbsWord(1)).toBe('1 orb');
    expect(orbsWord(3)).toBe('3 orbs');
  });
});

interface Counts { gfx: number; text: number; destroyed: number }
type Call = readonly [string, ...unknown[]];
function stubScene(c: Counts, log: Call[] = [], reg = new Map<string, unknown>()): Phaser.Scene {
  const chain = (): unknown => {
    const o: Record<string, unknown> = { text: '' };
    for (const m of ['setDepth', 'setOrigin', 'setColor', 'setVisible', 'setPosition', 'clear', 'fillStyle', 'fillCircle', 'lineStyle', 'strokeCircle', 'slice', 'fillPath']) {
      o[m] = (...args: unknown[]) => { log.push([m, ...args]); return o; };
    }
    o['setText'] = (t: string) => { o['text'] = t; return o; };
    o['destroy'] = () => { c.destroyed++; };
    return o;
  };
  return {
    scale: { width: 1280, height: 720 }, registry: { get: (k: string) => reg.get(k), set: (k: string, v: unknown) => reg.set(k, v), remove: (k: string) => reg.delete(k) },
    add: { graphics: () => { c.gfx++; return chain(); }, text: () => { c.text++; return chain(); } },
  } as unknown as Phaser.Scene;
}

describe('MagicOrbsView', () => {
  it('creates nothing while magic stays 0, creates once, reuses, and destroy clears the latch', () => {
    const c: Counts = { gfx: 0, text: 0, destroyed: 0 };
    const v = new MagicOrbsView(stubScene(c));
    for (let i = 0; i < 5; i++) v.draw([0, 0], false);
    v.draw(undefined, false);
    expect(c).toEqual({ gfx: 0, text: 0, destroyed: 0 });
    v.draw([1000, 1000], false);
    v.draw([1500, 3000], false);
    expect(c).toEqual({ gfx: 1, text: 2, destroyed: 0 });
    v.destroy();
    expect(c.destroyed).toBe(3);
    v.draw([0, 0], false);
    expect(c).toMatchObject({ gfx: 1, text: 2 });
  });
});

describe('orb rows for the damage numbers', () => {
  it('are published only once orbs are drawn, and removed on destroy', () => {
    const reg = new Map<string, unknown>();
    const v = new MagicOrbsView(stubScene({ gfx: 0, text: 0, destroyed: 0 }, [], reg));
    v.draw([0, 0], false);
    v.draw(undefined, false);
    v.destroy();
    expect(reg.has(ORB_RECTS_KEY)).toBe(false);
    v.draw([1000, 0], false);
    expect(reg.get(ORB_RECTS_KEY)).toEqual([orbRect(0), orbRect(1)]);
    v.destroy();
    expect(reg.has(ORB_RECTS_KEY)).toBe(false);
  });
});

describe('the filling orb', () => {
  it('is a pie slice, so a nearly full orb never reads as a full one', () => {
    const log: Call[] = [];
    const v = new MagicOrbsView(stubScene({ gfx: 0, text: 0, destroyed: 0 }, log));
    v.draw([900, 2500], false);
    const from = -Math.PI / 2;
    expect(log.filter((c) => c[0] === 'slice')).toEqual([
      ['slice', orbX(0, 0), ORB_Y, ORB_RADIUS, from, from + 0.9 * 2 * Math.PI, false],
      ['slice', orbX(1, 2), ORB_Y, ORB_RADIUS, from, from + 0.5 * 2 * Math.PI, false],
    ]);
    // Under each filling orb there is only its empty disc: no second circle that could pass for a filled orb.
    for (const x of [orbX(0, 0), orbX(1, 2)]) expect(log.filter((c) => c[0] === 'fillCircle' && c[1] === x)).toHaveLength(1);
    expect(log.filter((c) => c[0] === 'fillPath')).toHaveLength(2);
  });
});

describe('orb rect clears the status-chip rows', () => {
  const hit = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean =>
    a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  it('does not intersect the worst-case chip block (CHIP_MAX chips, 16 px text boost) for either team', () => {
    const k = 16 / CHIP_FONT;
    const w = Math.round(CHIP_W * k);
    const h = Math.round(16 * k);
    const gap = Math.round(CHIP_GAP * k);
    const bar = (t: number) => slimBar(t);
    const perRow = Math.max(1, Math.floor((460 + gap) / (w + gap)));
    const rows = Math.ceil(CHIP_MAX / perRow);
    for (const team of [0, 1]) {
      const chips = { x: bar(team).minX, y: CHIP_Y, w: 460, h: rows * (h + gap) };
      expect(hit(orbRect(team), chips), `team ${String(team)}`).toBe(false);
    }
  });
  it('wrapped label (3 chip rows): the orbs sit below the live chip block, and the rest state is unchanged', () => {
    const h = 16;
    const gap = 3;
    const chips = [0, 1, 2].map((r) => ({ y: CHIP_Y + 40 + r * (h + gap), h }));
    const bottom = Math.max(...chips.map((c) => c.y + c.h));
    expect(orbY()).toBe(ORB_Y);
    expect(orbY(chips)).toBeGreaterThan(ORB_Y);
    for (const team of [0, 1]) {
      const r = orbRect(team, chips);
      expect(r.y, `team ${String(team)}`).toBeGreaterThanOrEqual(bottom);
    }
  });
});

describe('orbs step aside for the super cut-in band', () => {
  const draw = (band: { top: number; bottom: number } | undefined): Call[] => {
    const log: Call[] = [];
    const reg = new Map<string, unknown>([[CUT_BAND_KEY, band]]);
    new MagicOrbsView(stubScene({ gfx: 0, text: 0, destroyed: 0 }, log, reg)).draw([1500, 1500], false);
    return log;
  };
  it('draws no orb and no count word while the band covers the orb rows', () => {
    const r = orbRect(0);
    const band = { top: r.y - 7, bottom: r.y + 160 }; // the high slot: rows 117..283
    const log = draw(band);
    expect(log.filter((c) => c[0] === 'fillCircle' || c[0] === 'strokeCircle' || c[0] === 'slice')).toEqual([]);
    expect(log.filter((c) => c[0] === 'setVisible').map((c) => c[1])).toEqual([false, false]);
  });
  it('keeps them for a band lower down and with no band', () => {
    for (const band of [undefined, { top: ORB_Y + 100, bottom: ORB_Y + 260 }]) {
      const log = draw(band);
      expect(log.filter((c) => c[0] === 'strokeCircle')).toHaveLength(6);
      expect(log.filter((c) => c[0] === 'setVisible').map((c) => c[1])).toEqual([true, true]);
    }
  });
});
