import { describe, expect, it } from 'vitest';
import {
  ALL_ABILITIES, ASSIST_COOLDOWN_TICKS, ASSIST_TABLE, CHARACTERS, DELAYED_HYPER_ENABLED, DELAYED_HYPER_WINDOW_TICKS, DASH_INVULN_FROM, DASH_INVULN_TO, DASH_RECOVERY_TICKS, DASH_TICKS, PARRY_LOCK_TICKS, PARRY_TICKS, ROLL_ENABLED, ROLL_RECOVERY_TICKS, RUN_TICKS, SUPER_JUMP_ENABLED, SUPER_JUMP_RECOVERY_TICKS, TRAP_ARM_TICKS, type RenderView,
} from '@core/index';
import { FRAME_TRACE, type TraceRow } from './training-frame-trace.generated';
import {
  dashFrameData,
  frameDataFor,
  guardFrameData,
  superJumpFrameData,
  rollFrameData,
  assistFrameData,
  teamHyperFrameData,
  LastCastTracker,
} from './training-frame-data';

const sprite = ALL_ABILITIES[0]?.sprite ?? '';
/** Partial fake view to RenderView (the one cast in this file). */
const asView = (partial: object): RenderView => partial as unknown as RenderView;
const viewOf = (
  slots: { sprite: string; readyTick: number; cooldownTicks: number }[],
): RenderView => asView({ actionBar: () => ({ abilities: slots }), arcade: () => undefined });

describe('frameDataFor', () => {
  it('maps delay, duration and the rest of the cooldown', () => {
    const d = ALL_ABILITIES.find(
      (a) => a.delayAfterAttackTicks !== undefined && a.durationTicks !== undefined && !(((FRAME_TRACE as Record<string, TraceRow | undefined>)[a.sprite]?.hit ?? -1) >= 0 && ((FRAME_TRACE as Record<string, TraceRow | undefined>)[a.sprite]?.ready ?? -1) > ((FRAME_TRACE as Record<string, TraceRow | undefined>)[a.sprite]?.hit ?? 0)),
    );
    if (!d) throw new Error('no ability with delay and duration');
    const startup = d.delayAfterAttackTicks ?? 0;
    const active = Math.max(1, d.durationTicks ?? 1);
    expect(frameDataFor(d.sprite, 1000)).toEqual({
      startup,
      active,
      recovery: 1000 - startup - active,
      startupKnown: true,
    });
  });
  it('flags startup as unknown when the ability has no wind-up data', () => {
    const none = ALL_ABILITIES.find((a) => a.delayAfterAttackTicks === undefined);
    const some = ALL_ABILITIES.find((a) => a.delayAfterAttackTicks !== undefined);
    if (none) expect(frameDataFor(none.sprite, 100)?.startupKnown).toBe(false);
    if (some) expect(frameDataFor(some.sprite, 1000)?.startupKnown).toBe(true);
    expect(none?.sprite).toEqual(expect.any(String));
    expect(some?.sprite).toEqual(expect.any(String));
  });
  it('is undefined for an unknown sprite and never negative', () => {
    expect(frameDataFor('nope', 10)).toBeUndefined();
    expect(frameDataFor(ALL_ABILITIES[0]?.sprite ?? '', 0)?.recovery).toBe(0);
  });
});

describe('LastCastTracker', () => {
  it('stays silent on first sight, reports a cast when readyTick advances', () => {
    const t = new LastCastTracker();
    expect(t.poll(viewOf([{ sprite, readyTick: 0, cooldownTicks: 50 }]))).toBeUndefined();
    expect(t.poll(viewOf([{ sprite, readyTick: 0, cooldownTicks: 50 }]))).toBeUndefined();
    expect(t.poll(viewOf([{ sprite, readyTick: 60, cooldownTicks: 50 }]))).toEqual({
      ...frameDataFor(sprite, 50),
      label: sprite,
      team: 0,
    });
    expect(t.poll(viewOf([{ sprite, readyTick: 60, cooldownTicks: 50 }]))).toBeUndefined();
  });
  it('ignores a view without an action bar', () => {
    expect(
      new LastCastTracker().poll(asView({ actionBar: () => undefined, arcade: () => undefined })),
    ).toBeUndefined();
  });
});

