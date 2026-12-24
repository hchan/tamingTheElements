import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor(public key: string) {} } },
}));

import { make } from './board-scene-testkit';
import { newBoardRun } from '../app/board-run';
import { BOARD_ROSTER } from '../../core';

/** The handler the scene registered for one of its own events. */
function handler(calls: readonly (readonly unknown[])[], name: string): () => void {
  const found = calls.find((c) => c[0] === name);
  if (found === undefined) throw new Error(`no ${name} handler`);
  return found[1] as () => void;
}

/** Floors and backdrop, then one face per piece. */
function started() {
  const m = make({ art: true });
  m.scene.create(newBoardRun(1));
  m.scene.update(0);
  return m;
}

describe('Board scene art', () => {
  it('preloads the portrait of every hero that has no texture yet', () => {
    const { scene } = make();
    const image = vi.fn();
    Object.assign(scene, { load: { image } });
    scene.preload();
    expect(image).toHaveBeenCalledTimes(BOARD_ROSTER.length);
    expect(image).toHaveBeenCalledWith('map:fiaraLarge', expect.stringContaining('assets/img/map/fiaraLarge.png'));
  });

  it('draws a backdrop, one floor per ring and a portrait token per piece', () => {
    const { images } = started();
    expect(images.filter((i) => i.key.startsWith('bg:'))).toHaveLength(6);
    expect(images.filter((i) => i.key.startsWith('board:face:'))).toHaveLength(16);
  });

  it('keeps the same images through a sleep and wake under a fight', () => {
    const m = started();
    const before = m.images.length;
    handler(m.events.on.mock.calls, 'sleep')();
    handler(m.events.on.mock.calls, 'wake')();
    m.scene.update(16);
    expect(m.images).toHaveLength(before);
    for (const img of m.images) expect(img.destroy).not.toHaveBeenCalled();
  });

  it('rebuilds the floors once when the view size changes', () => {
    const m = started();
    const floors = m.images.filter((i) => i.key.startsWith('bg:'));
    Object.assign(m.scene.scale, { width: 1280, height: 720 });
    m.scene.update(16);
    m.scene.update(32);
    for (const img of floors) expect(img.destroy).toHaveBeenCalledTimes(1);
    expect(m.images.filter((i) => i.key.startsWith('bg:'))).toHaveLength(12);
  });

  it.each(['shutdown', 'destroy'])('destroys every image and panel on scene %s', (name) => {
    const m = started();
    handler(m.events.once.mock.calls, name)();
    for (const img of m.images) expect(img.destroy).toHaveBeenCalledTimes(1);
    for (const g of m.extra) expect(g.destroy).toHaveBeenCalledTimes(1);
    expect(m.extra).toHaveLength(2);
  });
});
