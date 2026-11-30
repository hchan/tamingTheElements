import { describe, expect, it } from 'vitest';
import { buildScript, Cmd, Track } from '../../tools/gen/arcade-script';

describe('Track', () => {
  it('chains steps, taps and waits and records marks', () => {
    const t = new Track().step('dash', Cmd.right, 3).wait(2).tap('guard', Cmd.secondary);
    expect(t.tick).toBe(7);
    expect(t.marks).toEqual([
      { name: 'dash', tick: 0 },
      { name: 'wait', tick: 3 },
      { name: 'guard', tick: 5 },
      { name: 'wait', tick: 6 },
    ]);
    expect(t.build()).toEqual([Cmd.right, Cmd.right, Cmd.right, 0, 0, Cmd.secondary, 0]);
  });

  it('until idles to an absolute tick and throws when already past it', () => {
    const t = new Track().step('a', Cmd.up, 4).until(6);
    expect(t.tick).toBe(6);
    expect(() => t.until(5)).toThrow(RangeError);
  });

  it('rejects bad durations', () => {
    expect(() => new Track().step('x', 0, -1)).toThrow(RangeError);
    expect(() => new Track().step('x', 0, 1.5)).toThrow(RangeError);
  });

  it('build pads with idle and refuses to truncate', () => {
    const t = new Track().step('a', Cmd.left, 2);
    expect(t.build(4)).toEqual([Cmd.left, Cmd.left, 0, 0]);
    expect(() => t.build(1)).toThrow(RangeError);
  });
});

describe('buildScript', () => {
  it('pads both tracks to the longer one', () => {
    const [a, b] = buildScript(new Track().step('a', Cmd.up, 5), new Track().step('b', Cmd.down, 2));
    expect(a).toHaveLength(5);
    expect(b).toEqual([Cmd.down, Cmd.down, 0, 0, 0]);
  });

  it('honours an explicit length', () => {
    const [a, b] = buildScript(new Track().wait(1), new Track(), 6);
    expect(a).toHaveLength(6);
    expect(b).toHaveLength(6);
  });
});
