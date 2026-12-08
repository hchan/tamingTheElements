import { describe, expect, it } from 'vitest';
import type { RenderCharacter, RenderProjectile, RenderView } from '@core/index';
import { EntityFlag } from '@core/index';
import { hitboxRects, mountHitboxOverlay } from './hitbox-overlay';
import type Phaser from 'phaser';

const ch = (o: Partial<RenderCharacter>): RenderCharacter =>
  ({ id: 0, team: 0, sprite: '', dir: 0, flags: EntityFlag.alive, x: 100, y: 50, px: 80, py: 50, w: 80, h: 80, hp: 1, maxHp: 1, restCap: 1, element: 'void', ...o });
const pr: RenderProjectile = { id: 9, team: 1, sprite: '', dir: 0, x: 10, y: 20, px: 10, py: 20, w: 30, h: 12 };

const view = (cs: RenderCharacter[], melee: RenderProjectile[] = []): RenderView =>
  ({
    forEachCharacter: (v: (c: RenderCharacter) => void) => { cs.forEach(v); },
    forEachProjectile: (v: (p: RenderProjectile) => void, m?: boolean) => { (m ? melee : [pr]).forEach(v); },
  }) as unknown as RenderView;

describe('hitboxRects', () => {
  it('outlines live characters (interpolated) and projectile and melee boxes', () => {
    const r = hitboxRects(view([ch({}), ch({ id: 1, team: 1, flags: EntityFlag.dead })], [{ ...pr, id: 10 }]), 0.5);
    expect(r).toEqual([
      { kind: 'hurt', team: 0, x: 90, y: 50, w: 80, h: 80 },
      { kind: 'hit', team: 1, x: 10, y: 20, w: 30, h: 12 },
      { kind: 'hit', team: 1, x: 10, y: 20, w: 30, h: 12 },
    ]);
  });
});

describe('mountHitboxOverlay lifecycle', () => {
  const stub = (add: unknown, status: number): Phaser.Scene =>
    ({ add, sys: { settings: { status } }, events: { on: () => { throw new Error('listened'); }, once: () => { throw new Error('listened'); } } }) as unknown as Phaser.Scene;

  it('does nothing on a destroyed scene (add is null)', () => {
    expect(() => { mountHitboxOverlay(stub(null, 9), view([]), () => 0, () => true); }).not.toThrow();
  });
  it('does nothing on a shut-down scene', () => {
    const add = { graphics: () => { throw new Error('graphics'); } };
    expect(() => { mountHitboxOverlay(stub(add, 8), view([]), () => 0, () => true); }).not.toThrow();
  });
});
