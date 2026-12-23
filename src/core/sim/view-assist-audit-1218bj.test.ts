import { describe, expect, it } from 'vitest';
import { characterId } from '../data/ids';
import { DEFAULT_SIM_FLAGS } from '../flags';
import { now } from './clock';
import { createMatch } from './match';
import { ARCADE_WORLD_BASE, ArcadeW, ASSIST_T, ASSIST_TEAM_BASE, AssistT, type SimState } from './state';
import { assistView } from './view-assist';

const r = [{ character: characterId('pax'), xp: 1 }];

function build(assist: boolean): SimState {
  return createMatch({
    simVersion: 166,
    seed: 5,
    flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, yAssist: assist },
    chapter: 1,
    difficulty: 1,
    p1: r,
    p2: r,
  }).state;
}

const at = (team: number, f: number): number => ASSIST_TEAM_BASE + team * ASSIST_T + f;

describe('view-assist mutation audit (1218bj)', () => {
  it('returns an empty frozen list without the assist block', () => {
    const v = assistView(build(false));
    expect(v).toHaveLength(0);
    expect(assistView(build(false))).toBe(v);
  });

  it('decodes each team from its own stride, assistant as id - 1', () => {
    const s = build(true);
    const g = now(s);
    s.assist[at(0, AssistT.phase)] = 1;
    s.assist[at(0, AssistT.assistant)] = 4;
    s.assist[at(0, AssistT.readyAt)] = g + 7;
    s.assist[at(1, AssistT.phase)] = 2;
    s.assist[at(1, AssistT.assistant)] = 0;
    s.assist[at(1, AssistT.pressTick)] = g + 1;
    const v = assistView(s);
    expect(v).toHaveLength(2);
    expect(v[0]).toEqual({ phase: 1, readyIn: 7, assistant: 3, pressPending: false });
    expect(v[1]).toEqual({ phase: 2, readyIn: 0, assistant: -1, pressPending: true });
  });

  it('readyIn is readyAt minus now and floors at 0 once past', () => {
    const s = build(true);
    s.arcade[ARCADE_WORLD_BASE + ArcadeW.gameTick] = 40;
    const g = now(s);
    expect(g).toBe(40);
    s.assist[at(0, AssistT.readyAt)] = g + 1;
    s.assist[at(1, AssistT.readyAt)] = g;
    expect(assistView(s)[0]?.readyIn).toBe(1);
    expect(assistView(s)[1]?.readyIn).toBe(0);
    s.assist[at(0, AssistT.readyAt)] = g - 9;
    expect(assistView(s)[0]?.readyIn).toBe(0);
  });

  it('pressPending is true for any nonzero pressTick and the view is read-only', () => {
    const s = build(true);
    s.assist[at(0, AssistT.pressTick)] = 1;
    const before = Array.from(s.assist);
    expect(assistView(s)[0]?.pressPending).toBe(true);
    expect(assistView(s)[1]?.pressPending).toBe(false);
    expect(Array.from(s.assist)).toEqual(before);
  });
});
