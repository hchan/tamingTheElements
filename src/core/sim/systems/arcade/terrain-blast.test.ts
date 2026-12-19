import { describe, expect, it } from 'vitest';
import { METER_BAR, SUPER_COST } from '../../../data/arcade';
import { Cmd } from '../../commands';
import type { EventSink } from '../../events';
import { ARCADE_TEAM_BASE, ArcadeT } from '../../state';
import type { SimWorld } from '../../world';
import { blastCover } from './terrain';
import { K, FIRE, EARTH, type Rect, of, duel, terrain, run } from './terrain-testkit';

const withMeter = (w: SimWorld): SimWorld => {
  w.state.arcade[ARCADE_TEAM_BASE + ArcadeT.meter] = Math.max(SUPER_COST, METER_BAR);
  return w;
};

describe('Fire Bomb blast against a rock (FUN-DESIGN 2.15)', () => {
  const rock: Rect = [500, 200, 100, 300];

  it('does not clip the super band (bomb-only cover: a band clip moved 2v2 hyalia -5.5pp, over tolerance): the foe behind the rock is hit, no blastBlocked', () => {
    const w = withMeter(duel('sindarosa', 'curomo'));
    terrain(w, EARTH, [rock]);
    const hp = w.state.hp[1] ?? 0;
    const ev = run(w, 120, [Cmd.super, 0]);
    expect(of(ev, K.superStarted)).toHaveLength(1);
    expect(of(ev, K.blastBlocked)).toHaveLength(0);
    expect(w.state.hp[1] ?? 0).toBeLessThan(hp);
  });

  it('a Fire Bomb with a rock between its blast and the foe deals no damage and emits blastBlocked', () => {
    const w = duel('kindrel', 'curomo'); // kindrel: a plain Fire Bomb (sindarosa plants the Ash Maw since 162, lavax the Magma Vent since 167)
    terrain(w, EARTH, [[440, 200, 4, 300]]);
    w.state.x[1] = 446;
    const hp = w.state.hp[1];
    const ev = run(w, 80, [Cmd.trap, 0]);
    expect(of(ev, K.trapTriggered)).toHaveLength(1);
    expect(of(ev, K.blastBlocked)).toHaveLength(1);
    expect(w.state.hp[1]).toBe(hp);
  });

  it('control: the same bomb on a fire stage hits', () => {
    const w = duel('sindarosa', 'curomo');
    terrain(w, FIRE, [[440, 200, 4, 300]]);
    w.state.x[1] = 446;
    const hp = w.state.hp[1] ?? 0;
    const ev = run(w, 80, [Cmd.trap, 0]);
    expect(of(ev, K.blastBlocked)).toHaveLength(0);
    expect(w.state.hp[1] ?? 0).toBeLessThan(hp);
  });

  it('an earth owner is exempt: blastCover never covers its own blast', () => {
    const w = duel('sindarosa', 'rokcore');
    terrain(w, EARTH, [[440, 200, 4, 300]]);
    const emitted: number[] = [];
    const sink = { emit: (_id: number, kind: number) => void emitted.push(kind) } as unknown as EventSink;
    expect(blastCover(w.state, sink, 1, 392, 320, 0)).toBe(false);
    expect(emitted).toHaveLength(0);
    expect(blastCover(w.state, sink, 0, 392, 320, 1)).toBe(true); // a non-earth owner: the rock lies between the blast and the foe at x 900
    expect(emitted).toHaveLength(1);
  });
});
