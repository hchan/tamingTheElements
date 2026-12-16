import { describe, expect, it } from 'vitest';
import { Cmd, RoundPhase, RUN_AWAY_NAME, RUN_TICKS, RUN_TOWARDS_NAME, SwapBlock } from '@core/index';
import { ACTION_COMMAND } from '../input/key-map';
import { CLEANSE_LABEL } from './action-bar-layout';
import { arcadeTailSlots, arcadeMeterSlots, centreRows, DEFAULT_KEY_LABELS, ACTION_ICON, arcadeBarOf, slotLayout, barTop, slotSide, MAX_SLOTS, MIN_TOUCH_PX, cooldownLook, READY_FLASH_MS, SLOT_SIDE, buildSlots, slotParts, slotTip, slotWord, type ActionSlot } from './action-bar';
import { bar, arc } from './action-bar-testkit';

describe('Arcade boxes (one consistent bar)', () => {
  const full = buildSlots(bar({ trap: { readyTick: 0, cooldownTicks: 100, count: 0, max: 2 }, elemental: { name: 'Ember', kind: 1, readyTick: 0, cooldownTicks: 100, activeUntil: 0 } }), DEFAULT_KEY_LABELS, arc());

  it('gives every box an icon (a sprite or a sheet cell), a key and a touch overlay in Arcade, all in one left-aligned run', () => {
    expect(full.length).toBeLessThanOrEqual(MAX_SLOTS);
    for (const s of full) {
      expect(s.sprite !== '' || s.icon >= 0 || s.kind === 'cleanse').toBe(true); // Cleanse draws its own glyph
      expect(s.size).toBe(SLOT_SIDE);
    }
    const kinds = full.map((s) => s.kind);
    expect(kinds).toEqual(expect.arrayContaining(['charge', 'weather', 'dash', 'guard', 'super', 'trap', 'elemental', 'cleanse']));
    const touchSlots = full.filter((s) => s.kind !== 'ability' && s.kind !== 'capture');
    expect(touchSlots.length).toBeGreaterThanOrEqual(8);
    expect(touchSlots.every((s) => s.touch !== '' || s.kind === 'swap')).toBe(true);
    const xs = full.map((s) => s.x);
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
    expect(Math.max(...full.map((s) => s.x + s.size))).toBeLessThanOrEqual(1280);
  });
  it('arcadeMeterSlots lists Charge, Weather, Dash, Guard, Super in that order', () => {
    expect(arcadeMeterSlots(arc()).map(([s]) => s.kind)).toEqual(['charge', 'weather', 'dash', 'guard', 'super']);
    expect(arcadeMeterSlots(arc()).map(([s]) => s.touch)).toEqual(['Charge', 'Weather', 'Dash', 'Guard', 'Super']);
  });
  it('shows no Arcade-only boxes without Arcade read-outs', () => {
    expect(buildSlots(bar()).map((s) => s.kind)).not.toEqual(expect.arrayContaining(['dash']));
    expect(buildSlots(bar()).length).toBeGreaterThan(0);
    expect(buildSlots(bar()).every((s) => s.touch === '')).toBe(true);
  });
  it('always keeps a dimmed disabled Charge box for a ranged hero, so slots never shift', () => {
    const kept = buildSlots(bar(), DEFAULT_KEY_LABELS, arc({ chargeIn: -1 })).find((s) => s.kind === 'charge');
    expect(kept?.disabled).toBe(true);
  });
  it('has a Cleanse box on the = key that fills over its 10 s cooldown', () => {
    const ready = buildSlots(bar(), DEFAULT_KEY_LABELS, arc()).find((s) => s.kind === 'cleanse');
    expect(ready?.progress).toBe(1);
    expect(ready?.touch).toBe('Cleanse');
    const half = buildSlots(bar(), DEFAULT_KEY_LABELS, arc({ cleanseIn: 250 })).find((s) => s.kind === 'cleanse');
    expect(half?.progress).toBeCloseTo(0.5);
    expect(half?.note).toBe('Cleanse 5s');
  });
  it('reads cooldowns and meters as progress 0..1 with words', () => {
    const d = buildSlots(bar(), DEFAULT_KEY_LABELS, arc({ dashIn: 15, chargeIn: 150, weatherCharge: 0, guard: 0 }));
    expect(d.find((s) => s.kind === 'dash')?.progress).toBeCloseTo(0.5);
    expect(d.find((s) => s.kind === 'charge')?.progress).toBeCloseTo(0.5);
    expect(d.find((s) => s.kind === 'dash')?.note).toBe('Dash 1s');
    expect(d.find((s) => s.kind === 'super')?.note).toMatch(/^Super/);
    expect(d.length).toBeGreaterThan(5);
    expect(d.every((s) => s.progress >= 0 && s.progress <= 1)).toBe(true);
  });
  it('reads a team off the render view read-outs, idle for no active hero', () => {
    const ar = { meter: [10, 20], weatherCharge: [1, 2], active: (t: number) => (t === 0 ? 3 : -1), heroId: () => 'morblass', guard: () => 7, guarding: () => true, dashIn: () => 4, chargeIn: () => 5, phase: RoundPhase.fight, stunned: (id: number) => id === 3, stunLeft: () => 30, swapBlock: (team: number) => (team === 0 ? SwapBlock.stun : 0) };
    expect(arcadeBarOf(ar as never, 0, false)).toMatchObject({ meter: 10, weatherCharge: 1, guard: 7, guarding: true, dashIn: 4, chargeIn: 5, swapBlock: 'STUN 0.6s' });
    expect(arcadeBarOf({ ...ar, swapBlock: () => SwapBlock.wait | SwapBlock.noActive } as never, 1, false).swapBlock).toBe('WAIT');
    expect(arcadeBarOf(ar as never, 1, false).swapBlock).toBeUndefined();
    // A melee cast's recovery (frozen) and busy show no word; stun wins when both are set.
    for (const bits of [SwapBlock.frozen, SwapBlock.busy]) expect(arcadeBarOf({ ...ar, swapBlock: () => bits } as never, 0, false).swapBlock).toBeUndefined();
    expect(arcadeBarOf({ ...ar, swapBlock: () => SwapBlock.frozen | SwapBlock.stun } as never, 0, false).swapBlock).toBe('STUN 0.6s');
    expect(arcadeBarOf({ ...ar, swapBlock: () => SwapBlock.wait | SwapBlock.stun } as never, 0, false).swapBlock).toBe('WAIT');
    expect(arcadeBarOf(ar as never, 1, true)).toMatchObject({ meter: 20, guarding: false, dashIn: 0, chargeIn: -1, keepCharge: true });
  });
});

