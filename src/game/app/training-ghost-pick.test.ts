import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { NO_COMMAND, rleEncode, SIM_VERSION, type ReplayFile } from '../../core';
import { listGhostChoices, pickGhostAgent, type GhostPickEntry } from './training-ghost-pick';
import { TrainingDummy } from './training-dummy';
import { ghostReplayLabel } from './training-panel-model';

// The expected dates are UTC ones; the label shows the local day (ghost-label-local-day.test.ts).
beforeAll(() => { vi.stubEnv('TZ', 'UTC'); });
afterAll(() => { vi.unstubAllEnvs(); });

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

describe('training ghost picks from another game version', () => {
  it('says so in the row label', () => {
    const at = (simVersion: number): ReplayFile => ({ ...replay, header: { simVersion } }) as unknown as ReplayFile;
    const day = 2_000_000_000_000;
    const list = listGhostChoices([{ id: 1, savedAt: day, replay: at(SIM_VERSION - 1) }, { id: 2, savedAt: day, replay: at(SIM_VERSION) }]);
    expect(ghostReplayLabel(list, 1)).toBe('Newest (2033\u201105\u201118, older version)');
    expect(ghostReplayLabel(list, 2)).toBe('Replay 2 of 2 (2033\u201105\u201118)');
  });
});

describe('training ghost picks name the fighters', () => {
  it('says who fought, so two saves of one day read apart', () => {
    const fight = (one: string, two: string): ReplayFile =>
      ({ ...replay, header: { simVersion: SIM_VERSION, setup: { p1: [{ character: one }], p2: [{ character: two }] } } }) as unknown as ReplayFile;
    const day = 2_000_000_000_000;
    const list = listGhostChoices([{ id: 1, savedAt: day, replay: fight('fiara', 'pax') }, { id: 2, savedAt: day, replay: fight('eternal-void', 'lavax') }]);
    expect(ghostReplayLabel(list, 1)).toBe('Newest, Fiara vs Pax (2033\u201105\u201118)');
    expect(ghostReplayLabel(list, 2)).toBe('Replay 2 of 2, Eternal Void vs Lavax (2033\u201105\u201118)');
  });
});
