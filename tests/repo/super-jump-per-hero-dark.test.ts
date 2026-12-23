import { describe, expect, it, vi } from 'vitest';
import { SUPER_JUMP_COOLDOWN_TICKS, SUPER_JUMP_RECOVERY_TICKS } from '../../src/core/data/arcade';
import { SUPER_JUMP_COOLDOWN_OVERRIDE_TICKS, SUPER_JUMP_RECOVERY_OVERRIDE_TICKS, UNKNOWN_OVERRIDE_SLUGS, UNKNOWN_RECOVERY_SLUGS, superJumpCooldownTicks, superJumpRecoveryTicks } from '../../src/core/data/arcade-super-jump';
import { CHARACTERS } from '../../src/core/data/characters';
import { characterId } from '../../src/core/data/ids';
import { DEFAULT_SIM_FLAGS } from '../../src/core/flags';
import { now } from '../../src/core/sim/clock';
import { Cmd } from '../../src/core/sim/commands';
import { createMatch } from '../../src/core/sim/match';
import { ArcadeE } from '../../src/core/sim/state';
import { step } from '../../src/core/sim/step';
import { dashRecoveryTicks } from '../../src/core/sim/systems/arcade/stun';
import { skipIntro } from '../../src/core/sim/systems/arcade/round-testkit';

const flag = vi.hoisted(() => ({ on: false }));
vi.mock('../../src/core/data/arcade', async (orig) => {
  const m = await orig<typeof import('../../src/core/data/arcade')>();
  return new Proxy(m, { get: (t, k) => (k === 'SUPER_JUMP_ENABLED' ? flag.on : (Reflect.get(t, k) as unknown)) });
});

const defIdx = (slug: string): number => CHARACTERS.findIndex((c) => c.id === characterId(slug));

/** The tick a super jump by `slug` (team 0) makes its next dash ready, relative to the press tick. */
function readyAfter(slug: string, recovery = false): number {
  const world = skipIntro(createMatch({
    simVersion: 13, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(slug), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  }));
  const s = world.state;
  s.x[0] = 300; s.y[0] = 300; s.x[1] = 1500; s.y[1] = 900;
  const g0 = now(s);
  step(world, [Cmd.dash | Cmd.up | Cmd.down | Cmd.right, 0]);
  if (recovery) return dashRecoveryTicks(s, 0);
  return (s.arcade[ArcadeE.dashReadyAt] ?? 0) - g0;
}

describe('per-hero super jump cooldown (dark)', () => {
  it('the table names only real characters and only rokcore has an entry', () => {
    expect(UNKNOWN_OVERRIDE_SLUGS).toEqual([]);
    expect(Object.keys(SUPER_JUMP_COOLDOWN_OVERRIDE_TICKS)).toEqual(['rokcore']);
  });

  it('lookup: the override for rokcore, the global default for the others', () => {
    expect(superJumpCooldownTicks(defIdx('rokcore'))).toBe(SUPER_JUMP_COOLDOWN_OVERRIDE_TICKS['rokcore']);
    expect(superJumpCooldownTicks(defIdx('rokcore'))).not.toBe(SUPER_JUMP_COOLDOWN_TICKS);
    for (const c of CHARACTERS) if (c.id !== characterId('rokcore')) expect(superJumpCooldownTicks(defIdx(c.id))).toBe(SUPER_JUMP_COOLDOWN_TICKS);
  });

  it('applied by the dash (flag forced on): rokcore uses its override, sindarosa the default', () => {
    flag.on = true;
    try {
      expect(readyAfter('rokcore')).toBe(SUPER_JUMP_COOLDOWN_OVERRIDE_TICKS['rokcore']);
      expect(readyAfter('sindarosa')).toBe(SUPER_JUMP_COOLDOWN_TICKS);
    } finally {
      flag.on = false;
    }
  });
});

describe('per-hero super jump landing recovery (dark)', () => {
  it('the table names only real characters and only rokcore has an entry', () => {
    expect(UNKNOWN_RECOVERY_SLUGS).toEqual([]);
    expect(Object.keys(SUPER_JUMP_RECOVERY_OVERRIDE_TICKS)).toEqual(['rokcore']);
  });

  it('lookup: the override for rokcore, the global default for the others', () => {
    expect(superJumpRecoveryTicks(defIdx('rokcore'))).toBe(SUPER_JUMP_RECOVERY_OVERRIDE_TICKS['rokcore']);
    for (const c of CHARACTERS) if (c.id !== characterId('rokcore')) expect(superJumpRecoveryTicks(defIdx(c.id))).toBe(SUPER_JUMP_RECOVERY_TICKS);
  });

  it('applied by the dash recovery (flag forced on): rokcore uses its override, sindarosa the default', () => {
    flag.on = true;
    try {
      expect(readyAfter('rokcore', true)).toBe(SUPER_JUMP_RECOVERY_OVERRIDE_TICKS['rokcore']);
      expect(readyAfter('sindarosa', true)).toBe(SUPER_JUMP_RECOVERY_TICKS);
    } finally {
      flag.on = false;
    }
  });
});