describe('layout never goes right and keeps a finger-sized box', () => {
  it('wraps to further rows above the first, left-aligned', () => {
    const k = 0.4;
    const side = slotSide(k);
    expect(side * k).toBeGreaterThanOrEqual(MIN_TOUCH_PX - 1e-9);
    const a = slotLayout(0, k);
    const last = slotLayout(MAX_SLOTS - 1, k);
    expect(a.x).toBeLessThan(10);
    expect(last.x + last.size).toBeLessThanOrEqual(1280);
    expect(last.row).toBeGreaterThan(0);
    expect(last.y).toBeLessThan(a.y);
    expect(barTop(MAX_SLOTS, k)).toBeLessThanOrEqual(last.y);
  });
  it('keeps the legacy size at full size', () => {
    expect(slotSide(1)).toBe(SLOT_SIDE);
    expect(slotSide()).toBe(SLOT_SIDE);
    expect(slotLayout(0).row).toBe(0);
  });
});

describe('cooldownLook (the one cooldown look)', () => {
  const look = (p: number, dis = false, age = -1, reduced = false) => cooldownLook(p, dis, { x: 10, y: 20, size: 77 }, age, reduced);
  it('shades the not-ready part with one fixed alpha, nothing when ready', () => {
    expect(look(1).fill).toBeUndefined();
    expect(look(0.4).fill?.length).toBeGreaterThan(0);
    expect(look(0.4).fillAlpha).toBe(look(0.8).fillAlpha);
  });
  it('flashes eased out over READY_FLASH_MS then stops', () => {
    const a = look(1, false, 0).flashAlpha;
    const b = look(1, false, READY_FLASH_MS / 2).flashAlpha;
    expect(a).toBeGreaterThan(b);
    expect(b).toBeGreaterThan(0);
    expect(look(1, false, READY_FLASH_MS).flashAlpha).toBe(0);
    expect(look(1, false, -1).pulse).toBe(0);
  });
  it('reduced motion: a static whole-box shade and no flash or pulse', () => {
    const r = look(0.4, false, 0, true);
    expect(r.fill).toEqual([10, 20, 87, 20, 87, 97, 10, 97]);
    expect(r.flashAlpha).toBe(0);
    expect(r.pulse).toBe(0);
  });
  it('shades a disabled box whole without a flash', () => {
    const d = look(1, true, 0);
    expect(d.fill).toHaveLength(8);
    expect(d.flashAlpha).toBe(0);
  });
});

