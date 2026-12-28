// @vitest-environment happy-dom
import { createMatch } from '@core/index';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  // Stub only what the Arena and its modules touch at import time.
  function Scene(): void {}
  const Phaser = { WEBGL: 2, Scale: { FIT: 3, CENTER_BOTH: 4 }, Scene, Game: function Game(): void {}, Math: {}, Events: {}, Scenes: { Events: {} }, GameObjects: {}, Textures: {}, Tweens: {}, Input: {}, Sound: {}, Loader: {}, Cameras: {}, Physics: {} };
  return { default: Phaser, ...Phaser };
});
// The fight ends on the first tick.
vi.mock('./arena-match-end', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./arena-match-end')>()),
  detectMatchEnd: () => ({ over: { winner: 0 } }),
}));

import { Arena } from './Arena';
import { PartFaults } from './arena-faults';
import { arcadeSetup } from '../app/arcade-setup';
import { DEFAULT_PICK } from '../app/arcade-pick';

describe('the knockout', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('tells the launch at once, and ends the match after the result beat', () => {
    vi.useFakeTimers();
    const onDecided = vi.fn();
    const onEnd = vi.fn();
    const world = createMatch(arcadeSetup(DEFAULT_PICK, 1, false));
    const arena = new Arena();
    Object.assign(arena, { world, launch: { onDecided, onEnd }, pipeline: { consume: () => undefined, faults: new PartFaults() }, cameras: { main: {} } });
    (arena as unknown as { advance: (c: readonly [number, number]) => void }).advance([0, 0]);
    expect(onDecided).toHaveBeenCalledWith(expect.objectContaining({ winner: 0 }));
    expect(onEnd).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1600);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });
});