interface Fake {
  dash?: number;
  guarding?: boolean;
  capture?: { sprite: string; readyTick: number; cooldownTicks: number };
  arcade?: boolean;
  superJump?: boolean;
  roll?: boolean;
}
const fullView = (f: Fake, slots: { sprite: string; readyTick: number; cooldownTicks: number }[] = []) =>
  asView({
    actionBar: () => ({ abilities: slots, capture: f.capture }),
    arcade: () =>
      f.arcade === false
        ? undefined
        : { weather: 0, weatherLeft: 0, weatherCharge: [0, 0], active: () => 3, dashIn: () => f.dash ?? 0, guarding: () => f.guarding ?? false, superJump: () => f.superJump ?? false, roll: () => f.roll ?? false },
  });

describe('Dash and Guard frame data', () => {
  it('reads the real core constants', () => {
    expect(dashFrameData().startup).toBe(DASH_INVULN_FROM - 1);
    expect(dashFrameData().recovery).toBe(DASH_TICKS + DASH_RECOVERY_TICKS - (DASH_INVULN_FROM - 1) - (DASH_INVULN_TO - DASH_INVULN_FROM + 1));
    expect(guardFrameData()).toMatchObject({ startup: 0, active: PARRY_TICKS, recovery: PARRY_LOCK_TICKS });
  });
  it('dash: invulnerable window as active, total = dash + recovery', () => {
    const d = dashFrameData();
    expect(d.active).toBe(DASH_INVULN_TO - DASH_INVULN_FROM + 1);
    expect(d.startup + d.active + d.recovery).toBe(12 + DASH_RECOVERY_TICKS);
  });
  it('reports a dash when its ready time jumps, labelled', () => {
    const t = new LastCastTracker();
    expect(t.poll(fullView({ dash: 0 }))).toBeUndefined();
    expect(t.poll(fullView({ dash: 30 }))).toEqual({ ...dashFrameData(), label: 'Dash', team: 0 });
    expect(t.poll(fullView({ dash: 29 }))).toBeUndefined();
  });
  it('reports a guard when the guarding flag rises', () => {
    const t = new LastCastTracker();
    expect(t.poll(fullView({ guarding: false }))).toBeUndefined();
    expect(t.poll(fullView({ guarding: true }))).toEqual({ ...guardFrameData(), label: 'Guard', team: 0 });
    expect(t.poll(fullView({ guarding: true }))).toBeUndefined();
  });
  it('works without Arcade read-outs', () => {
    expect(new LastCastTracker().poll(fullView({ arcade: false }))).toBeUndefined();
  });
});

describe('slots beyond team 0', () => {
  it('reads the tracker team and tags the cast with it', () => {
    const asked: number[] = [];
    const view = asView({
      actionBar: (team: number) => {
        asked.push(team);
        return { abilities: [] };
      },
      arcade: () => ({ weather: 0, weatherLeft: 0, weatherCharge: [0, 0], active: () => 5, dashIn: () => (asked.length > 1 ? 30 : 0), guarding: () => false }),
    });
    const t = new LastCastTracker(1);
    t.poll(view);
    expect(t.poll(view)?.team).toBe(1);
    expect(asked).toEqual([1, 1]);
  });
  it('reports the Capture slot', () => {
    const t = new LastCastTracker();
    const cap = (readyTick: number) => ({ sprite, readyTick, cooldownTicks: 50 });
    expect(t.poll(fullView({ capture: cap(0), arcade: false }))).toBeUndefined();
    expect(t.poll(fullView({ capture: cap(60), arcade: false }))?.label).toBe(sprite);
  });
});

