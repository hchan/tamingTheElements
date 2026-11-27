import { describe, expect, it } from 'vitest';
import { BACKWARD_WALK_PM, DASH_SPEED_MULT } from '../../../data/arcade';
import { CHARACTER_WIDTH } from '../../../data/chapters';
import { TERRAIN_AIR_PM, TERRAIN_CAP_PM } from '../../arcade-numbers';
import { Cmd, type Command } from '../../commands';
import { cooldownIdx, countIdx, EntityFlag, EntityKind, MAX_ENTITIES } from '../../state';
import { step } from '../../step';
import { setKnockback } from './knockback';
import { terrainSpeedPm } from './terrain';
import { K, FIRE, EARTH, AIR, type Rect, of, duel, terrain, px, run } from './terrain-testkit';

describe('earth patch (rule: a rock for the other elements; earth walks over; shots stop)', () => {
  const rock: Rect = [420, 220, 100, 240];

  it('clamps a non-earth hero like a wall: it stops at the rock and the move is `blocked`', () => {
    const w = duel('sindarosa', 'rokcore');
    terrain(w, EARTH, [rock]);
    const ev = run(w, 60, [Cmd.right, 0]);
    const x = px(w, 0);
    expect(x + CHARACTER_WIDTH).toBeLessThanOrEqual(rock[0]);
    expect(x + CHARACTER_WIDTH).toBeGreaterThan(rock[0] - 10);
    expect(of(ev, K.blocked).some((e) => e.sourceId === 0)).toBe(true);
    expect(w.state.y[0]).toBe(300);
  });

  it('lets an earth hero walk over it, with patchEntered and patchLeft', () => {
    const w = duel('sindarosa', 'rokcore');
    terrain(w, EARTH, [rock]);
    w.state.x[1] = 700;
    const ev = run(w, 80, [0, Cmd.left]);
    expect(w.state.x[1]).toBeLessThan(rock[0] - CHARACTER_WIDTH);
    expect(of(ev, K.patchEntered)).toMatchObject([{ team: 1, stage: EARTH, sourceId: 1 }]);
    expect(of(ev, K.patchLeft)).toMatchObject([{ team: 1, stage: EARTH }]);
    expect(of(ev, K.blocked).filter((e) => e.sourceId === 1)).toHaveLength(0);
  });

  it('lets a hero already inside a rock (a tag-in on the earth hero\'s spot) walk out, and never in again', () => {
    const w = duel('sindarosa', 'rokcore');
    terrain(w, EARTH, [rock]);
    w.state.x[0] = 440;
    run(w, 30, [Cmd.left, 0]);
    expect(w.state.x[0]).toBeLessThan(440);
    run(w, 60, [Cmd.left, 0]);
    expect(px(w, 0) + CHARACTER_WIDTH).toBeLessThanOrEqual(rock[0]);
    run(w, 60, [Cmd.right, 0]);
    expect(px(w, 0) + CHARACTER_WIDTH).toBeLessThanOrEqual(rock[0]);
  });

  it('stops a dash and a knockback at the rock', () => {
    const w = duel('sindarosa', 'rokcore');
    terrain(w, EARTH, [rock]);
    w.state.x[0] = 330;
    run(w, 20, [Cmd.right | Cmd.dash, 0]);
    expect(px(w, 0) + CHARACTER_WIDTH).toBeLessThanOrEqual(rock[0]);
    const k = duel('sindarosa', 'rokcore');
    terrain(k, EARTH, [rock]);
    k.state.x[0] = 330;
    setKnockback(k.state, 0, 224, 0);
    run(k, 30);
    expect(px(k, 0) + CHARACTER_WIDTH).toBeLessThanOrEqual(rock[0]);
  });

  it('removes a shot that reaches a rock, with projectileBlocked, and frees the cast count', () => {
    const w = duel('sindarosa', 'rokcore');
    terrain(w, EARTH, [[500, 200, 100, 300]]);
    const ev = run(w, 80, [Cmd.primary, 0]);
    const blocked = of(ev, K.projectileBlocked);
    expect(blocked.length).toBeGreaterThan(0);
    expect(blocked[0]?.['x']).toBeLessThan(600);
    expect(blocked[0]?.['x']).toBeGreaterThanOrEqual(400);
    expect(of(ev, K.damage)).toHaveLength(0);
    // Every blocked shot is gone and released its slot count: active shots are those still in flight.
    const flying = Array.from({ length: MAX_ENTITIES }, (_, i) => i).filter((i) => w.state.kind[i] === EntityKind.projectile && ((w.state.flags[i] ?? 0) & EntityFlag.alive) !== 0);
    expect(w.state.abil[countIdx(0, 0)]).toBe(flying.length);
    expect(w.state.abil[cooldownIdx(0, 0)]).toBeGreaterThan(0);
  });

  it('lets an earth hero\'s own shots pass over its rocks', () => {
    const w = duel('sindarosa', 'rokcore');
    terrain(w, EARTH, [[500, 200, 100, 300]]);
    const ev = run(w, 120, [0, Cmd.secondary]);
    expect(of(ev, K.projectileBlocked)).toHaveLength(0);
    expect(of(ev, K.damage).length).toBeGreaterThan(0);
  });

  it('does not stop shots or bodies on any other stage', () => {
    const w = duel('sindarosa', 'rokcore');
    terrain(w, FIRE, [[500, 200, 100, 300]]);
    const ev = run(w, 80, [Cmd.primary | Cmd.right, 0]);
    expect(of(ev, K.projectileBlocked)).toHaveLength(0);
    expect(w.state.x[0]).toBeGreaterThan(520);
  });
});

