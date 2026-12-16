import { describe, expect, it } from 'vitest';
import { stateNumber, stateRecord, type AgentState } from './agent';

describe('stateRecord', () => {
  it('returns the same object for a plain record', () => {
    const rec: AgentState = { a: 1, b: 'x' };
    expect(stateRecord(rec, 'Bot')).toBe(rec);
  });

  it.each<[string, AgentState]>([
    ['null', null],
    ['array', [1, 2]],
    ['number', 3],
    ['string', 'x'],
    ['boolean', true],
  ])('throws a TypeError naming the agent for %s', (_name, state) => {
    expect(() => stateRecord(state, 'MyBot')).toThrow(TypeError);
    expect(() => stateRecord(state, 'MyBot')).toThrow('MyBot: agent state is not a record');
  });
});

describe('stateNumber', () => {
  it('reads a number field, including 0 and negatives', () => {
    expect(stateNumber({ n: 0 }, 'n')).toBe(0);
    expect(stateNumber({ n: -7 }, 'n')).toBe(-7);
  });

  it('throws for a missing field', () => {
    expect(() => stateNumber({}, 'seed')).toThrow('agent state field seed is not a number');
  });

  it.each<[string, AgentState]>([['null', null], ['string', '5'], ['boolean', false], ['array', [1]]])(
    'throws for a %s field',
    (_name, v) => {
      expect(() => stateNumber({ k: v }, 'k')).toThrow(TypeError);
      expect(() => stateNumber({ k: v }, 'k')).toThrow("agent state field k is not a number");
    },
  );
});
