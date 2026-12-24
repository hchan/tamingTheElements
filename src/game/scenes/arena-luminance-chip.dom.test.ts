// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';

const mount = vi.hoisted(() => vi.fn());
vi.mock('../hud/luminance-chip-view', () => ({ mountLuminanceChip: mount }));
vi.mock('phaser', () => {
  // Stub only what the Arena and its modules touch at import time.
  function Scene(): void {}
  const Phaser = { WEBGL: 2, Scale: { FIT: 3, CENTER_BOTH: 4 }, Scene, Game: function Game(): void {}, Math: {}, Events: {}, Scenes: { Events: {} }, GameObjects: {}, Textures: {}, Tweens: {}, Input: {}, Sound: {}, Loader: {}, Cameras: {}, Physics: {} };
  return { default: Phaser, ...Phaser };
});

import { Arena } from './Arena';

describe('Arena shutdown', () => {
  it('does not create the day-phase chip as the arena closes (it mounts with the lazy views at start)', () => {
    const arena = new Arena();
    Object.assign(arena, { events: { off: vi.fn() }, registry: { remove: vi.fn() } });
    (arena as unknown as { shutdownHandler: () => void }).shutdownHandler();
    expect(mount).not.toHaveBeenCalled();
  });
});