describe('measured trace', () => {
  it('uses the traced startup and ready tick for a basic attack', () => {
    const [sprite, row] = Object.entries(FRAME_TRACE).find(([, r]) => r.hit >= 0 && r.ready > r.hit) ?? [];
    if (!sprite || !row) throw new Error('no usable trace row');
    const fd = frameDataFor(sprite, 9999);
    expect(fd?.startup).toBe(row.hit);
    expect(fd?.startupKnown).toBe(true);
    expect((fd?.startup ?? 0) + (fd?.active ?? 0) + (fd?.recovery ?? 0)).toBeGreaterThanOrEqual(row.ready);
    expect(fd?.recovery).toBeLessThan(9999);
  });
});

describe('measured cast trace for non-basic moves', () => {
  it('has rows for slot-1 abilities and the readout uses their measured startup', () => {
    const basics = new Set(CHARACTERS.map((c) => ALL_ABILITIES.find((d) => d.id === c.abilities[0])?.sprite));
    const second = CHARACTERS.map((c) => ALL_ABILITIES.find((d) => d.id === c.abilities[1])?.sprite)
      .filter((sp): sp is string => !!sp && !basics.has(sp) && !!(FRAME_TRACE as Record<string, TraceRow | undefined>)[sp] && ((FRAME_TRACE as Record<string, TraceRow | undefined>)[sp]?.hit ?? -1) >= 0 && ((FRAME_TRACE as Record<string, TraceRow | undefined>)[sp]?.ready ?? -1) > ((FRAME_TRACE as Record<string, TraceRow | undefined>)[sp]?.hit ?? 0));
    expect(second.length).toBeGreaterThan(5);
    const sprite = second[0] as string;
    const fd = frameDataFor(sprite, 9999);
    expect(fd?.startup).toBe((FRAME_TRACE as Record<string, TraceRow | undefined>)[sprite]?.hit);
    expect(fd?.startupKnown).toBe(true);
    expect(fd?.recovery).toBeLessThan(9999);
  });
});

describe('measured self-buff trace', () => {
  const rows = Object.entries(FRAME_TRACE as Record<string, TraceRow>).filter(([, r]) => r.spawn < 0 && r.hit < 0 && r.buff >= 0);
  it('has at least 3 buff rows and the readout uses the measured buff tick as startup', () => {
    expect(rows.length).toBeGreaterThanOrEqual(3);
    for (const [sprite, row] of rows) {
      const fd = frameDataFor(sprite, 9999);
      expect(fd?.startup).toBe(row.buff);
      expect(fd?.startupKnown).toBe(true);
      expect(fd?.recovery).toBeLessThan(9999 - row.buff);
    }
  });
  it('uses the slot cooldown for recovery when the trace never saw the cooldown end', () => {
    const open = rows.find(([, r]) => r.ready <= r.buff);
    if (!open) throw new Error('no buff row without ready');
    const fd = frameDataFor(open[0], 400);
    expect((fd?.startup ?? 0) + (fd?.active ?? 0) + (fd?.recovery ?? 0)).toBe(400);
  });
});

describe('Super jump frame data', () => {
  const on = { enabled: true, dashTicks: DASH_TICKS, recoveryTicks: SUPER_JUMP_RECOVERY_TICKS };
  it('is hidden while the core flag is off (the shipped data)', () => {
    expect(superJumpFrameData()).toBe(SUPER_JUMP_ENABLED ? expect.anything() : undefined);
  });
  it('flag off hides the row; flag on shows it', () => {
    expect(superJumpFrameData({ ...on, enabled: false })).toBeUndefined();
    expect(superJumpFrameData(on)).toEqual({ startup: 0, active: DASH_TICKS, recovery: SUPER_JUMP_RECOVERY_TICKS, startupKnown: true });
  });
  it('shows the number it is given: a changed constant changes the row', () => {
    expect(superJumpFrameData({ ...on, recoveryTicks: SUPER_JUMP_RECOVERY_TICKS + 5 })?.recovery).toBe(SUPER_JUMP_RECOVERY_TICKS + 5);
    expect(superJumpFrameData({ ...on, dashTicks: DASH_TICKS + 3 })?.active).toBe(DASH_TICKS + 3);
  });
  it('the tracker labels a super jump when enabled, a plain Dash otherwise', () => {
    const live = new LastCastTracker(0, on);
    live.poll(fullView({ dash: 0, superJump: true }));
    expect(live.poll(fullView({ dash: 30, superJump: true }))).toEqual({ ...superJumpFrameData(on), label: 'Super jump', team: 0 });
    const off = new LastCastTracker(0, { ...on, enabled: false });
    off.poll(fullView({ dash: 0, superJump: true }));
    expect(off.poll(fullView({ dash: 30, superJump: true }))).toMatchObject({ label: 'Dash' });
  });
});