describe('centreRows and the cleanse icon', () => {
  it('centres each row on the 1280 frame without changing its spacing', () => {
    const mk = (x: number, y: number) => ({ x, y, size: 77 }) as never;
    const out = centreRows([mk(1, 640), mk(78, 640), mk(155, 640), mk(1, 560)]) as { x: number; y: number; size: number }[];
    const row = out.filter((s) => s.y === 640);
    const left = Math.min(...row.map((s) => s.x));
    const right = Math.max(...row.map((s) => s.x + s.size));
    expect(Math.abs(left - (1280 - right))).toBeLessThanOrEqual(1);
    expect((row[1]?.x ?? 0) - (row[0]?.x ?? 0)).toBe(77);
    expect(out[3]?.x).toBe(Math.floor((1280 - 77) / 2));
  });
  it('gives cleanse its own tile on the sheet', () => {
    expect(ACTION_ICON['cleanse']).toBe(12);
  });
});

describe('dressed bar parts (key badge, icon, label strip)', () => {
  const overlap = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean =>
    a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

  it('keeps the icon area and the key badge clear of the label strip at every box size', () => {
    for (const size of [SLOT_SIDE, 60, 73, 96]) {
      for (const keyLen of [1, 2]) {
        const p = slotParts(100, 600, size, keyLen);
        expect(overlap(p.icon, p.strip)).toBe(false);
        expect(overlap(p.badge, p.strip)).toBe(false);
        expect(p.strip.y + p.strip.h).toBeLessThanOrEqual(600 + size);
        expect(p.strip.h).toBeGreaterThanOrEqual(14);
        if (size === SLOT_SIDE) expect(p.strip.h).toBeGreaterThanOrEqual(22); // label text readable (idea-b59)
      }
    }
  });

  it('a one-key badge sits left of the centred icon glyph (the sheet cell has about a sixth of margin)', () => {
    const p = slotParts(0, 0, SLOT_SIDE, 1);
    expect(p.badge.x + p.badge.w).toBeLessThanOrEqual(p.icon.x + p.icon.w / 6 + 4);
  });

  it('every kind of box gets a word: its state words, else its name', () => {
    expect(slotWord({ kind: 'ability', cmd: Cmd.primary, note: '' })).toBe('Attack');
    expect(slotWord({ kind: 'ability', cmd: Cmd.secondary, note: '' })).toBe('Special');
    expect(slotWord({ kind: 'charge', cmd: 0, note: '' })).toBe('Charge');
    expect(slotWord({ kind: 'weather', cmd: 0, note: 'Weather 6%' })).toBe('Weather 6%');
  });

  it('the hero slot that holds the rope throw is named Snag, not Special', () => {
    const b = bar({});
    b.abilities = [{ sprite: 'fireball', readyTick: 0, cooldownTicks: 30 }, { sprite: 'entanglingVines', readyTick: 0, cooldownTicks: 250 }];
    const slots = buildSlots(b);
    const atk = slots[0] as ActionSlot;
    const rope = slots[1] as ActionSlot;
    expect(slotWord(atk)).toBe('Attack');
    expect(slotWord(rope)).toBe('Snag');
    expect(slotTip(rope).title).toBe('Snag');
    expect(slotTip(atk).title).toBe('Fireball');
  });

  it('in Arcade the Snag box wears its own key and C ("1 C"); Classic and other boxes keep one key', () => {
    const b = bar({});
    b.abilities = [{ sprite: 'entanglingVines', readyTick: 0, cooldownTicks: 250 }, { sprite: 'fireball', readyTick: 0, cooldownTicks: 30 }];
    const arcade = { chargeIn: -1, weatherCharge: 0, dashIn: 0, guard: 0, guarding: false, meter: 0, cleanseIn: 0 } as unknown as Parameters<typeof buildSlots>[2];
    const withC = buildSlots(b, DEFAULT_KEY_LABELS, arcade);
    expect(withC[0]?.label).toBe('1 C');
    expect(withC[1]?.label).toBe('2');
    expect(buildSlots(b)[0]?.label).toBe('1');
  });
});

