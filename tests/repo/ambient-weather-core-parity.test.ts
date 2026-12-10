import { describe, expect, it } from 'vitest';
import { ambientAt as viewAt, type AmbientState } from '../../src/game/fx/ambient-weather';
import {
  AMBIENT_BLEND_FULL, AMBIENT_FIRST_MAX_TICKS, AMBIENT_FIRST_MIN_TICKS, AMBIENT_MAX_RUN, AMBIENT_POOL, AmbientKind, ambientAt,
} from '../../src/core/sim/systems/arcade/ambient-weather';

const STAGES = ['fire', 'water', 'earth', 'air'] as const;
const kindOf = (s: AmbientState): number => AmbientKind[s];

describe('core ambient weather schedule', () => {
  it('matches the view-side schedule for every stage, seed and sampled tick', () => {
    for (let st = 0; st < STAGES.length; st++) {
      for (const seed of [1, 7, 12345, 0xdeadbeef | 0]) {
        for (let tick = -5; tick < 20000; tick += 37) {
          const v = viewAt(STAGES[st] as (typeof STAGES)[number], seed, tick);
          expect(ambientAt(st + 1, seed, tick)).toEqual({ kind: kindOf(v.state), prev: kindOf(v.prev), blend: v.blend });
        }
      }
    }
  });

  it('opens clear, stays in the stage pool, and follows the run rule', () => {
    for (let st = 1; st <= 4; st++) {
      expect(ambientAt(st, 99, 0).kind).toBe(AmbientKind.clear);
      expect(ambientAt(st, 99, AMBIENT_FIRST_MIN_TICKS - 1).kind).toBe(AmbientKind.clear);
      expect(ambientAt(st, 99, AMBIENT_FIRST_MAX_TICKS).kind).not.toBe(AmbientKind.clear);
      let run = 0;
      let last: number = AmbientKind.clear;
      for (let t = 0; t < 60000; t += 10) {
        const k = ambientAt(st, 99, t).kind;
        if (k === last) continue;
        if (k !== AmbientKind.clear) {
          expect(AMBIENT_POOL[st]).toContain(k);
          run++;
          expect(run).toBeLessThanOrEqual(AMBIENT_MAX_RUN);
        } else run = 0;
        last = k;
      }
    }
  });

  it('is clear without a pool', () => {
    expect(ambientAt(0, 5, 5000)).toEqual({ kind: 0, prev: 0, blend: AMBIENT_BLEND_FULL });
    expect(ambientAt(5, 5, 5000).kind).toBe(0);
    expect(ambientAt(1, 5, -1).kind).toBe(0);
  });
});
