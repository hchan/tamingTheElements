/** A window widened while the super cinematic holds the camera (also paused mid-super) must not show past the arena walls. */
import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { arcadePlayfield } from '@core/index';
import { holdCamera, mountArenaPan, panFraming } from './arena-pan';
import { Emitter } from './terrain-view-testkit';

function mount(x1: number, x2: number) {
  const main = { setZoom: () => main, centerOn: () => main };
  const events = new Emitter();
  const scale = { width: 1280, height: 720, parentSize: { width: 1280, height: 720 }, on: () => undefined, off: () => undefined, setGameSize: () => undefined };
  const scene = { scale, events, cameras: { main } } as unknown as Phaser.Scene;
  const fighter = (team: number, x: number) => ({ team, flags: 0, x, px: x, w: 80, h: 80, sprite: 'fiara' });
  const view = { tick: 1, arcade: () => undefined, forEachCharacter: (visit: (c: object) => void) => { visit(fighter(0, x1)); visit(fighter(1, x2)); } };
  mountArenaPan(scene, view as never, () => 1, () => false);
  const frame = (): void => { events.emit('update', 0, 16); };
  /** Left and right world edges of the view at width `w` logical px. */
  const edges = (w: number): [number, number] => {
    const f = panFraming(scene);
    return [f.centerX - w / 2 / f.zoom, f.centerX + w / 2 / f.zoom];
  };
  return { scene, scale, frame, edges };
}

describe('the pan framing while the super holds the camera', () => {
  const world = arcadePlayfield().w;
  it.each([
    ['at the left wall', 60, 260],
    ['at the right wall', world - 340, world - 140],
    ['zoomed far out', 60, world - 140],
  ])('stays inside the walls when the window widens %s', (_name, x1, x2) => {
    const { scene, scale, frame, edges } = mount(x1, x2);
    frame();
    holdCamera(scene, true);
    scale.width = 1680;
    frame();
    const [left, right] = edges(1680);
    expect(left).toBeGreaterThanOrEqual(-0.001);
    expect(right).toBeLessThanOrEqual(world + 0.001);
  });

  it('leaves the held framing alone when the window does not change', () => {
    const { scene, frame } = mount(60, 260);
    frame();
    const before = panFraming(scene);
    holdCamera(scene, true);
    frame();
    expect(panFraming(scene)).toEqual(before);
  });
});
