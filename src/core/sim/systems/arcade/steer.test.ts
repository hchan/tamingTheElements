import { afterEach, describe, expect, it } from 'vitest';
import { ALL_ABILITIES } from '../../../data/abilities-all';
import type { AbilityDef } from '../../../data/types';
import { CHARACTERS } from '../../../data/characters';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { DIR8_X, DIR8_Y } from '../../../math/dir8';
import { Cmd } from '../../commands';
import { createMatch } from '../../match';
import { step } from '../../step';
import { EntityKind, MAX_ENTITIES } from '../../state';
import type { SimWorld } from '../../world';
import { skipIntro } from './round-testkit';

const HERO = 'sindarosa';
const slug = CHARACTERS.find((c) => c.id === HERO)?.abilities[0] as string;
const idx = ALL_ABILITIES.findIndex((d) => d.id === slug);
const original = ALL_ABILITIES[idx] as AbilityDef;
const patchable = ALL_ABILITIES as unknown as AbilityDef[];

afterEach(() => {
  patchable[idx] = original;
});

function setup(steer?: { every: number; max: number }): { world: SimWorld; id: number } {
  patchable[idx] = steer ? ({ ...original, steerEveryTicks: steer.every, steerMaxTurns: steer.max } as AbilityDef) : original;
  const world = createMatch({
    simVersion: 123, seed: 5, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(HERO), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  });
  skipIntro(world);
  const s = world.state;
  s.x[0] = 100; s.y[0] = 400; s.x[1] = 5000; s.y[1] = 400;
  step(world, [Cmd.primary, 0]);
  for (let i = 0; i < MAX_ENTITIES; i++) if (s.kind[i] === EntityKind.projectile) return { world, id: i };
  throw new Error('no bolt');
}

/** Holds `cmd` for p1 for `ticks` ticks and records the bolt's dir after each. */
function dirs(world: SimWorld, id: number, cmd: number, ticks: number): number[] {
  const out: number[] = [];
  for (let t = 0; t < ticks; t++) {
    step(world, [cmd, 0]);
    out.push(world.state.dir[id] ?? -1);
  }
  return out;
}

describe('steerable bolt', () => {
  it('turns one dir8 step every N ticks towards the held direction and stops at the clamp', () => {
    const { world, id } = setup({ every: 3, max: 2 });
    const s = world.state;
    const spawn = s.expireTick[id] ?? -1;
    const seq = dirs(world, id, Cmd.up, 12);
    const changes = seq.map((d, i) => d - (i === 0 ? spawn : (seq[i - 1] as number)));
    expect(changes.filter((c) => c !== 0).every((c) => Math.abs(c) === 1)).toBe(true);
    expect(changes.filter((c) => c !== 0).length).toBe(2);
    expect(seq[seq.length - 1]).toBe((spawn + 2) % 8);
    expect(s.vx[id]).toBe((s.speed[id] ?? 0) * (DIR8_X[s.dir[id] ?? 0] ?? 0));
    expect(s.vy[id]).toBe((s.speed[id] ?? 0) * (DIR8_Y[s.dir[id] ?? 0] ?? 0));
  });

  it('respects steerMaxTurns 1', () => {
    const { world, id } = setup({ every: 2, max: 1 });
    const spawn = world.state.expireTick[id] ?? 0;
    expect(new Set(dirs(world, id, Cmd.up, 10))).toEqual(new Set([spawn, (spawn + 1) % 8]));
  });

  it('is deterministic', () => {
    const run = (): number[] => {
      const { world, id } = setup({ every: 2, max: 2 });
      const seq = dirs(world, id, Cmd.up, 8);
      return [...seq, world.state.x[id] ?? 0, world.state.y[id] ?? 0, world.state.vx[id] ?? 0, world.state.vy[id] ?? 0];
    };
    expect(run()).toEqual(run());
  });

  it('stops steering after a team change (parry)', () => {
    const { world, id } = setup({ every: 2, max: 2 });
    world.state.team[id] = 1;
    const spawn = world.state.dir[id] ?? 0;
    expect(new Set(dirs(world, id, Cmd.up, 8))).toEqual(new Set([spawn]));
  });

  it('a bolt without steer fields flies identically whatever is held, and stores nothing', () => {
    const a = setup();
    const b = setup();
    dirs(a.world, a.id, 0, 8);
    dirs(b.world, b.id, Cmd.up, 8);
    const [sa, sb] = [a.world.state, b.world.state];
    for (const f of ['x', 'y', 'vx', 'vy', 'dir', 'expireTick'] as const) expect(sb[f][b.id]).toBe(sa[f][a.id]);
    expect(sa.expireTick[a.id]).toBe(0);
  });
});
