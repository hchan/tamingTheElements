import { describe, expect, it } from 'vitest';
import { Cmd } from '../../src/core/sim/commands';
import { classifyTick, emptyTally, formatTally, parseLevels, parseSeedStart, reactionOf, strongest, threatens, type Box, type Shot } from '../../tools/sim/hard-target-avoidance';

const target: Box = { x: 100, y: 100, w: 20, h: 40 };
const toward: Shot = { x: 0, y: 110, w: 10, h: 10, vx: 5, vy: 0 };

describe('reaction buckets', () => {
  it('ranks guard over dash over move over none', () => {
    expect(reactionOf(Cmd.guard | Cmd.dash | Cmd.left)).toBe('guard');
    expect(reactionOf(Cmd.dash | Cmd.up)).toBe('dash');
    expect(reactionOf(Cmd.right | Cmd.primary)).toBe('move');
    expect(reactionOf(Cmd.primary)).toBe('none');
    expect(strongest('dash', 'move')).toBe('dash');
    expect(strongest('none', 'guard')).toBe('guard');
  });

  it('only counts a moving shot heading at the target', () => {
    expect(classifyTick(Cmd.dash, [toward], target)).toBe('dash');
    expect(classifyTick(Cmd.dash, [{ ...toward, vx: 0 }], target)).toBeUndefined();
    expect(classifyTick(Cmd.dash, [{ ...toward, vx: -5 }], target)).toBeUndefined();
    expect(classifyTick(Cmd.guard, [{ ...toward, y: 500 }], target)).toBeUndefined();
    expect(classifyTick(0, [], target)).toBeUndefined();
    expect(threatens(toward, target)).toBe(true);
  });
});

describe('arguments and table', () => {
  it('parses level pairs and the seed', () => {
    expect(parseLevels(undefined)).toEqual([[3, 3], [3, 5]]);
    expect(parseLevels('2:4')).toEqual([[2, 4]]);
    expect(() => parseLevels('3:9')).toThrow('--levels');
    expect(parseSeedStart(undefined)).toBe(3001);
    expect(() => parseSeedStart('x')).toThrow('--seed');
  });

  it('formats an empty tally without dividing by zero', () => {
    expect(formatTally('x', emptyTally()).join('\n')).toContain('all shots 0, hit rate -%');
  });
});
