import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * FREEZE_RIDER_ENABLED (ideas/done/freeze-rider-ability-dark.md): with the switch on and withCrowdControl on, a landed Kelp Lash hit
 * freezes its victim; a second freeze in the DR window is halved; switch off (the shipped default) adds no row and no freeze.
 */
async function load(enabled: boolean) {
  vi.resetModules();
  vi.doMock('../../src/core/data/arcade', async (orig) => ({ ...(await orig<object>()), FREEZE_RIDER_ENABLED: enabled }));
  const arcade = await import('../../src/core/data/arcade');
  const all = await import('../../src/core/data/abilities-all');
  const ids = await import('../../src/core/data/ids');
  const flags = await import('../../src/core/flags');
  const clock = await import('../../src/core/sim/clock');
  const events = await import('../../src/core/sim/events');
  const match = await import('../../src/core/sim/match');
  const status = await import('../../src/core/sim/systems/status');
  const hitMod = await import('../../src/core/sim/systems/arcade/hit');
  const kit = await import('../../src/core/sim/systems/arcade/round-testkit');
  const KELP = all.ALL_ABILITIES.findIndex((d) => d.id === 'kelp-lash');
  const PLAIN = all.ALL_ABILITIES.findIndex((d) => d.id !== 'kelp-lash');
  const w = kit.skipIntro(match.createMatch({
    simVersion: 70, seed: 9, flags: { ...flags.DEFAULT_SIM_FLAGS, rulesetArcade: true, withCrowdControl: true }, chapter: 1, difficulty: 1,
    p1: [{ character: ids.characterId('pax'), xp: 1 }], p2: [{ character: ids.characterId('sindarosa'), xp: 1 }],
  }));
  const s = w.state;
  s.x[0] = 300; s.y[0] = 300; s.x[1] = 600; s.y[1] = 300;
  const hitWith = (def: number) => {
    const sk = new events.EventSink(clock.now(s));
    hitMod.applyArcadeHit(w, sk, 1, 1, 0, 5, def, 0);
    return [...sk.events];
  };
  const frozen = (): boolean => status.hasStatus(s, 0, status.StatusId.frozen);
  return { arcade, events, frozen, kelp: () => hitWith(KELP), plain: () => hitWith(PLAIN) };
}

afterEach(() => { vi.doUnmock('../../src/core/data/arcade'); vi.resetModules(); });

describe('freeze rider (dark flag)', () => {
  it('ships off (the row is in the table, readers skip it)', async () => {
    const real = await import('../../src/core/data/arcade');
    expect(real.FREEZE_RIDER_ENABLED).toBe(false);
    expect(real.CC_RIDERS.filter((r) => r.kind === real.CcKind.frozen)).toHaveLength(1);
  });

  it('flag off: a Kelp Lash hit does not freeze', async () => {
    const { kelp, frozen } = await load(false);
    kelp();
    expect(frozen()).toBe(false);
  });

  it('flag on: one row, Kelp Lash only (no iced rider); a hit freezes for CC_FREEZE_TICKS', async () => {
    const { arcade, kelp, frozen, events } = await load(true);
    expect(arcade.CC_RIDERS.filter((r) => r.kind === arcade.CcKind.frozen)).toEqual([{ slug: 'kelp-lash', kind: arcade.CcKind.frozen, ticks: arcade.CC_FREEZE_TICKS }]);
    expect(arcade.CC_RIDERS.filter((r) => r.kind === arcade.CcKind.iced).some((r) => r.slug === 'kelp-lash')).toBe(false);
    const evs = kelp();
    expect(frozen()).toBe(true);
    expect(evs.find((e) => e.kind === events.SimEventKind.ccStarted)).toMatchObject({ id: 0, cc: arcade.CcKind.frozen, ticks: arcade.CC_FREEZE_TICKS, level: 0 });
  });

  it('flag on: a second freeze is halved (diminishing returns)', async () => {
    const { arcade, kelp, plain, frozen, events } = await load(true);
    kelp();
    plain(); // the next landed hit breaks the first freeze
    expect(frozen()).toBe(false);
    const evs = kelp();
    expect(frozen()).toBe(true);
    expect(evs.find((e) => e.kind === events.SimEventKind.ccStarted)).toMatchObject({ cc: arcade.CcKind.frozen, level: 1, ticks: arcade.CC_FREEZE_TICKS >> 1 });
  });
});
