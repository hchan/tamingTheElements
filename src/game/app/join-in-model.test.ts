import { describe, expect, it } from 'vitest';
import type { CharacterId } from '@core/index';
import { JOIN_IN_START, joinInPrompt, joinInStep, joinedHero, type JoinInEvent, type JoinInState } from './join-in-model';

const H = 'fiara' as CharacterId;
const run = (evs: JoinInEvent[], s: JoinInState = JOIN_IN_START): JoinInState => evs.reduce(joinInStep, s);
const start: JoinInEvent = { type: 'fightStart', vsAi: true };

describe('join-in model', () => {
  it('offers a join only against the AI', () => {
    expect(run([start]).phase).toBe('open');
    expect(run([{ type: 'fightStart', vsAi: false }]).phase).toBe('closed');
  });
  it('ignores press before a fight', () => {
    expect(run([{ type: 'press' }])).toBe(JOIN_IN_START);
  });
  it('press, pick, confirm joins with the hero', () => {
    const s = run([start, { type: 'press' }, { type: 'pick', hero: H }, { type: 'confirm' }]);
    expect(s).toEqual({ phase: 'joined', hero: H });
    expect(joinedHero(s)).toBe(H);
  });
  it('cannot confirm without a pick', () => {
    const s = run([start, { type: 'press' }, { type: 'confirm' }]);
    expect(s.phase).toBe('picking');
    expect(joinedHero(s)).toBeNull();
  });
  it('cancel returns to open and clears the hero', () => {
    expect(run([start, { type: 'press' }, { type: 'pick', hero: H }, { type: 'cancel' }])).toEqual({ phase: 'open', hero: null });
  });
  it('a joined fight cannot be joined again, and fightEnd resets', () => {
    const j = run([start, { type: 'press' }, { type: 'pick', hero: H }, { type: 'confirm' }]);
    expect(joinInStep(j, { type: 'press' })).toBe(j);
    expect(joinInStep(j, { type: 'cancel' })).toBe(j);
    expect(joinInStep(j, { type: 'fightEnd' })).toBe(JOIN_IN_START);
  });
  it('shows no prompt at start, then the join and pick-hero prompts', () => {
    expect(joinInPrompt(JOIN_IN_START)).toBe('');
    expect(joinInPrompt(run([start]))).toBe('Press to join in');
    expect(joinInPrompt(run([start, { type: 'press' }]))).toBe('Pick your hero');
  });
});
