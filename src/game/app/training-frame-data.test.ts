import { describe, expect, it } from 'vitest';
import { ALL_ABILITIES, type RenderView } from '@core/index';
/** Values of src/core/data/arcade.ts (FUN-DESIGN 2.7, 2.8; only DASH_TICKS is exported from core, a deep import breaks the layering rule). */
const DASH_INVULN_FROM = 2;
const DASH_INVULN_TO = 7;
const DASH_RECOVERY_TICKS = 6;
const PARRY_TICKS = 8;
const PARRY_LOCK_TICKS = 20;
import {
  DASH_PHASES,
  dashFrameData,
  frameDataFor,
  GUARD_PHASES,
  guardFrameData,
  LastCastTracker,
} from './training-frame-data';

const sprite = ALL_ABILITIES[0]?.sprite ?? '';
const viewOf = (
  slots: { sprite: string; readyTick: number; cooldownTicks: number }[],
): RenderView => ({ actionBar: () => ({ abilities: slots }), arcade: () => undefined }) as unknown as RenderView;

describe('frameDataFor', () => {
  it('maps delay, duration and the rest of the cooldown', () => {
    const d = ALL_ABILITIES.find(
      (a) => a.delayAfterAttackTicks !== undefined && a.durationTicks !== undefined,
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
    expect(none ?? some).toBeDefined();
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
      new LastCastTracker().poll({ actionBar: () => undefined, arcade: () => undefined } as unknown as RenderView),
    ).toBeUndefined();
  });
});

interface Fake {
  dash?: number;
  guarding?: boolean;
  capture?: { sprite: string; readyTick: number; cooldownTicks: number };
  arcade?: boolean;
}
const fullView = (f: Fake, slots: { sprite: string; readyTick: number; cooldownTicks: number }[] = []) =>
  ({
    actionBar: () => ({ abilities: slots, capture: f.capture }),
    arcade: () =>
      f.arcade === false
        ? undefined
        : { active: () => 3, dashIn: () => f.dash ?? 0, guarding: () => f.guarding ?? false },
  }) as unknown as RenderView;

describe('Dash and Guard frame data', () => {
  it('mirrors the data file values', () => {
    expect(DASH_PHASES).toEqual({ invulnFrom: DASH_INVULN_FROM, invulnTo: DASH_INVULN_TO, recovery: DASH_RECOVERY_TICKS });
    expect(GUARD_PHASES).toEqual({ parryTicks: PARRY_TICKS, parryLock: PARRY_LOCK_TICKS });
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
    const view = {
      actionBar: (team: number) => {
        asked.push(team);
        return { abilities: [] };
      },
      arcade: () => ({ active: () => 5, dashIn: () => (asked.length > 1 ? 30 : 0), guarding: () => false }),
    } as unknown as RenderView;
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
