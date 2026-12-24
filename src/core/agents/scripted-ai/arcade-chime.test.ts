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
import { CHIME_OWNER, RESONANCE_CHIME_ENABLED } from '../../data/arcade-traps';
import {
  ARCADE_AI_CHIME_ESCAPE_ON, ARCADE_AI_CHIME_MAX_PX, ARCADE_AI_CHIME_MIN_PX, ARCADE_AI_CHIME_ON, ARCADE_AI_CHIME_STEP_PX, CHIME_RING2_HALF_PX,
  chimeEscape, chimePlantWanted,
} from './arcade-chime';

const pf = arcadePlayfield();
const ring = (ringIn: number | undefined, own = false): TrapView => ({
  kind: TrapKind.gust, x: 600, y: 300, own, armIn: 0, left: ringIn ?? 0, ...(ringIn !== undefined && { ringIn }),
});
const box = (x: number, y = 300) => ({ x, y, w: 80, h: 80 });

describe('chimeEscape (flag-gated, live)', () => {
  it('is live by default (go-live at SIM_VERSION 176) and off when passed false', () => {
    expect(ARCADE_AI_CHIME_ESCAPE_ON).toBe(true);
    expect(chimeEscape(AI_HARD, box(600), [ring(40)], pf)).toBeDefined();
    expect(chimeEscape(AI_HARD, box(600), [ring(40)], pf, false)).toBeUndefined();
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

describe('chimePlantWanted (flag-gated, live)', () => {
  const me = { x: 380, y: 280, w: 40, h: 40 };
  const at = (cx: number) => ({ x: cx - 20, y: 280, w: 40, h: 40 });
  const gust = { kind: TrapKind.gust, x: 0, y: 0, own: true, armIn: 0, left: 100 };
  const want = (opp = at(400 + 110), o: { guard?: boolean; traps?: TrapView[]; hero?: string } = {}) =>
    chimePlantWanted(o.hero ?? CHIME_OWNER, me, opp, o.guard ?? false, o.traps ?? [], true, true);

  it('is live by default (go-live at SIM_VERSION 176) and false with either flag off', () => {
    expect(ARCADE_AI_CHIME_ON).toBe(true);
    expect(RESONANCE_CHIME_ENABLED).toBe(true);
    expect(chimePlantWanted(CHIME_OWNER, me, at(510), false, [])).toBe(true);
    expect(chimePlantWanted(CHIME_OWNER, me, at(510), false, [], false, true)).toBe(false);
    expect(chimePlantWanted(CHIME_OWNER, me, at(510), false, [], true, false)).toBe(false);
  });
  it('plants for Echo on a closing foe in the band', () => {
    expect(want()).toBe(true);
    expect(want(at(400 + ARCADE_AI_CHIME_MIN_PX))).toBe(true);
    expect(want(at(400 - ARCADE_AI_CHIME_MAX_PX))).toBe(true);
  });
  it('is false for another hero', () => {
    expect(want(undefined, { hero: 'morblass' })).toBe(false);
  });
  it('is false for a guarding foe', () => {
    expect(want(undefined, { guard: true })).toBe(false);
  });
  it('is false with an own Gust live, true with a foe Gust', () => {
    expect(want(undefined, { traps: [gust] })).toBe(false);
    expect(want(undefined, { traps: [{ ...gust, own: false }] })).toBe(true);
  });
  it('is false for a foe too far or too close', () => {
    expect(want(at(400 + ARCADE_AI_CHIME_MAX_PX + 1))).toBe(false);
    expect(want(at(400 + ARCADE_AI_CHIME_MIN_PX - 1))).toBe(false);
  });
});
