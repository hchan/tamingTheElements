import { describe, expect, it } from 'vitest';
import { arcadePlayfield, TRAP_BOX_PX, TrapKind } from '../../data/arcade';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { now } from '../../sim/clock';
import { Cmd } from '../../sim/commands';
import { createMatch } from '../../sim/match';
import { ARCADE_WORLD_BASE, TRAP_TABLE, TrapF } from '../../sim/state';
import { createObservationView, type TrapView } from '../agent';
import { AI_EASY, AI_HARD, AI_NORMAL } from './arcade-ai-knobs';
import { ARCADE_AI_CHIME_ESCAPE_ON, ARCADE_AI_CHIME_STEP_PX, CHIME_RING2_HALF_PX, chimeEscape } from './arcade-chime';

const pf = arcadePlayfield();
const ring = (ringIn: number | undefined, own = false): TrapView => ({
  kind: TrapKind.gust, x: 600, y: 300, own, armIn: 0, left: ringIn ?? 0, ...(ringIn !== undefined && { ringIn }),
});
const box = (x: number, y = 300) => ({ x, y, w: 80, h: 80 });

describe('chimeEscape (flag-gated, dark)', () => {
  it('is off by default', () => {
    expect(ARCADE_AI_CHIME_ESCAPE_ON).toBe(false);
    expect(chimeEscape(AI_HARD, box(600), [ring(40)], pf)).toBeUndefined();
  });

  it('flag on: steps out of the larger square when there is time, towards the nearest edge', () => {
    const cx = 600 + TRAP_BOX_PX / 2;
    expect(chimeEscape(AI_NORMAL, box(cx + 10), [ring(60)], pf, true)).toBe(Cmd.right);
    expect(chimeEscape(AI_HARD, box(cx - 90), [ring(60)], pf, true)).toBe(Cmd.left);
  });

  it('flag on: guards when it cannot get out in time; ignores Easy, own chimes, other traps and a fighter outside the square', () => {
    const self = box(600 + TRAP_BOX_PX / 2 - 40);
    expect(CHIME_RING2_HALF_PX).toBeGreaterThan(2 * ARCADE_AI_CHIME_STEP_PX);
    expect(chimeEscape(AI_HARD, self, [ring(2)], pf, true)).toBe(Cmd.guard);
    expect(chimeEscape(AI_EASY, self, [ring(40)], pf, true)).toBeUndefined();
    expect(chimeEscape(AI_HARD, self, [ring(40, true)], pf, true)).toBeUndefined();
    expect(chimeEscape(AI_HARD, self, [ring(undefined)], pf, true)).toBeUndefined();
    expect(chimeEscape(AI_HARD, box(0), [ring(40)], pf, true)).toBeUndefined();
  });
});

function worldWith(owner: string) {
  const world = createMatch({
    simVersion: 1, seed: 11, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(owner), xp: 1 }], p2: [{ character: characterId('treenoc'), xp: 1 }],
  });
  const b = ARCADE_WORLD_BASE + TRAP_TABLE;
  const a = world.state.arcade;
  a[b + TrapF.kind] = TrapKind.gust;
  a[b + TrapF.x] = 400;
  a[b + TrapF.y] = 320;
  a[b + TrapF.team] = 0;
  a[b + TrapF.armAt] = -1;
  a[b + TrapF.endAt] = now(world.state) + 30;
  a[b + TrapF.owner] = 0;
  return world;
}

describe('TrapView.ringIn', () => {
  it('is set for an Echo gust waiting on ring 2, not for a Dust Devil (also a gust with armAt < 0)', () => {
    expect(createObservationView(worldWith('echo'), 1).arcade?.traps[0]?.ringIn).toBe(30);
    expect(createObservationView(worldWith('cyclonius'), 1).arcade?.traps[0]).not.toHaveProperty('ringIn');
  });
});
