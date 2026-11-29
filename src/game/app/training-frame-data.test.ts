import { describe, expect, it } from 'vitest';
import { ALL_ABILITIES, type RenderView } from '@core/index';
import { frameDataFor, LastCastTracker } from './training-frame-data';

const viewOf = (
  slots: { sprite: string; readyTick: number; cooldownTicks: number }[],
): RenderView => ({ actionBar: () => ({ abilities: slots }) }) as unknown as RenderView;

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
  const sprite = ALL_ABILITIES[0]?.sprite ?? '';
  it('stays silent on first sight, reports a cast when readyTick advances', () => {
    const t = new LastCastTracker();
    expect(t.poll(viewOf([{ sprite, readyTick: 0, cooldownTicks: 50 }]))).toBeUndefined();
    expect(t.poll(viewOf([{ sprite, readyTick: 0, cooldownTicks: 50 }]))).toBeUndefined();
    expect(t.poll(viewOf([{ sprite, readyTick: 60, cooldownTicks: 50 }]))).toEqual(
      frameDataFor(sprite, 50),
    );
    expect(t.poll(viewOf([{ sprite, readyTick: 60, cooldownTicks: 50 }]))).toBeUndefined();
  });
  it('ignores a view without an action bar', () => {
    expect(
      new LastCastTracker().poll({ actionBar: () => undefined } as unknown as RenderView),
    ).toBeUndefined();
  });
});
