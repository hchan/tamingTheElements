import { describe, expect, it } from 'vitest';
import { BUFFER_TICKS } from '../data/arcade';
import { DEFAULT_SIM_FLAGS } from '../flags';
import { characterId } from '../data/ids';
import { now } from './clock';
import { createMatch } from './match';
import { ASSIST_T, ASSIST_TEAM_BASE, AssistT, TEAM_COUNT } from './state';
import { assistView } from './view-assist';

function world(assist = true) {
  return createMatch({
    simVersion: 166,
    seed: 3,
    flags: assist ? { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, yAssist: true } : { ...DEFAULT_SIM_FLAGS },
    chapter: 1,
    difficulty: 1,
    p1: [{ character: characterId('fiara'), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  });
}

describe('assistView field mapping', () => {
  it('returns one entry per team and decodes each field from its own slot', () => {
    const s = world().state;
    const g = now(s);
    const base = (t: number): number => ASSIST_TEAM_BASE + t * ASSIST_T;
    s.assist.fill(0, ASSIST_TEAM_BASE);
    s.assist[base(0) + AssistT.phase] = 2;
    s.assist[base(0) + AssistT.readyAt] = g + 40;
    s.assist[base(0) + AssistT.assistant] = 6;
    s.assist[base(0) + AssistT.pressTick] = g + 1;
    s.assist[base(1) + AssistT.phase] = 1;
    s.assist[base(1) + AssistT.readyAt] = g + 7;
    s.assist[base(1) + AssistT.assistant] = 3;
    s.assist[base(1) + AssistT.phaseUntil] = 999;
    const v = assistView(s);
    expect(v).toHaveLength(TEAM_COUNT);
    expect(v[0]).toEqual({ phase: 2, readyIn: 40, assistant: 5, pressPending: true });
    expect(v[1]).toEqual({ phase: 1, readyIn: 7, assistant: 2, pressPending: false });
  });

  it('clamps readyIn at zero once readyAt is in the past, and an empty slot reads assistant -1', () => {
    const s = world().state;
    s.assist.fill(0, ASSIST_TEAM_BASE);
    s.assist[ASSIST_TEAM_BASE + AssistT.readyAt] = now(s) - 25;
    const v = assistView(s)[0];
    expect(v?.readyIn).toBe(0);
    expect(v?.assistant).toBe(-1);
    expect(v?.phase).toBe(0);
    expect(v?.pressPending).toBe(false);
  });

  it('readyIn is measured against the current tick', () => {
    const s = world().state;
    s.assist.fill(0, ASSIST_TEAM_BASE);
    s.assist[ASSIST_TEAM_BASE + AssistT.readyAt] = now(s) + 10;
    expect(assistView(s)[0]?.readyIn).toBe(10);
  });

  it('returns the same frozen empty array when the block is absent', () => {
    const s = world(false).state;
    const a = assistView(s);
    expect(a).toHaveLength(0);
    expect(assistView(s)).toBe(a);
    expect(Object.isFrozen(a)).toBe(true);
  });
});

describe('assistView pressPending age rule', () => {
  it('a press older than BUFFER_TICKS is not pending; a fresh one is (the sim ages it out the same way)', () => {
    const s = world().state;
    const g = now(s);
    s.assist.fill(0, ASSIST_TEAM_BASE);
    const at = ASSIST_TEAM_BASE + AssistT.pressTick;
    s.assist[at] = g + 1; // pressed this tick
    expect(assistView(s)[0]?.pressPending).toBe(true);
    s.assist[at] = g + 1 - BUFFER_TICKS; // exactly BUFFER_TICKS old
    expect(assistView(s)[0]?.pressPending).toBe(true);
    s.assist[at] = g - BUFFER_TICKS; // BUFFER_TICKS + 1 old
    expect(assistView(s)[0]?.pressPending).toBe(false);
  });
});
