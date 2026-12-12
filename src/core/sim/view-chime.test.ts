import { describe, expect, it } from 'vitest';
import { CHIME_RING_GAP_TICKS, TRAP_ARM_TICKS, TrapKind } from '../data/arcade';
import { characterId } from '../data/ids';
import { DEFAULT_SIM_FLAGS } from '../flags';
import { now } from './clock';
import { EventSink } from './events';
import { createMatch, type MatchSetup } from './match';
import { ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeT, ArcadeW, TRAP_STRIDE, TRAP_TABLE, TrapF } from './state';
import { step } from './step';
import { Press } from './systems/arcade/buffer';
import { skipIntro } from './systems/arcade/round-testkit';
import { castTrap, stepTraps } from './systems/arcade/trap';
import { createRenderView } from './view';
import type { SimWorld } from './world';

const T = (slot: number, f: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE + f;

function duel(): SimWorld {
  const setup: MatchSetup = {
    simVersion: 149, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('echo'), xp: 1 }],
    p2: [{ character: characterId('fiara'), xp: 1 }],
  };
  const w = skipIntro(createMatch(setup));
  const s = w.state;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = 4;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
  s.x[0] = 300; s.y[0] = 300; s.dir[0] = 0;
  s.x[1] = 900; s.y[1] = 360; s.dir[1] = 4;
  s.hp[1] = 10_000;
  return w;
}

function plant(w: SimWorld, chime: boolean): void {
  const s = w.state;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressTick + Press.trap] = now(s) + 1;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] = (s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] ?? 0) & ~(1 << Press.trap);
  castTrap(w, new EventSink(s.world[0] ?? 0), 0, false, false, false, false, false, false, chime);
}

const run = (w: SimWorld, chime: boolean): void => {
  stepTraps(w, new EventSink(now(w.state)), false, false, false, false, false, false, chime);
};

describe('RenderArcade.trapRing (Resonance Chime stage 2, dark)', () => {
  it('flag off: every entry is -1 over a scripted match', () => {
    const w = duel();
    const v = createRenderView(w);
    plant(w, false);
    for (let i = 0; i < 300; i++) {
      step(w, [0, 0]);
      const ring = v.arcade()?.trapRing ?? [];
      expect(ring.length).toBeGreaterThan(0);
      expect(ring.every((r) => r === -1)).toBe(true);
    }
  });

  it('flag on: reads 50 after ring 1, counts down, then -1 after ring 2; reuses one array', () => {
    const w = duel();
    const s = w.state;
    const v = createRenderView(w);
    const first = v.arcade()?.trapRing;
    plant(w, true);
    for (let i = 0; i < TRAP_ARM_TICKS; i++) step(w, [0, 0]);
    expect(v.arcade()?.trapRing[0]).toBe(-1); // stage 1
    s.x[1] = s.arcade[T(0, TrapF.x)] ?? 0; s.y[1] = s.arcade[T(0, TrapF.y)] ?? 0;
    run(w, true); // ring 1
    expect(v.arcade()?.trapRing[0]).toBe(CHIME_RING_GAP_TICKS);
    expect(v.arcade()?.trapRing).toBe(first);
    s.arcade[T(0, TrapF.endAt)] = now(s) + 20;
    expect(v.arcade()?.trapRing[0]).toBe(20);
    s.x[1] = (s.arcade[T(0, TrapF.x)] ?? 0) + 28 + 62;
    s.arcade[T(0, TrapF.endAt)] = now(s);
    run(w, true); // ring 2
    expect(s.arcade[T(0, TrapF.kind)]).toBe(0);
    expect(v.arcade()?.trapRing[0]).toBe(-1);
  });

  it('a stage-2 slot of another owner or kind still reads -1', () => {
    const w = duel();
    const s = w.state;
    const v = createRenderView(w);
    // slot 0: a non-Echo owner (entity 1) Gust at armAt -1 (Dust Devil style); slot 1: Echo-owned non-Gust at armAt -1 (Slime / Lava style)
    for (const [slot, kind, owner] of [[0, TrapKind.gust, 1], [1, TrapKind.minion, 0]] as const) {
      s.arcade[T(slot, TrapF.kind)] = kind;
      s.arcade[T(slot, TrapF.owner)] = owner;
      s.arcade[T(slot, TrapF.armAt)] = -1;
      s.arcade[T(slot, TrapF.endAt)] = now(s) + 40;
    }
    // slot 2: Stone Shell style, -hp in armAt, non-Echo owner
    s.arcade[T(2, TrapF.kind)] = TrapKind.gust;
    s.arcade[T(2, TrapF.owner)] = 1;
    s.arcade[T(2, TrapF.armAt)] = -300;
    s.arcade[T(2, TrapF.endAt)] = now(s) + 40;
    expect(v.arcade()?.trapRing.slice(0, 3)).toEqual([-1, -1, -1]);
    s.arcade[T(0, TrapF.owner)] = 0; // the same Gust owned by Echo is the chime
    expect(v.arcade()?.trapRing[0]).toBe(40);
  });
});
