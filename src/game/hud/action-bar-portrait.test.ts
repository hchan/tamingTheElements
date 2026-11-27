import { describe, expect, it } from 'vitest';
import { Cmd, RoundPhase, type RenderActionBar } from '@core/index';
import { PORTRAIT_ROW_TILE_MAX_CSS, oneRowSide, oneRowSlots, portraitBarSlots, withoutStrikeTiles, DEFAULT_KEY_LABELS, arcadeBarOf, MAX_SLOTS, buildSlots, readyEdge, ELEMENT_TINT, slotTip, slotWord, strikeCues } from './action-bar';
import { bar } from './action-bar-testkit';

describe('one-row bar (portrait phones)', () => {
  it('sizes 10/12/14 boxes to share one row', () => {
    expect(oneRowSide(10, 0.3047)).toBe(127);
    expect(oneRowSide(12, 0.3047)).toBe(106);
    expect(oneRowSide(14, 0.3047)).toBe(91);
  });
  it('falls back (undefined) when a box would be under 24 CSS px', () => {
    expect(oneRowSide(14, 0.25)).toBeUndefined();
    expect(oneRowSide(14, 0.28125)).toBe(91);
  });
  it('lays every box at one y, left to right, inside the 1280 box', () => {
    const slots = Array.from({ length: 14 }, () => ({ x: 0, y: 0, size: 158 }));
    const r = oneRowSlots(slots, 0.3047);
    expect(r).toBeDefined();
    const side = 91;
    r?.slots.forEach((s, i) => {
      expect(s.y).toBe(720 - side - 1);
      expect(s.x).toBe(1 + i * side);
      expect(s.size).toBe(side);
      expect(s.x + s.size).toBeLessThanOrEqual(1280);
    });
    expect(r?.top).toBe(720 - side - 1);
  });
});

describe('portrait bar touch floor (44 CSS px)', () => {
  const mk = (n: number) => Array.from({ length: n }, () => ({ x: 0, y: 0, size: 158 }));
  it.each([[390, 10], [390, 14], [360, 10], [360, 14], [360, 16]])('%i px wide, %i boxes: every box is at least 44 CSS px square', (w, n) => {
    const k = w / 1280;
    const r = portraitBarSlots(mk(n), k);
    expect(r).toBeDefined();
    for (const s of r?.slots ?? []) {
      expect(s.size * k).toBeGreaterThanOrEqual(44 - 1e-9);
      expect(s.x).toBeGreaterThanOrEqual(0);
      expect(s.x + s.size).toBeLessThanOrEqual(1280);
      expect(s.y + s.size).toBeLessThanOrEqual(720);
      expect(s.y).toBeGreaterThanOrEqual(r?.top ?? 0);
    }
  });
  it('keeps the one-row bar (and its 44 px upward skirt) when the row is already wide enough', () => {
    const r = portraitBarSlots(mk(6), 0.3047);
    expect(r?.ext).toBe(44);
    expect(new Set(r?.slots.map((s) => s.y)).size).toBe(1);
  });
  it('caps a wrapped tile at PORTRAIT_ROW_TILE_MAX_CSS so two rows do not cover the floor (QA r101)', () => {
    const k = 360 / 1280;
    const r = portraitBarSlots(mk(10), k);
    expect(r?.ext).toBe(0);
    for (const s of r?.slots ?? []) expect(s.size * k).toBeLessThanOrEqual(PORTRAIT_ROW_TILE_MAX_CSS + 0.5);
  });
  it('wraps into rows with no skirt when one row would be under 44 px', () => {
    const r = portraitBarSlots(mk(14), 360 / 1280);
    expect(r?.ext).toBe(0);
    expect(new Set(r?.slots.map((s) => s.y)).size).toBeGreaterThan(1);
    expect(r?.top).toBe(Math.min(...(r?.slots.map((s) => s.y) ?? [])));
  });
  it('drops the Blast and Flame tiles (the Strike circles do them) but keeps a Snag ability tile', () => {
    const out = withoutStrikeTiles([{ kind: 'ability', sprite: 'a' }, { kind: 'ability', sprite: 'b' }, { kind: 'ability', sprite: 'entanglingVines' }, { kind: 'charge', sprite: '' }] as const);
    expect(out.map((s) => s.kind)).toEqual(['ability', 'charge']);
    expect(out[0]?.sprite).toBe('entanglingVines');
  });
  it('names what each Strike circle fires, so the dropped ability tiles are not silent', () => {
    expect(strikeCues([{ sprite: 'shardsOfIce' }, { sprite: '' }])[1]).toEqual(['', '']);
    const c = strikeCues([{ sprite: 'entanglingVines' }, { sprite: 'unknown' }]);
    expect(c[0]).toEqual(['Snag', 'Snag']);
    expect(c[0]?.[0]).toBe(slotWord({ kind: 'ability', cmd: Cmd.secondary, note: 'Snag' }));
    expect(c[1]).toEqual(['', '']);
  });
  it('Sindarosa\'s Strike circles read Blast and Flame, with full names for screen readers (QA r105 P3)', () => {
    expect(strikeCues([{ sprite: 'fireBlast' }, { sprite: 'translucentFlame' }]).map((c) => c[0])).toEqual(['Blast', 'Flame']);
  });
  it('the 8 remaining tiles (Melee, Weather, Dash, Guard, Super, Bomb, Ember, Cleanse) are ONE row of 44+ px at 390 and 360 wide', () => {
    for (const w of [390, 360]) {
      const r = portraitBarSlots(mk(8), w / 1280);
      expect(r?.ext).toBe(44);
      expect(new Set(r?.slots.map((s) => s.y)).size).toBe(1);
      expect((r?.slots[0]?.size ?? 0) * (w / 1280)).toBeGreaterThanOrEqual(44);
    }
  });
  it.each([[390, 9], [360, 9]])('%i px wide, %i boxes (2v2 with Tag): ONE row on the tight-fit rung, none under 39 CSS px, touch skirt kept (QA r105 P2)', (w, n) => {
    const k = w / 1280;
    const r = portraitBarSlots(mk(n), k);
    expect(r?.ext).toBe(44);
    expect(new Set(r?.slots.map((s) => s.y)).size).toBe(1);
    expect((r?.slots[0]?.size ?? 0) * k).toBeGreaterThanOrEqual(39);
    for (const s of r?.slots ?? []) expect(s.x + s.size).toBeLessThanOrEqual(1280);
  });
  it.each([[390, 10], [360, 10]])('%i px wide, %i boxes: balanced rows, no orphan, 44+ px, centred', (w, n) => {
    const k = w / 1280;
    const r = portraitBarSlots(mk(n), k);
    const rows = new Map<number, number>();
    for (const s of r?.slots ?? []) rows.set(s.y, (rows.get(s.y) ?? 0) + 1);
    const counts = [...rows.values()];
    expect(counts.length).toBe(2);
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
    expect((r?.slots[0]?.size ?? 0) * k).toBeGreaterThanOrEqual(44);
    expect((r?.slots[0]?.size ?? 0) * k).toBeLessThanOrEqual(64.5);
  });
  it('is undefined for no scale or no boxes', () => {
    expect(portraitBarSlots(mk(4), 0)).toBeUndefined();
    expect(portraitBarSlots([], 0.3)).toBeUndefined();
  });
});

