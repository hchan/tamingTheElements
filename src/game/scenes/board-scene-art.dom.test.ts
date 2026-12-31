import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor(public key: string) {} } },
}));

import { contestFor, make } from './board-scene-testkit';
import type { BoardFrameModel } from '../app/board-frame';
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
    expect(images.filter((i) => i.key.startsWith('bg:'))).toHaveLength(5);
    expect(images.filter((i) => i.key === 'board:ember')).toHaveLength(1);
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
    expect(floors).toHaveLength(5);
    Object.assign(m.scene.scale, { width: 1280, height: 720 });
    m.scene.update(16);
    m.scene.update(32);
    for (const img of floors) expect(img.destroy).toHaveBeenCalledTimes(1);
    expect(m.images.filter((i) => i.key.startsWith('bg:'))).toHaveLength(10);
  });

  it.each(['shutdown', 'destroy'])('destroys every image and panel on scene %s', (name) => {
    const m = started();
    handler(m.events.once.mock.calls, name)();
    for (const img of m.images) expect(img.destroy).toHaveBeenCalledTimes(1);
    for (const g of m.extra) expect(g.destroy).toHaveBeenCalledTimes(1);
    expect(m.extra).toHaveLength(3);
  });

  /** A contest picked and aimed; `over` is the second Graphics after the card's. */
  function aimed() {
    const m = make({ art: true });
    const run = newBoardRun(1);
    m.scene.create(run);
    const model = (m.scene as unknown as { model: BoardFrameModel }).model;
    const { piece, targets } = contestFor(model.run);
    model.cursor = { ...model.cursor, x: targets[0]?.x ?? 0, y: targets[0]?.y ?? 0, selected: piece.id, targets };
    m.scene.update(0);
    const over = m.extra[1];
    if (over === undefined) throw new Error('no overlay');
    return { ...m, over };
  }

  it('draws the contest badge and the picked frame above the tokens and the cursor, under the card', () => {
    const { over, gfx, extra } = aimed();
    const [depth] = over.setDepth.mock.calls[0] ?? [0];
    expect(gfx.setDepth).not.toHaveBeenCalled(); // the cursor's Graphics stays at depth 0, faces at 1
    expect(depth).toBeGreaterThan(2);
    expect(depth).toBeLessThan(extra[0]?.setDepth.mock.calls[0]?.[0] ?? 0);
    expect(over.fillCircle).toHaveBeenCalled();
    expect(over.strokeRect).toHaveBeenCalled();
  });

  it('repaints the board when the fight resolves, so no move marks stay behind the card', () => {
    const { scene, over, gfx, press } = aimed();
    press('Enter');
    scene.update(16);
    gfx.clear.mockClear();
    over.clear.mockClear();
    over.strokeRect.mockClear();
    over.strokeEllipse.mockClear();
    scene.resolveFight(true);
    expect(gfx.clear).toHaveBeenCalledTimes(1);
    expect(over.clear).toHaveBeenCalledTimes(1);
    expect(over.strokeEllipse).not.toHaveBeenCalled(); // the contest badge; hero element marks stay
    expect(over.strokeRect).not.toHaveBeenCalled();
  });
});
