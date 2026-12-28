import { describe, expect, it } from 'vitest';
import { Cmd, RoundPhase, type RenderActionBar } from '@core/index';
import { DEFAULT_KEY_LABELS, arcadeBarOf, MAX_SLOTS, buildSlots, readyEdge, ELEMENT_TINT, slotTip, slotWord, strikeCues } from './action-bar';
import { bar } from './action-bar-testkit';

describe('Strike cues', () => {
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
    const base = { meter: [0, 0], weatherCharge: [0, 0], active: () => 3, heroId: () => 'pax', guard: () => 0, guarding: () => false, dashIn: () => 0, chargeIn: () => 0, phase: RoundPhase.fight, swapBlock: () => 0, stunLeft: () => 30, runBreakReady: () => false };
    expect(arcadeBarOf({ ...base, stunned: () => true, rooted: () => true } as never, 0, false).runBlock).toBe('stunned');
    expect(arcadeBarOf({ ...base, stunned: () => true, rooted: () => false } as never, 0, false).stunTicks).toBe(30);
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