describe('air patch (rule: an air hero moves at x2; not stacked with a dash)', () => {
  const air: Rect = [200, 220, 400, 240];
  const stepDx = (att: string, rect: Rect, cmd: Command): number => {
    const w = duel(att, 'sindarosa');
    terrain(w, AIR, [rect]);
    for (let i = 0; i < 4; i++) step(w, [cmd, 0]); // past the walk ramp (FUN-DESIGN 2.3a), then one full-speed step
    const before = w.state.x[0] ?? 0;
    step(w, [cmd, 0]);
    return px(w, 0) - before;
  };

  it('doubles an air hero\'s walking step on the patch only', () => {
    const base = stepDx('echo', [900, 220, 100, 100], Cmd.right);
    expect(base).toBe(6);
    expect(stepDx('echo', air, Cmd.right)).toBe((base * TERRAIN_AIR_PM) / 1000);
    expect(stepDx('curomo', air, Cmd.right)).toBe(6);
    expect(stepDx('echo', air, Cmd.left)).toBe(-(base * TERRAIN_AIR_PM * BACKWARD_WALK_PM) / 1e6); // left is away from the foe: backward walk halves it (SIM_VERSION 67)
  });

  it('keeps a dash at its own, larger speed (the larger applies, no stacking)', () => {
    const dx = (rect: Rect): number => {
      const w = duel('echo', 'sindarosa');
      terrain(w, AIR, [rect]);
      w.state.x[0] = 250;
      const x = px(w, 0);
      run(w, 4, [Cmd.right | Cmd.dash, 0]);
      return px(w, 0) - x;
    };
    expect(dx(air)).toBe(dx([900, 220, 100, 100]));
    expect(DASH_SPEED_MULT * 6).toBeGreaterThan((6 * TERRAIN_AIR_PM) / 1000);
  });

  it('caps the speed modifier at TERRAIN_CAP_PM', () => {
    expect(Math.min(TERRAIN_AIR_PM, TERRAIN_CAP_PM)).toBe(2000);
    const w = duel('echo', 'sindarosa');
    terrain(w, AIR, [air]);
    expect(terrainSpeedPm(w.state, 0)).toBe(2000);
    expect(terrainSpeedPm(w.state, 1)).toBe(1000);
  });
});
