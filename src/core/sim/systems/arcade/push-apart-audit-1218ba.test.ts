import { describe, expect, it } from 'vitest';
import { PUSH_APART_PX } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { createMatch } from '../../match';
import { ARCADE_E, ArcadeE } from '../../state';
import type { SimWorld } from '../../world';
import { pushApart } from './push-apart';
import { skipIntro } from './round-testkit';

function duel(): SimWorld {
  return skipIntro(createMatch({
    simVersion: 13, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('fiara'), xp: 1 }], p2: [{ character: characterId('curomo'), xp: 1 }],
  }));
}

function put(w: SimWorld, a: [number, number], b: [number, number]): void {
  const s = w.state;
  s.x[0] = a[0]; s.y[0] = a[1]; s.x[1] = b[0]; s.y[1] = b[1];
}

const pos = (w: SimWorld): number[] => [w.state.x[0] ?? 0, w.state.y[0] ?? 0, w.state.x[1] ?? 0, w.state.y[1] ?? 0];

describe('pushApart audit (idea -1218ba)', () => {
  it('step is ceil(overlap / 2) for a small overlap, and the smaller axis wins a tie toward horizontal', () => {
    const w = duel();
    const fw = w.state.w[0] ?? 0;
    const fh = w.state.h[0] ?? 0;
    put(w, [500, 300], [500 + fw - 1, 300]);
    pushApart(w, 0, 1);
    expect(PUSH_APART_PX).toBeGreaterThan(1);
    expect(pos(w)).toEqual([499, 300, 500 + fw - 1 + 1, 300]);
    // overX == overY == 10: horizontal wins the tie
    put(w, [500, 300], [500 + fw - 10, 300 + fh - 10]);
    pushApart(w, 0, 1);
    expect(pos(w)).toEqual([500 - PUSH_APART_PX, 300, 500 + fw - 10 + PUSH_APART_PX, 300 + fh - 10]);
  });

  it('equal centres on the vertical axis send the first fighter up and the second down', () => {
    const w = duel();
    w.state.h[0] = 40; w.state.h[1] = 40;
    put(w, [600, 300], [600, 300]);
    pushApart(w, 0, 1);
    expect(pos(w)).toEqual([600, 300 - PUSH_APART_PX, 600, 300 + PUSH_APART_PX]);
  });

  it('skips while either fighter dashes or charges, and with a negative id', () => {
    for (const who of [0, 1]) {
      for (const f of [ArcadeE.dashUntil, ArcadeE.chargeUntil]) {
        const w = duel();
        put(w, [500, 300], [510, 300]);
        w.state.arcade[who * ARCADE_E + f] = now(w.state) + 3;
        pushApart(w, 0, 1);
        expect(pos(w)).toEqual([500, 300, 510, 300]);
      }
    }
    const w = duel();
    put(w, [500, 300], [510, 300]);
    pushApart(w, -1, 1);
    pushApart(w, 0, -1);
    expect(pos(w)).toEqual([500, 300, 510, 300]);
  });

  it('a wall-held fighter passes its share to the other, on either side and on the vertical axis', () => {
    const w = duel();
    const a = w.arena;
    const fw = w.state.w[0] ?? 0;
    put(w, [a.x, 300], [a.x + 10, 300]);
    pushApart(w, 0, 1);
    expect(pos(w)).toEqual([a.x, 300, a.x + 10 + 2 * PUSH_APART_PX, 300]);
    put(w, [a.x + a.w - fw - 10, 300], [a.x + a.w - fw, 300]);
    pushApart(w, 0, 1);
    expect(pos(w)).toEqual([a.x + a.w - fw - 10 - 2 * PUSH_APART_PX, 300, a.x + a.w - fw, 300]);
    w.state.h[0] = 40; w.state.h[1] = 40;
    put(w, [600, a.y], [600, a.y + 10]);
    pushApart(w, 0, 1);
    expect(pos(w)).toEqual([600, a.y, 600, a.y + 10 + 2 * PUSH_APART_PX]);
  });
});
