import { describe, expect, it } from 'vitest';
import { SimEventKind, type SimEvent } from '@core/index';
import { confirmHit } from './pose-layer-hit-confirm';
import { PoseClock } from './pose-layer-types';
import { PoseMelee } from './pose-melee';
import { PoseSlots } from './pose-slots';

const hit = (extra: Record<string, number>): SimEvent =>
  ({ tick: 1, sourceId: 0, kind: SimEventKind.hitConfirmed, seq: 0, ...extra });

function setup() {
  const s = new PoseSlots();
  s.lx[0] = 10;
  s.lx[1] = 50;
  const clk = new PoseClock();
  clk.fxMs = 500;
  const abil = new PoseMelee(clk, { nearestCaster: () => 0, castFrom: () => undefined, dustAt: () => undefined });
  return { s, clk, abil };
}

describe('confirmHit', () => {
  it('returns the target hurt request pushed away from the attacker, power strength / 3', () => {
    const { s, clk, abil } = setup();
    expect(confirmHit(hit({ target: 1, attacker: 0, strength: 3 }), s, clk, abil)).toEqual({ slot: 1, dir: 1, power: 1 });
    expect(confirmHit(hit({ target: 0, attacker: 1, strength: 0 }), s, clk, abil)).toEqual({ slot: 0, dir: -1, power: 0 });
  });

  it('marks the attacker strike on the fx clock, not when reduced', () => {
    const { s, clk, abil } = setup();
    confirmHit(hit({ target: 1, attacker: 0, strength: 2 }), s, clk, abil);
    expect(abil.strikeAt[0]).toBe(500);
    expect(abil.strikeDir[0]).toBe(1);
    const r = setup();
    r.clk.reduced = true;
    confirmHit(hit({ target: 1, attacker: 0, strength: 2 }), r.s, r.clk, r.abil);
    expect(r.abil.strikeAt[0]).not.toBe(500);
  });

  it('a hit raises the hold and never lowers it', () => {
    const { s, clk, abil } = setup();
    clk.holdMs = 9999;
    confirmHit(hit({ target: 1, attacker: 0, strength: 2 }), s, clk, abil);
    expect(clk.holdMs).toBe(9999);
  });
});
