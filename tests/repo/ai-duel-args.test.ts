import { describe, expect, it } from 'vitest';
import { parseDuelArgs } from '../../tools/sim/ai-duel-args';

describe('ai-duel strict args', () => {
  it('defaults and valid values', () => {
    expect(parseDuelArgs([])).toEqual({ aiLevel: 4, seeds: 4, teamSize: 1, json: false });
    expect(parseDuelArgs(['--ai-level', '1', '--seeds', '12', '--team-size', '2', '--json'])).toEqual({ aiLevel: 1, seeds: 12, teamSize: 2, json: true });
    expect(parseDuelArgs(['--ai-level', '5']).aiLevel).toBe(5);
  });
  for (const bad of ['abc', '', '0', '-1', '1e2', '0x2', '1.5', ' 2']) {
    it(`rejects seeds ${JSON.stringify(bad)}`, () => {
      expect(() => parseDuelArgs(['--seeds', bad])).toThrow(/--seeds/);
    });
    it(`rejects ai-level ${JSON.stringify(bad)}`, () => {
      expect(() => parseDuelArgs(['--ai-level', bad])).toThrow(/--ai-level/);
    });
  }
  it('rejects ai-level out of 1..5', () => {
    expect(() => parseDuelArgs(['--ai-level', '6'])).toThrow(/--ai-level/);
  });
  it('rejects team-size other than 1 or 2', () => {
    for (const bad of ['3', '0', 'x', '']) expect(() => parseDuelArgs(['--team-size', bad])).toThrow(/--team-size/);
  });
});
