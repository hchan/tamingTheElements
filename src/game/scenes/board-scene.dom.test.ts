import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor(public key: string) {} } },
}));

import { Board } from './Board';
import { newBoardRun } from '../app/board-run';

function make() {
  const gfx = { clear: vi.fn(), fillStyle: vi.fn(), fillRect: vi.fn(), lineStyle: vi.fn(), strokeRect: vi.fn(), destroy: vi.fn() };
  const handlers = new Map<string, Set<unknown>>();
  const keyboard = {
    on: vi.fn((ev: string, fn: unknown) => {
      if (!handlers.has(ev)) handlers.set(ev, new Set());
      handlers.get(ev)?.add(fn);
    }),
    off: vi.fn((ev: string, fn: unknown) => { handlers.get(ev)?.delete(fn); }),
  };
  const scene = new Board();
  Object.assign(scene, { add: { graphics: () => gfx }, input: { keyboard }, events: { once: vi.fn() }, scale: { width: 800, height: 600 } });
  const listeners = (): number => [...handlers.values()].reduce((n, s) => n + s.size, 0);
  return { scene, gfx, listeners };
}

describe('Board scene', () => {
  it('leaves no listeners and destroys the Graphics once on shutdown', () => {
    const { scene, gfx, listeners } = make();
    scene.create(newBoardRun(1));
    expect(listeners()).toBe(2);
    scene.shutdown();
    scene.shutdown();
    expect(listeners()).toBe(0);
    expect(gfx.destroy).toHaveBeenCalledTimes(1);
  });

  it('draws the frame items on update', () => {
    const { scene, gfx } = make();
    scene.create(newBoardRun(1));
    scene.update(0);
    expect(gfx.clear).toHaveBeenCalledTimes(1);
    expect(gfx.fillRect.mock.calls.length).toBeGreaterThan(0);
    expect(gfx.strokeRect).toHaveBeenCalled();
  });
});