describe('Roll frame data', () => {
  const on = { enabled: true, dashTicks: DASH_TICKS, recoveryTicks: ROLL_RECOVERY_TICKS };
  it('is hidden while the core flag is off (the shipped data)', () => {
    expect(rollFrameData()).toBe(ROLL_ENABLED ? expect.anything() : undefined);
  });
  it('flag off hides the row; flag on shows it, with the numbers it is given', () => {
    expect(rollFrameData({ ...on, enabled: false })).toBeUndefined();
    expect(rollFrameData(on)).toEqual({ startup: 0, active: DASH_TICKS, recovery: ROLL_RECOVERY_TICKS, startupKnown: true });
    expect(rollFrameData({ ...on, recoveryTicks: ROLL_RECOVERY_TICKS + 5 })?.recovery).toBe(ROLL_RECOVERY_TICKS + 5);
  });
  it('the tracker labels a roll when enabled, a plain Dash otherwise', () => {
    const live = new LastCastTracker(0, undefined, on);
    live.poll(fullView({ dash: 0, roll: true }));
    expect(live.poll(fullView({ dash: 30, roll: true }))).toEqual({ ...rollFrameData(on), label: 'Roll', team: 0 });
    const off = new LastCastTracker(0, undefined, { ...on, enabled: false });
    off.poll(fullView({ dash: 0, roll: true }));
    expect(off.poll(fullView({ dash: 30, roll: true }))).toMatchObject({ label: 'Dash' });
  });
});

describe('Elemental and Trap casts', () => {
  const elemView = (
    id: number,
    el?: { name: string; readyTick: number; cooldownTicks: number; activeUntil: number },
    trap?: { readyTick: number; cooldownTicks: number },
  ) =>
    asView({
      actionBar: () => ({ abilities: [], elemental: el, trap }),
      arcade: () => ({ weather: 0, weatherLeft: 0, weatherCharge: [0, 0], active: () => id, dashIn: () => 0, guarding: () => false, superJump: () => false }),
    });
  const ember = (readyTick: number, activeUntil: number) => ({ name: 'Ember', readyTick, cooldownTicks: 1000, activeUntil });
  it('reports an elemental cast with the buff as active', () => {
    const t = new LastCastTracker();
    expect(t.poll(elemView(3, ember(0, 0)))).toBeUndefined();
    expect(t.poll(elemView(3, ember(1500, 700)))).toEqual({
      startup: 0, active: 200, recovery: 800, startupKnown: false, label: 'Ember', team: 0,
    });
    expect(t.poll(elemView(3, ember(1500, 700)))).toBeUndefined();
  });
  it('treats a tag swap as a first sight', () => {
    const t = new LastCastTracker();
    t.poll(elemView(3, ember(0, 0)));
    expect(t.poll(elemView(4, ember(900, 0)))).toBeUndefined();
  });
  it('reports a trap cast with the arm time as startup', () => {
    const t = new LastCastTracker();
    expect(t.poll(elemView(3, undefined, { readyTick: 0, cooldownTicks: 400 }))).toBeUndefined();
    expect(t.poll(elemView(3, undefined, { readyTick: 450, cooldownTicks: 400 }))).toEqual({
      startup: TRAP_ARM_TICKS, active: 0, recovery: 400 - TRAP_ARM_TICKS, startupKnown: true, label: 'Trap', team: 0,
    });
  });
});

