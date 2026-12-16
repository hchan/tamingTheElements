import { describe, expect, it } from 'vitest';
import { stateNumber, stateRecord, type AgentState } from './agent';
import { AgentRng } from './agent-rng';

describe('stateRecord', () => {
  it('returns a plain object unchanged', () => {
    const rec: AgentState = { a: 1, b: 'x' };
    expect(stateRecord(rec, 'bot')).toBe(rec);
  });

  it.each<[string, AgentState]>([
    ['null', null],
    ['an array', [1, 2]],
    ['a number', 3],
    ['a string', 's'],
    ['a boolean', true],
  ])('throws a TypeError naming the agent for %s', (_label, state) => {
    expect(() => stateRecord(state, 'my-agent')).toThrow(/my-agent: agent state is not a record/);
  });
});

describe('stateNumber', () => {
  it('reads a number field, including zero and negatives', () => {
    expect(stateNumber({ n: 0 }, 'n')).toBe(0);
    expect(stateNumber({ n: -7 }, 'n')).toBe(-7);
  });

  it('throws when the field is missing or not a number', () => {
    expect(() => stateNumber({}, 'n')).toThrow(/field n is not a number/);
    expect(() => stateNumber({ n: '5' }, 'n')).toThrow(/field n is not a number/);
  });
});

describe('AgentRng.load validation', () => {
  it('rejects a non-record state and bad words', () => {
    const rng = new AgentRng();
    expect(() => { rng.load(5); }).toThrow(/AgentRng: agent state is not a record/);
    expect(() => { rng.load({ seed: 1, side: 0, words: ['a'] }); }).toThrow(/AgentRng: bad words/);
    expect(() => { rng.load({ seed: 1, side: 0 }); }).toThrow(/AgentRng: bad words/);
  });

  it('load(null) resets so save() reports no stream', () => {
    const rng = new AgentRng();
    rng.int({ matchSeed: 1, side: 0 }, 10);
    expect(rng.save()).toMatchObject({ seed: 1, side: 0 });
    rng.load(null);
    expect(rng.save()).toBeNull();
  });
});