describe('Run slot', () => {
  const ab = { meter: 0, weatherCharge: 0, guard: 0, guarding: false, dashIn: 0, chargeIn: 0, cleanseIn: 0, keepCharge: false } as const;
  const run = (over: Partial<NonNullable<RenderActionBar['run']>> = {}) => ({ away: true, readyTick: 0, cooldownTicks: 350, activeUntil: 0, ...over });
  const last = (b: RenderActionBar) => buildSlots(b, DEFAULT_KEY_LABELS, ab).find((s) => s.kind === 'run');
  it('is the last Arcade box, with the Run touch overlay and no canvas click', () => {
    const slots = buildSlots(bar({ run: run() }), DEFAULT_KEY_LABELS, ab);
    expect(slots.at(-1)).toMatchObject({ kind: 'run', touch: 'Run', cmd: 0, runAway: true, note: 'Run Away', progress: 1 });
    expect(slots.length).toBeLessThanOrEqual(MAX_SLOTS);
  });
  it('is absent without a run read-out and on the flat bar', () => {
    expect(last(bar())).toBeUndefined();
    expect(buildSlots(bar({ run: run() })).find((s) => s.kind === 'run')).toBeUndefined();
  });
  it('drains while running, then fills over the cooldown, in words', () => {
    const on = last(bar({ run: run({ activeUntil: 225, readyTick: 575 }) }));
    expect(on).toMatchObject({ note: 'Running', highlight: true, progress: 0.5 });
    const cool = last(bar({ run: run({ away: false, readyTick: 250 }) }));
    expect(cool?.note).toBe('Run Towards 3s');
    expect(cool?.progress).toBeCloseTo(1 - 150 / 351);
  });
  it('says why it is refused while rooted or stunned (disabled tile, words), and not while a run is on (QA r110)', () => {
    const rooted = buildSlots(bar({ run: run() }), DEFAULT_KEY_LABELS, { ...ab, runBlock: 'rooted' }).find((s) => s.kind === 'run');
    expect(rooted).toMatchObject({ disabled: true, note: "Can't run: rooted", highlight: false });
    const stunned = buildSlots(bar({ run: run() }), DEFAULT_KEY_LABELS, { ...ab, runBlock: 'stunned' }).find((s) => s.kind === 'run');
    expect(stunned).toMatchObject({ disabled: true, note: "Can't run: stunned" });
    const on = buildSlots(bar({ run: run({ activeUntil: 225, readyTick: 575 }) }), DEFAULT_KEY_LABELS, { ...ab, runBlock: 'stunned' }).find((s) => s.kind === 'run');
    expect(on).toMatchObject({ disabled: false, note: 'Running', highlight: true });
  });
  it('reads the Run block off the view: stun first, then root, else none', () => {
    const base = { meter: [0, 0], weatherCharge: [0, 0], active: () => 3, guard: () => 0, guarding: () => false, dashIn: () => 0, chargeIn: () => 0, phase: RoundPhase.fight, swapBlock: () => 0 };
    expect(arcadeBarOf({ ...base, stunned: () => true, rooted: () => true } as never, 0, false).runBlock).toBe('stunned');
    expect(arcadeBarOf({ ...base, stunned: () => false, rooted: () => true } as never, 0, false).runBlock).toBe('rooted');
    expect(arcadeBarOf({ ...base, stunned: () => false, rooted: () => false } as never, 0, false).runBlock).toBeUndefined();
  });
  it('has its own tip and Run Away / Run Towards titles', () => {
    expect(slotTip({ kind: 'run', cmd: 0, runAway: true }).title).toBe('Run Away');
    expect(slotTip({ kind: 'run', cmd: 0, runAway: false }).title).toBe('Run Towards');
    expect(slotTip({ kind: 'run', cmd: 0, runAway: false }).text).toMatch(/sticks to it/);
  });
});

describe('Void element tint', () => {
  it('Void (element 0) has its own edge colour, not the neutral one', () => {
    expect(ELEMENT_TINT[0]).not.toBe(0xffffff);
    expect(readyEdge(0)).not.toBe(readyEdge(undefined));
    expect(readyEdge(0)).not.toBe(readyEdge(1));
  });
});