describe('Run casts', () => {
  const runView = (id: number, run: { away: boolean; readyTick: number; cooldownTicks: number; activeUntil: number; activeTicks?: number }) =>
    asView({
      actionBar: () => ({ abilities: [], run }),
      arcade: () => ({ weather: 0, weatherLeft: 0, weatherCharge: [0, 0], active: () => id, dashIn: () => 0, guarding: () => false, superJump: () => false }),
    });
  it('reports a Run Away start with the run as active', () => {
    const t = new LastCastTracker();
    expect(t.poll(runView(3, { away: true, readyTick: 0, cooldownTicks: 400, activeUntil: 0 }))).toBeUndefined();
    expect(t.poll(runView(3, { away: true, readyTick: 650, cooldownTicks: 400, activeUntil: 250 }))).toEqual({
      startup: 0, active: RUN_TICKS, recovery: 400, startupKnown: false, label: 'Run Away', team: 0,
    });
    expect(t.poll(runView(3, { away: true, readyTick: 650, cooldownTicks: 400, activeUntil: 250 }))).toBeUndefined();
  });
  it('reads the run length the match reports (the speed boost is shorter than RUN_TICKS)', () => {
    const t = new LastCastTracker();
    t.poll(runView(3, { away: true, readyTick: 0, cooldownTicks: 250, activeUntil: 0, activeTicks: 150 }));
    expect(t.poll(runView(3, { away: true, readyTick: 400, cooldownTicks: 250, activeUntil: 150, activeTicks: 150 }))).toMatchObject({ active: 150, recovery: 250 });
  });
  it('labels a melee hero run as Run Towards and ignores the run ending', () => {
    const t = new LastCastTracker();
    t.poll(runView(3, { away: false, readyTick: 0, cooldownTicks: 400, activeUntil: 0 }));
    expect(t.poll(runView(3, { away: false, readyTick: 650, cooldownTicks: 400, activeUntil: 250 }))?.label).toBe('Run Towards');
    expect(t.poll(runView(3, { away: false, readyTick: 650, cooldownTicks: 400, activeUntil: 0 }))).toBeUndefined();
  });
});

describe('assistFrameData', () => {
  const first = ASSIST_TABLE[0];
  if (!first) throw new Error('empty assist table');
  const on = { enabled: true, cooldownTicks: ASSIST_COOLDOWN_TICKS, table: ASSIST_TABLE };
  it('is a row with the real rules, and hidden when the rules have assists off', () => {
    expect(assistFrameData(first.hero)).toEqual(assistFrameData(first.hero, on));
    expect(assistFrameData(first.hero, { ...on, enabled: false })).toBeUndefined();
  });
  it('is a row with startup unknown, stay as active and the rest of the team cooldown as recovery when enabled', () => {
    expect(assistFrameData(first.hero, on)).toEqual({ startup: 0, active: first.stayTicks, recovery: ASSIST_COOLDOWN_TICKS - first.stayTicks, startupKnown: false });
  });
  it('is undefined for an unknown hero', () => {
    expect(assistFrameData('nobody', on)).toBeUndefined();
  });
});

describe('teamHyperFrameData', () => {
  it('is undefined while the feature is off', () => {
    expect(teamHyperFrameData({ enabled: false, windowTicks: 50 })).toBeUndefined();
  });
  it('defaults to the core DELAYED_HYPER data (the row follows the core flag)', () => {
    expect(teamHyperFrameData()).toEqual(teamHyperFrameData({ enabled: DELAYED_HYPER_ENABLED, windowTicks: DELAYED_HYPER_WINDOW_TICKS }));
    expect(teamHyperFrameData({ enabled: true, windowTicks: DELAYED_HYPER_WINDOW_TICKS })?.active).toBe(DELAYED_HYPER_WINDOW_TICKS);
  });
  it('maps the chain window to active, startup unknown, recovery 0', () => {
    expect(teamHyperFrameData({ enabled: true, windowTicks: 50 })).toEqual({ startup: 0, active: 50, recovery: 0, startupKnown: false });
  });
});
