// Seeded random damage of saved replay records' recorded commands: whatever Training offers as a ghost must build.
import { describe, expect, it } from 'vitest';
import type { ReplayFile } from '../../core';
import { listGhostChoices, pickGhostAgent, type GhostPickEntry } from './training-ghost-pick';

/** Deterministic numbers in [0, 1) (mulberry32). */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BAD: readonly unknown[] = [null, -1, 0, 1.5, 1e9, 2 ** 31, 'x', [], {}];

function stream(r: () => number): unknown {
  if (r() < 0.1) return BAD[Math.floor(r() * BAD.length)];
  const rle: unknown[] = [0, 3, 16, 2, 0, 5];
  if (r() < 0.5) rle[Math.floor(r() * rle.length)] = BAD[Math.floor(r() * BAD.length)];
  if (r() < 0.2) rle.pop();
  return rle;
}

const entry = (id: number, inputs: unknown): GhostPickEntry => ({ id, savedAt: id, replay: { header: {}, inputs } as unknown as ReplayFile });

describe('damaged saved replays as Training ghosts', () => {
  it('every offered ghost, and the newest by default, can be built', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const r = rng(seed);
      const sides = (): unknown[] => (r() < 0.1 ? [stream(r)] : [stream(r), stream(r)]);
      const entries = [entry(2, sides()), entry(1, sides())];
      const stored = `seed ${String(seed)} ${JSON.stringify(entries.map((e) => e.replay.inputs))}`;
      for (const id of [undefined, ...listGhostChoices(entries).map((c) => c.id)]) {
        for (const side of ['p1', 'p2'] as const) expect(() => pickGhostAgent(entries, id, side), stored).not.toThrow();
      }
    }
  });

  it('offers only the sound record, and the newest default is that one', () => {
    const sound = entry(1, [[16, 4], [0, 4]]);
    const huge = entry(2, [[0, 1e9], [0, 1e9]]);
    expect(listGhostChoices([huge, sound]).map((c) => c.id)).toEqual([1]);
    expect((pickGhostAgent([huge, sound], undefined, 'p1') as { id?: string }).id).toBe('ghost-p1');
  });
});
