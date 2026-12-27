import { describe, expect, it } from 'vitest';
import type { AssistKind } from '../../data/arcade-assist';
import { ASSIST_AI_RANGE_PX } from '../../data/arcade-assist';
import { RoundPhase } from '../../data/arcade';
import { Cmd } from '../../sim/commands';
import type { ArcadeView } from '../agent';
import type { AssistObservation } from '../observation-assist';
import { AI_EASY, AI_HARD, AI_NORMAL, type ArcadeAiLevel } from './arcade-ai-knobs';
import { ArcadeTactics } from './arcade';
import { ARCADE_AI_ASSIST_ON, ARCADE_AI_ASSIST_PARTNER_MIN_PM, assistCall } from './arcade-assist-call';
import { fighter, shotIn, view } from './arcade-test-kit';

const team = { phase: 0, readyIn: 0, assistant: -1, pressPending: false };
const obs = (o: Partial<AssistObservation['own']> = {}, canCall = true): AssistObservation => ({ own: { ...team, ...o }, opponent: team, canCall });
const READY: Partial<ArcadeView> = { assist: obs(), partnerPm: 900, phase: RoundPhase.fight, prevCmd: 0 };
// The kit puts the foe 500 px away; move it inside the range.
const NEAR = fighter(200 + ASSIST_AI_RANGE_PX, 300);
const arc = (v: ReturnType<typeof view>): ArcadeView => v.arcade as ArcadeView;
const call = (o: Partial<ArcadeView>, lvl: ArcadeAiLevel = AI_HARD, cmd = 0, on = true): number => {
  const v = view({ ...READY, ...o }, 0, undefined, NEAR);
  return assistCall(lvl, v, arc(v), cmd, on);
};

describe('assistCall', () => {
  it('ships on', () => {
    expect(ARCADE_AI_ASSIST_ON).toBe(true);
    expect(ARCADE_AI_ASSIST_PARTNER_MIN_PM).toBe(400);
  });
  it('the default follows the shipped knob; knob off: never presses', () => {
    const v = view({ ...READY }, 0, undefined, NEAR);
    expect(assistCall(AI_HARD, v, arc(v), 0)).toBe(Cmd.assist);
    expect(call({}, AI_HARD, 0, false)).toBe(0);
  });
  it('never for Easy', () => {
    expect(call({}, AI_EASY)).toBe(0);
  });
  it('Normal and Hard press and keep the other bits', () => {
    for (const lvl of [AI_NORMAL, AI_HARD] as const) expect(call({}, lvl, Cmd.primary | Cmd.left)).toBe(Cmd.primary | Cmd.left | Cmd.assist);
  });
  it('one failing condition per row: no press', () => {
    const rows: Partial<ArcadeView>[] = [
      { assist: undefined }, { assist: obs({}, false) }, { assist: obs({ pressPending: true }) }, { phase: RoundPhase.intro },
      { selfStun: 3 }, { selfBlockStun: 3 }, { freeze: 2 }, { superActive: true }, { prevCmd: Cmd.assist },
      { partnerPm: ARCADE_AI_ASSIST_PARTNER_MIN_PM - 1 }, { partnerPm: -1 }, { shots: [shotIn(5)] },
    ];
    for (const o of rows) expect(call(o), JSON.stringify(o)).toBe(0);
    for (const bit of [Cmd.super, Cmd.guard, Cmd.swap1, Cmd.swap2]) expect(call({}, AI_HARD, bit), String(bit)).toBe(bit);
  });
  it('foe out of range: no press; at the range: press', () => {
    const far = view({ ...READY }, 0, undefined, fighter(200 + ASSIST_AI_RANGE_PX + 1, 300));
    expect(assistCall(AI_HARD, far, arc(far), 0, true)).toBe(0);
    expect(call({})).toBe(Cmd.assist);
  });
  it('pipeline: the shipped ArcadeTactics adds Assist on Normal and Hard, Easy never; with the knob off none do', () => {
    const v = view({ ...READY }, 0, undefined, NEAR);
    const shipped = (lvl: ArcadeAiLevel): number => new ArcadeTactics(lvl).apply(v, 0) & Cmd.assist;
    expect(shipped(AI_EASY)).toBe(0);
    expect(shipped(AI_NORMAL)).toBe(Cmd.assist);
    expect(shipped(AI_HARD)).toBe(Cmd.assist);
    const off = (lvl: ArcadeAiLevel): number => new ArcadeTactics(lvl, undefined, false, ['none', 'none'], true, false, false, false, 0, false).apply(v, 0) & Cmd.assist;
    for (const lvl of [AI_EASY, AI_NORMAL, AI_HARD] as const) expect(off(lvl)).toBe(0);
  });
});

describe('assistCall per kind (S12b)', () => {
  const at = (kind: AssistKind | undefined, oppX: number, oppY = 300, selfHp = 100): number => {
    const v = view({ ...READY, assist: { ...obs(), ...(kind !== undefined && { kind }) } }, 0, { ...fighter(200, 300), hp: selfHp }, fighter(oppX, oppY));
    return assistCall(AI_HARD, v, arc(v), 0, true);
  };
  const CLOSE = 300; // centre distance 100
  const MID = 600; // centre distance 400
  it('pressure: only up close', () => {
    expect(at('pressure', CLOSE)).toBe(Cmd.assist);
    expect(at('pressure', MID)).toBe(0);
  });
  it('projectile and trap: only at range, inside the call range', () => {
    for (const k of ['projectile', 'trap'] as const) {
      expect(at(k, MID), k).toBe(Cmd.assist);
      expect(at(k, CLOSE), k).toBe(0);
      expect(at(k, 200 + ASSIST_AI_RANGE_PX + 1), k).toBe(0);
    }
  });
  it('antiAir: only when the foe is airborne', () => {
    expect(at('antiAir', 400, 150)).toBe(Cmd.assist);
    expect(at('antiAir', 400, 300)).toBe(0);
  });
  it('heal: only when the caller is low, at any distance', () => {
    expect(at('heal', 2000, 300, 40)).toBe(Cmd.assist);
    expect(at('heal', CLOSE, 300, 100)).toBe(0);
    expect(at('heal', CLOSE, 300, 50)).toBe(0);
  });
  it('no kind in the view keeps the generic S12 rule', () => {
    expect(at(undefined, CLOSE)).toBe(Cmd.assist);
    expect(at(undefined, MID)).toBe(Cmd.assist);
  });
});