describe('arcadeTailSlots (Cleanse, then Run)', () => {
  const run = (over: Partial<NonNullable<ReturnType<typeof bar>['run']>> = {}): NonNullable<ReturnType<typeof bar>['run']> => ({
    away: true, readyTick: 0, cooldownTicks: 500, activeUntil: 0, ...over,
  });

  it('lists only Cleanse, on its own key label, when the hero has no run', () => {
    const tail = arcadeTailSlots(arc(), bar());
    expect(tail).toHaveLength(1);
    expect(tail[0]?.[0].kind).toBe('cleanse');
    expect(tail[0]?.[1]).toBe(CLEANSE_LABEL);
  });
  it('shows Cleanse full when ready (cleanseIn <= 0) and partial while it cools down', () => {
    expect(arcadeTailSlots(arc({ cleanseIn: 0 }), bar())[0]?.[0].progress).toBe(1);
    expect(arcadeTailSlots(arc({ cleanseIn: -5 }), bar())[0]?.[0].progress).toBe(1);
    const part = arcadeTailSlots(arc({ cleanseIn: 250 }), bar())[0]?.[0];
    expect(part?.progress).toBeGreaterThan(0);
    expect(part?.progress).toBeLessThan(1);
  });
  it('adds Run after Cleanse, on the run command', () => {
    const tail = arcadeTailSlots(arc(), bar({ run: run() }));
    expect(tail.map(([s]) => s.kind)).toEqual(['cleanse', 'run']);
    expect(tail[1]?.[1]).toBe(ACTION_COMMAND.run);
  });
  it('highlights Run and drains its progress while the run is active', () => {
    const at = (until: number) => arcadeTailSlots(arc(), bar({ tick: 100, run: run({ activeUntil: until }) }))[1]?.[0];
    const full = at(100 + RUN_TICKS);
    const half = at(100 + RUN_TICKS / 2);
    expect(full).toMatchObject({ highlight: true, disabled: false, note: 'Running', progress: 1 });
    expect(half?.highlight).toBe(true);
    expect(half?.note).toBe('Running');
    expect(half?.progress).toBeCloseTo(0.5);
  });
  it('disables Run with a reason when rooted or stunned and not running', () => {
    const rooted = arcadeTailSlots(arc({ runBlock: 'rooted' }), bar({ run: run() }))[1]?.[0];
    expect(rooted).toMatchObject({ disabled: true, highlight: false, note: "Can't run: rooted" });
    const stunned = arcadeTailSlots(arc({ runBlock: 'stunned' }), bar({ run: run() }))[1]?.[0];
    expect(stunned).toMatchObject({ disabled: true, note: "Can't run: stunned" });
    const free = arcadeTailSlots(arc(), bar({ run: run() }))[1]?.[0];
    expect(free?.disabled).toBe(false);
  });
  it('ignores a block while the run is active', () => {
    const s = arcadeTailSlots(arc({ runBlock: 'stunned' }), bar({ tick: 100, run: run({ activeUntil: 150 }) }))[1]?.[0];
    expect(s).toMatchObject({ disabled: false, highlight: true, note: 'Running' });
  });
  it('names Run Away or Run Towards by r.away, and sets runAway', () => {
    const away = arcadeTailSlots(arc(), bar({ run: run({ away: true }) }))[1]?.[0];
    const towards = arcadeTailSlots(arc(), bar({ run: run({ away: false }) }))[1]?.[0];
    expect(away?.runAway).toBe(true);
    expect(towards?.runAway).toBe(false);
    expect(away?.note).toBe(RUN_AWAY_NAME);
    expect(towards?.note).toBe(RUN_TOWARDS_NAME);
  });

  it('the Trap box wears the active hero\'s signature trap name once its flag is on, read through arcadeBarOf', () => {
    const ar = { meter: [0, 0], weatherCharge: [0, 0], active: () => 3, heroId: (id: number) => (id === 3 ? 'morblass' : 'ishimi'), guard: () => 0, guarding: () => false, dashIn: () => 0, chargeIn: () => 0, phase: RoundPhase.fight, swapBlock: () => 0, stunLeft: () => 0, stunned: () => false, rooted: () => false };
    const b = bar({ trap: { readyTick: 0, cooldownTicks: 100, count: 0, max: 2 }, elemental: { name: 'Ember', kind: 1, readyTick: 0, cooldownTicks: 100, activeUntil: 0 } });
    const off = { tusks: false, leech: false, maw: false, lava: false, slime: false, urchin: false };
    const extras = arcadeBarOf(ar as never, 0, false);
    expect(extras.hero).toBe('morblass');
    const trap = (flags: typeof off) => buildSlots(b, DEFAULT_KEY_LABELS, extras, undefined, flags).find((s) => s.kind === 'trap');
    expect(trap({ ...off, urchin: true })?.note).toContain('Rime Urchin');
    expect(slotTip(trap({ ...off, urchin: true }) as ActionSlot).title).toBe('Rime Urchin');
    const slime = buildSlots(b, DEFAULT_KEY_LABELS, arcadeBarOf({ ...ar, active: () => 4 } as never, 0, false), undefined, { ...off, slime: true }).find((s) => s.kind === 'trap');
    expect(slime?.note).toContain('Bloat Slime');
    expect(trap(off)?.note).toBe(buildSlots(b, DEFAULT_KEY_LABELS, arc()).find((s) => s.kind === 'trap')?.note);
    expect(arcadeBarOf({ ...ar, active: () => -1 } as never, 0, false).hero).toBeUndefined();
  });
});
