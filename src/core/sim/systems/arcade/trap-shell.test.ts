import { describe, expect, it } from 'vitest';
import {
  SHELL_COOLDOWN_TICKS, SHELL_FRONT_PX, SHELL_HP, SHELL_LIFE_TICKS, STONE_SHELL_ENABLED, TRAP_ARM_TICKS, TRAP_BOX_PX, TrapKind, TrapReason,
} from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { EventSink, SimEventKind } from '../../events';
import { hash } from '../../hash';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_E, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, ArcadeW, TRAP_STRIDE, TRAP_TABLE, TrapF } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { Press } from './buffer';
import { skipIntro } from './round-testkit';
import { castTrap, stepTraps } from './trap';
import { shellBlocks } from './trap-shell';

const T = (slot: number, f: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE + f;
const A = (w: SimWorld, f: number): number => w.state.arcade[T(0, f)] ?? 0;

function duel(): SimWorld {
  const setup: MatchSetup = {
    simVersion: 149, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('rokcore'), xp: 1 }],
    p2: [{ character: characterId('fiara'), xp: 1 }],
  };
  const world = skipIntro(createMatch(setup));
  const s = world.state;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = 0;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
  s.x[0] = 300; s.y[0] = 300; s.dir[0] = 0;
  s.x[1] = 900; s.y[1] = 360; s.dir[1] = 4;
  s.hp[1] = 10_000;
  return world;
}

function plant(w: SimWorld, shell?: boolean): void {
  const s = w.state;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressTick + Press.trap] = now(s) + 1;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] = (s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] ?? 0) & ~(1 << Press.trap);
  const sink = new EventSink(now(s));
  if (shell === undefined) castTrap(w, sink, 0);
  else castTrap(w, sink, 0, false, false, false, false, false, false, false, shell);
}

function run(w: SimWorld, shell: boolean): void {
  stepTraps(w, new EventSink(now(w.state)), false, false, false, false, false, false, false, shell);
}

/** Plants and runs the trap pass until the shell is armed. */
function armed(): SimWorld {
  const w = duel();
  plant(w, true);
  for (let i = 0; i <= TRAP_ARM_TICKS; i++) { run(w, true); step(w, [0, 0]); }
  run(w, true);
  return w;
}

/** Puts an enemy shot (team 1) with `dmg` damage on the shell. */
function shotOn(w: SimWorld, dmg: number): number {
  const s = w.state;
  const id = 2;
  s.team[id] = 1; s.owner[id] = 1; s.hp[id] = dmg; s.w[id] = 10; s.h[id] = 10;
  s.x[id] = A(w, TrapF.x) + 5; s.y[id] = A(w, TrapF.y) + 5;
  return id;
}

describe('Stone Shell (Rokcore slot 3, live since SIM_VERSION 177)', () => {
  it('ships live', () => {
    expect(STONE_SHELL_ENABLED).toBe(true);
  });

  it('flag on: arms with life 300, cooldown 650 and hp 40', () => {
    const w = duel();
    const g = now(w.state);
    plant(w, true);
    expect(A(w, TrapF.kind)).toBe(TrapKind.spike);
    expect(A(w, TrapF.endAt)).toBe(g + TRAP_ARM_TICKS + SHELL_LIFE_TICKS);
    expect(w.state.arcade[0 * ARCADE_E + ArcadeE.trapReadyAt]).toBe(g + SHELL_COOLDOWN_TICKS);
    expect(A(armed(), TrapF.armAt)).toBe(-SHELL_HP);
  });

  it('flag on: follows its owner and does no damage to a foe on it', () => {
    const w = armed();
    const s = w.state;
    s.x[0] = 500; s.y[0] = 200;
    s.x[1] = A(w, TrapF.x); s.y[1] = A(w, TrapF.y);
    run(w, true);
    expect(A(w, TrapF.x)).toBe(Math.trunc(500 + (s.w[0] ?? 0) / 2 + SHELL_FRONT_PX - TRAP_BOX_PX / 2));
    expect(A(w, TrapF.kind)).toBe(TrapKind.spike);
    expect(s.hp[1]).toBe(10_000);
  });

  it('flag on: blocks a shot and breaks at 40 damage', () => {
    const w = armed();
    const s = w.state;
    const sink = new EventSink(now(s));
    expect(shellBlocks(s, sink, shotOn(w, 25), true)).toBe(true);
    expect(A(w, TrapF.armAt)).toBe(-15);
    expect(shellBlocks(s, sink, shotOn(w, 15), true)).toBe(true);
    expect(A(w, TrapF.kind)).toBe(0);
    expect(sink.events.filter((e) => e.kind === SimEventKind.projectileBlocked)).toHaveLength(2);
    expect(sink.events.some((e) => e.kind === SimEventKind.trapTriggered && e['reason'] === TrapReason.broken)).toBe(true);
  });

  it('flag off: shots pass, no shell, and the state differs from the live default run (the default is now on)', () => {
    const w = duel();
    plant(w, false);
    const x = duel();
    plant(x);
    expect(hash(w.state)).not.toBe(hash(x.state));
    expect(shellBlocks(w.state, new EventSink(0), shotOn(w, 40), false)).toBe(false);
  });
});
