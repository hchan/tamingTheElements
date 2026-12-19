import { describe, expect, it } from 'vitest';
import { EventSink } from '../../events';
import { ArcadeW, PATCH_MAX } from '../../state';
import { terrainRound } from './terrain-layout';
import { AW, duel, patches, type Rect } from './terrain-testkit';

/** Measured twice (stable): seed -> [stage, first draw, second draw] of `terrainRound` on the sindarosa/curomo duel. */
const PINS: ReadonlyArray<readonly [number, number, Rect[], Rect[]]> = [
  [1, 3, [[1732, 287, 80, 80], [108, 473, 80, 80]], [[221, 474, 120, 80], [1579, 286, 120, 80], [1371, 345, 80, 160], [469, 335, 80, 160]]],
  [2, 1, [[1395, 292, 120, 80], [405, 468, 120, 80], [1714, 353, 80, 100], [126, 387, 80, 100]], [[350, 480, 120, 80], [1450, 280, 120, 80], [1705, 445, 100, 80], [115, 315, 100, 80]]],
  [8, 3, [[90, 365, 120, 80], [1710, 395, 120, 80], [1379, 450, 80, 100], [461, 290, 80, 100]], [[1717, 360, 120, 80], [83, 400, 120, 80]]],
  [13, 3, [[1731, 378, 100, 140], [89, 322, 100, 140]], [[1735, 287, 80, 80], [105, 473, 80, 80], [1379, 313, 80, 120], [461, 407, 80, 120]]],
  [99, 1, [[1744, 333, 80, 160], [96, 347, 80, 160], [471, 366, 80, 100], [1369, 374, 80, 100]], [[480, 437, 80, 100], [1360, 303, 80, 100], [1725, 397, 100, 140], [95, 303, 100, 140]]],
];

describe('terrainRound (pinned draws)', () => {
  it.each(PINS)('seed %i: stage %i, exact first and second layout', (seed, stage, first, second) => {
    const w = duel('sindarosa', 'curomo', seed);
    const sink = new EventSink(0);
    terrainRound(w, sink);
    expect(w.state.arcade[AW(ArcadeW.stage)]).toBe(stage);
    expect(patches(w)).toEqual(first);
    expect(w.state.arcade[AW(ArcadeW.patchCount)]).toBe(first.length);
    terrainRound(w, sink);
    expect(patches(w)).toEqual(second);
    expect(w.state.arcade[AW(ArcadeW.patchCount)]).toBe(second.length);
  });

  it('a smaller redraw leaves no stale patch ints behind the new ones', () => {
    const w = duel('sindarosa', 'curomo', 8);
    const a = w.state.arcade;
    a.fill(777, AW(ArcadeW.patches), AW(ArcadeW.patches) + PATCH_MAX * 4);
    terrainRound(w, new EventSink(0));
    const used = (a[AW(ArcadeW.patchCount)] ?? 0) * 4;
    expect(Array.from(a.subarray(AW(ArcadeW.patches) + used, AW(ArcadeW.patches) + PATCH_MAX * 4))).toEqual(new Array<number>(PATCH_MAX * 4 - used).fill(0));
  });
});
