// Mutation probes: cases added after flipping conditions in tools/gen and tools/sim helpers left their sibling tests green.
import { describe, expect, it } from 'vitest';
import { buildScript, Track } from '../../tools/gen/arcade-script';
import { parseDuelArgs } from '../../tools/sim/ai-duel-args';
import { parseControlStreaksArgs } from '../../tools/sim/control-streaks-args';
import { describe as describeTournament, type Pair } from '../../tools/sim/ai-variety-summary';
import { parseIntFlag } from '../../tools/sim/cli-flags';

describe('arcade-script edges', () => {
  it('accepts a zero-length step and records its mark', () => {
    const t = new Track().step('noop', 1, 0);
    expect(t.tick).toBe(0);
    expect(t.marks).toEqual([{ name: 'noop', tick: 0 }]);
  });
  it('until() the current tick is a no-op, not an error', () => {
    const t = new Track().step('a', 1, 3);
    expect(() => t.until(3)).not.toThrow();
    expect(t.tick).toBe(3);
    expect(() => t.until(2)).toThrow(RangeError);
  });
  it('build() at exactly the track length does not throw', () => {
    expect(new Track().step('a', 1, 2).build(2)).toEqual([1, 1]);
  });
  it('buildScript pads both tracks to the longer one by default', () => {
    const [a, b] = buildScript(new Track().step('a', 1, 1), new Track().step('b', 2, 3));
    expect(a).toEqual([1, 0, 0]);
    expect(b).toEqual([2, 2, 2]);
  });
});

describe('duel args', () => {
  it('accepts the range bounds and rejects one past them', () => {
    expect(parseDuelArgs(['--seeds', '100000']).seeds).toBe(100000);
    expect(() => parseDuelArgs(['--seeds', '100001'])).toThrow(/--seeds/);
    expect(parseDuelArgs(['--ai-level', '1']).aiLevel).toBe(1);
    expect(parseDuelArgs(['--team-size', '2']).teamSize).toBe(2);
  });
  it('names the culprit for an unknown option and a flag-like value', () => {
    expect(() => parseDuelArgs(['--bogus'])).toThrow(/^--bogus: /);
    expect(() => parseDuelArgs(['--seeds', '-1'])).toThrow(/^--seeds: /);
  });
});

describe('control-streaks args', () => {
  it('only level and wallpx take a value; --naive=1 is unknown', () => {
    expect(() => parseControlStreaksArgs(['--naive=1'])).toThrow(/unknown flag --naive=1/);
    expect(() => parseControlStreaksArgs(['--naive', '3'])).not.toThrow();
  });
  it('a bare --naive alone does not swallow the next positional', () => {
    expect(parseControlStreaksArgs(['--naive', '9'])).toMatchObject({ naive: true, seeds: 9 });
  });
});

describe('ai-variety describe', () => {
  const pair = (a: string, b: string, stalemate: number): Pair => ({ a, b, endReasons: { ko: 0, timeout: 0, stalemate }, meanTicks: 50, matches: 1 });
  it('lists at most the six most stalling races, highest first', () => {
    const pairs = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((r, i) => pair(r, r, i + 1));
    const line = describeTournament({ matches: 7, ranking: [{ race: 'a', winRate: 0.5 }], pairs });
    expect(line).toContain('stall involvement g:14 f:12 e:10 d:8 c:6 b:4');
    expect(line).not.toContain('a:2');
  });
});

describe('parseIntFlag bounds', () => {
  it('accepts min and max inclusive', () => {
    expect(parseIntFlag('x', '1', 5, 1, 9)).toBe(1);
    expect(parseIntFlag('x', '9', 5, 1, 9)).toBe(9);
    expect(() => parseIntFlag('x', '', 5, 0, 9)).toThrow(/--x/);
    expect(() => parseIntFlag('x', '0', 5, 1, 9)).toThrow(/--x/);
    expect(() => parseIntFlag('x', '10', 5, 1, 9)).toThrow(/--x/);
  });
});
