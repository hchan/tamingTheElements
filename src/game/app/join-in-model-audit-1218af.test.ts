import { describe, expect, it } from 'vitest';
import type { CharacterId } from '@core/index';
import { JOIN_IN_START, joinInPrompt, joinInStep, joinedHero, type JoinInState } from './join-in-model';

const H = 'fiara' as CharacterId;
const open: JoinInState = { phase: 'open', hero: null };
const picking: JoinInState = { phase: 'picking', hero: H };
const joined: JoinInState = { phase: 'joined', hero: H };

describe('join-in-model audit', () => {
  it('fightStart opens only vs AI, from any state, clearing the hero', () => {
    expect(JOIN_IN_START).toEqual({ phase: 'closed', hero: null });
    expect(joinInStep(joined, { type: 'fightStart', vsAi: true })).toEqual(open);
    expect(joinInStep(joined, { type: 'fightStart', vsAi: false })).toEqual(JOIN_IN_START);
  });
  it('press, pick and cancel only act in their phase and reset the hero', () => {
    expect(joinInStep(open, { type: 'press' })).toEqual({ phase: 'picking', hero: null });
    for (const s of [JOIN_IN_START, joined]) expect(joinInStep(s, { type: 'press' })).toBe(s);
    expect(joinInStep({ phase: 'picking', hero: null }, { type: 'pick', hero: H })).toEqual(picking);
    for (const s of [JOIN_IN_START, open, joined]) expect(joinInStep(s, { type: 'pick', hero: H })).toBe(s);
    expect(joinInStep(picking, { type: 'cancel' })).toEqual(open);
    for (const s of [JOIN_IN_START, open, joined]) expect(joinInStep(s, { type: 'cancel' })).toBe(s);
  });
  it('confirm needs a picked hero; fightEnd always closes', () => {
    expect(joinInStep(picking, { type: 'confirm' })).toEqual(joined);
    const none: JoinInState = { phase: 'picking', hero: null };
    expect(joinInStep(none, { type: 'confirm' })).toBe(none);
    expect(joinInStep(open, { type: 'confirm' })).toBe(open);
    for (const s of [open, picking, joined]) expect(joinInStep(s, { type: 'fightEnd' })).toEqual(JOIN_IN_START);
  });
  it('prompt and joinedHero', () => {
    expect([JOIN_IN_START, open, picking, joined].map(joinInPrompt)).toEqual(['', 'Press to join in', 'Pick your hero', '']);
    expect([JOIN_IN_START, open, picking, joined].map(joinedHero)).toEqual([null, null, null, H]);
  });
});
