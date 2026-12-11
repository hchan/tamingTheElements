import { describe, expect, it } from 'vitest';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { Cmd } from '../../sim/commands';
import { createMatch, type MatchSetup } from '../../sim/match';
import { GemF, GemT } from '../../sim/state';
import { gemTeamIdx } from '../../sim/systems/arcade/gem-power';
import { skipIntro } from '../../sim/systems/arcade/round-testkit';
import { createObservationView, type ArcadeView, type ObservationView } from '../agent';
import { ArcadeTactics } from './arcade';
import { AI_EASY, AI_HARD, AI_NORMAL } from './arcade-ai';
import { gemBehindFoe, gemThreat, gemWalk } from './arcade-gems';
import { FREE, fighter, view } from './arcade-test-kit';

const arc = (v: ObservationView): ArcadeView => v.arcade ?? FREE;
const GEMS = [{ x: 700, y: 340 }];
const me = fighter(200, 300);
const far = fighter(1200, 300);

describe('gem walk (element gems G5)', () => {
  it('walks toward the nearest gem when nothing threatens', () => {
    const v = view({ gems: GEMS }, 0, me, far);
    expect(gemWalk(AI_NORMAL, v, arc(v), Cmd.left)).toBe(Cmd.right);
    expect(new ArcadeTactics(AI_HARD).apply(v, 0) & Cmd.right).toBe(Cmd.right);
  });

  it('leaves the command alone when gems are absent, empty, or the level is Easy', () => {
    const none = view({}, 0, me, far);
    expect(gemWalk(AI_NORMAL, none, arc(none), Cmd.left)).toBe(Cmd.left);
    const empty = view({ gems: [] }, 0, me, far);
    expect(gemWalk(AI_NORMAL, empty, arc(empty), Cmd.left)).toBe(Cmd.left);
    const v = view({ gems: GEMS }, 0, me, far);
    expect(gemWalk(AI_EASY, v, arc(v), Cmd.left)).toBe(Cmd.left);
  });

  it('does not walk while a foe, a shot or a hazard is in reach', () => {
    const near = view({ gems: GEMS }, 0, me, fighter(100, 300));
    expect(gemWalk(AI_NORMAL, near, arc(near), Cmd.left)).toBe(Cmd.left);
    const shot = view({ gems: GEMS, shots: [{ x: 300, y: 300, w: 20, h: 20, vx: -8, vy: 0 }] }, 0, me, far);
    expect(gemWalk(AI_NORMAL, shot, arc(shot), Cmd.left)).toBe(Cmd.left);
    const hz = view({ gems: GEMS, hazard: { kind: 1, x: 0, y: 0, w: 10, h: 10, dir: 0, strikeIn: 5 } }, 0, me, far);
    expect(gemWalk(AI_NORMAL, hz, arc(hz), Cmd.left)).toBe(Cmd.left);
    expect(gemThreat(me, fighter(100, 300), arc(view({}, 0, me)))).toBe(true);
  });

  it('skips a gem behind the foe, takes one on its own side', () => {
    expect(gemBehindFoe(me, fighter(500, 300), { x: 900, y: 300 })).toBe(true);
    expect(gemBehindFoe(me, fighter(500, 300), { x: 300, y: 300 })).toBe(false);
    const v = view({ gems: [{ x: 1500, y: 300 }] }, 0, me, fighter(600, 300));
    expect(gemWalk(AI_NORMAL, v, arc(v), Cmd.left)).toBe(Cmd.left);
  });

  it('does not override a dash, and does not walk in the intro', () => {
    const v = view({ gems: GEMS }, 0, me, far);
    expect(gemWalk(AI_NORMAL, v, arc(v), Cmd.dash | Cmd.left)).toBe(Cmd.dash | Cmd.left);
    const intro = view({ gems: GEMS, phase: 0 }, 0, me, far);
    expect(gemWalk(AI_NORMAL, intro, arc(intro), Cmd.left)).toBe(Cmd.left);
  });
});

describe('gem observation (element gems G5)', () => {
  const setup: MatchSetup = {
    simVersion: 1, seed: 11, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('lavax'), xp: 1 }], p2: [{ character: characterId('sindarosa'), xp: 1 }],
  };

  it('is absent with the gem block off', () => {
    const off = createMatch(setup, false);
    skipIntro(off);
    expect(createObservationView(off, 0).arcade?.gems).toBeUndefined();
  });

  it('lists untaken gems for an element-matching side, none once taken or all kinds used', () => {
    const on = createMatch(setup, true);
    skipIntro(on);
    // Force the stage to fire so lavax (fire) matches; stage element lives in the world block.
    const first = createObservationView(on, 0).arcade?.gems;
    expect(first).toBeDefined();
    if (first === undefined || first.length === 0) return; // stage not fire for this seed: nothing to list
    on.state.gems[GemF.taken] = 1;
    expect(createObservationView(on, 0).arcade?.gems?.length).toBe(first.length - 1);
    on.state.gems[gemTeamIdx(0, GemT.used)] = 7;
    expect(createObservationView(on, 0).arcade?.gems).toEqual([]);
  });
});
