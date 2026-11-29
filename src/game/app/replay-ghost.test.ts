import { describe, expect, it } from 'vitest';
import { NO_COMMAND, rleEncode, type ReplayFile } from '../../core';
import { ghostAgent, ghostSource } from './replay-ghost';

const p1 = [0, 0, 5, 5, 5, 9, 0];
const p2 = [3, 3, 3, 0, 0, 0, 7];
const replay = { inputs: [rleEncode(p1), rleEncode(p2)] } as unknown as ReplayFile;

describe('replay ghost', () => {
  it('replays each side exactly and idles past the end', () => {
    for (const [side, want] of [['p1', p1], ['p2', p2]] as const) {
      const g = ghostSource(replay, side);
      expect(g.length).toBe(want.length);
      expect(want.map((_, t) => g.commandAt(t))).toEqual(want);
      expect(g.commandAt(want.length)).toBe(NO_COMMAND);
      expect(g.commandAt(100000)).toBe(NO_COMMAND);
    }
  });

  it('agent form returns the same stream', () => {
    const a = ghostAgent(replay, 'p2');
    const view = {} as never;
    expect(p2.map((_, t) => a.observe(view, t))).toEqual(p2);
    expect(a.observe(view, 50)).toBe(NO_COMMAND);
  });
});
