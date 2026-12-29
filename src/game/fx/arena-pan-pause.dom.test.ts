import { afterEach, describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { createPauseDialog } from '../a11y/pause-dialog';
import { koPunch, mountArenaPan, panFraming } from './arena-pan';
import { KO_PUNCH_MS } from './hit-feel';
import { Emitter } from './terrain-view-testkit';

afterEach(() => { document.body.innerHTML = ''; });

function mount() {
  const cam = { zoom: 0 };
  const main = { setZoom(z: number) { cam.zoom = z; return main; }, centerOn: () => main };
  const events = new Emitter();
  const scale = { width: 1280, height: 720, parentSize: { width: 1280, height: 720 }, on: () => undefined, off: () => undefined, setGameSize: () => undefined };
  const scene = { scale, events, cameras: { main } } as unknown as Phaser.Scene;
  const fighter = (team: number, x: number) => ({ team, flags: 0, x, px: x, w: 80, h: 80, sprite: 'fiara' });
  const view = { tick: 1, arcade: () => undefined, forEachCharacter: (visit: (c: object) => void) => { visit(fighter(0, 500)); visit(fighter(1, 700)); } };
  mountArenaPan(scene, view as never, () => 1, () => false);
  const frames = (ms: number): void => { for (let t = 0; t < ms; t += 50) events.emit('update', 0, 50); };
  return { scene, frames, punch: () => cam.zoom / panFraming(scene).zoom };
}

describe('the KO punch-in under the pause menu', () => {
  it('holds while paused and finishes after Resume', () => {
    const { scene, frames, punch } = mount();
    koPunch(scene);
    frames(200);
    const held = punch();
    expect(held).toBeGreaterThan(1);
    const dialog = createPauseDialog({ onResume: () => undefined });
    dialog.open();
    frames(KO_PUNCH_MS * 3);
    expect(punch()).toBeCloseTo(held, 6);
    dialog.close();
    frames(150);
    expect(punch()).toBeGreaterThan(held);
    frames(KO_PUNCH_MS);
    expect(punch()).toBeCloseTo(1, 6);
    dialog.destroy();
  });
});
