import { describe, expect, it } from 'vitest';
import { NO_COMMAND, rleEncode, type ReplayFile } from '../../core';
import { listGhostChoices, pickGhostAgent, type GhostPickEntry } from './training-ghost-pick';
import { TrainingDummy } from './training-dummy';

const p1 = [0, 5, 5, 9];
const p2 = [3, 3, 0, 7];
const replay = { inputs: [rleEncode(p1), rleEncode(p2)] } as unknown as ReplayFile;
const entries: GhostPickEntry[] = [
  { id: 7, savedAt: 200, replay },
  { id: 3, savedAt: 100, replay: { inputs: [rleEncode([1]), rleEncode([2])] } as unknown as ReplayFile },
];
const view = {} as never;

describe('training ghost pick', () => {
  it('lists the saved replays in store order', () => {
    expect(listGhostChoices(entries)).toEqual([
      { id: 7, savedAt: 200 },
      { id: 3, savedAt: 100 },
    ]);
    expect(listGhostChoices([])).toEqual([]);
  });

  it('returns the ghost agent for the P1 or P2 side of the chosen replay', () => {
    for (const [side, want] of [['p1', p1], ['p2', p2]] as const) {
      const a = pickGhostAgent(entries, 7, side);
      expect(want.map((_, t) => a.observe(view, t))).toEqual(want);
      expect(a.observe(view, 99)).toBe(NO_COMMAND);
    }
    expect(pickGhostAgent(entries, 3, 'p2').observe(view, 0)).toBe(2);
    expect(pickGhostAgent(entries, undefined, 'p1').observe(view, 1)).toBe(5);
  });

  it('falls back to a standing dummy when the list is empty or the id is unknown', () => {
    for (const a of [pickGhostAgent([], undefined, 'p1'), pickGhostAgent([], 7, 'p2'), pickGhostAgent(entries, 99, 'p1')]) {
      expect(a).toBeInstanceOf(TrainingDummy);
      expect((a as TrainingDummy).getMode()).toBe('stand');
    }
  });
});
