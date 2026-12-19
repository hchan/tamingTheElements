import { describe, expect, it } from 'vitest';
import { AssistEnd } from '../data/arcade';
import { ASSIST_END_NAMES, assistEndName, assistObservation } from './observation-assist';
import { ASSIST_T, ASSIST_TEAM_BASE, AssistT, AssistPhase, World, createSimState } from '../sim/state';

describe('observation-assist audit', () => {
  it('is undefined when the assist block is absent', () => {
    expect(assistObservation(createSimState(0, true), 0)).toBeUndefined();
  });
  it('own is the requested side and opponent the other; canCall needs phase 0 and readyIn 0', () => {
    const s = createSimState(0, true, false, false, true);
    s.world[World.tick] = 10;
    const b1 = ASSIST_TEAM_BASE + ASSIST_T;
    s.assist[b1 + AssistT.assistant] = 4;
    s.assist[b1 + AssistT.readyAt] = 15;
    const o0 = assistObservation(s, 0);
    const o1 = assistObservation(s, 1);
    expect(o0?.own.assistant).toBe(-1);
    expect(o0?.opponent.assistant).toBe(3);
    expect(o1?.own.assistant).toBe(3);
    expect(o1?.opponent.assistant).toBe(-1);
    expect(o0?.canCall).toBe(true);
    expect(o1?.canCall).toBe(false);
    s.world[World.tick] = 15;
    expect(assistObservation(s, 1)?.canCall).toBe(true);
    s.assist[ASSIST_TEAM_BASE + AssistT.phase] = AssistPhase.staying;
    expect(assistObservation(s, 0)?.canCall).toBe(false);
  });
  it('end names map each reason and unknown values give unknown', () => {
    expect(ASSIST_END_NAMES).toEqual({ 0: 'left', 1: 'hit', 2: 'koSwap', 3: 'roundReset' });
    expect([AssistEnd.left, AssistEnd.hit, AssistEnd.koSwap, AssistEnd.roundReset].map(assistEndName)).toEqual(['left', 'hit', 'koSwap', 'roundReset']);
    expect(assistEndName(4)).toBe('unknown');
    expect(assistEndName(-1)).toBe('unknown');
  });
});
